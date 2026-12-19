import secrets
from datetime import datetime, timezone
from flask import Blueprint, jsonify, request
from models import (
    BloodBank,
    BloodStock,
    DonationCamp,
    Donor,
    EmergencyRequest,
    VALID_BLOOD_GROUPS,
    VALID_URGENCIES,
    db,
)
from services.data_source import (
    BLOOD_COMPATIBILITY,
    get_data_source_status,
    get_network_insights,
    normalize_blood_group,
    search_blood_availability,
)
from services.donor_chain import (
    evaluate_and_advance_chain,
    get_chain_config,
    get_public_chain_summary,
    initialize_donor_chain,
    record_donor_response,
)
from services.ai_engine import create_notification, detect_suspicious_request, resolve_city_coords
from services.auth import get_authenticated_user

public_bp = Blueprint("public", __name__, url_prefix="/api")


def generate_request_id() -> str:
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    suffix = secrets.token_hex(2).upper()
    return f"REQ-{date_part}-{suffix}"


@public_bp.get("/health")
def health():
    return jsonify(
        {
            "status": "ok",
            "service": "LifeLink Backend API",
            "data_source": get_data_source_status(),
            "donor_chain": get_chain_config(),
        }
    )


@public_bp.get("/search")
def search():
    blood_group = request.args.get("blood_group", "")
    location = request.args.get("location", "")
    include_compatible = request.args.get("include_compatible", "false").lower() == "true"

    user_lat = None
    user_lng = None
    try:
        if request.args.get("lat") and request.args.get("lng"):
            user_lat = float(request.args.get("lat"))
            user_lng = float(request.args.get("lng"))
    except ValueError:
        user_lat, user_lng = None, None

    payload, error = search_blood_availability(
        blood_group,
        location,
        include_compatible=include_compatible,
        user_lat=user_lat,
        user_lng=user_lng,
    )
    if error:
        return jsonify({"error": error}), 400
    return jsonify(payload)


@public_bp.get("/compatibility")
def compatibility():
    raw_bg = request.args.get("blood_group")
    if raw_bg:
        bg = normalize_blood_group(raw_bg)
        if not bg:
            return jsonify({"error": "Invalid blood group."}), 400
        return jsonify(
            {
                "blood_group": bg,
                **BLOOD_COMPATIBILITY[bg],
                "clinical_note": "Red blood cell compatibility guide only; blood banks must perform laboratory cross-matching.",
            }
        )
    return jsonify(
        {
            "matrix": BLOOD_COMPATIBILITY,
            "clinical_note": "Red blood cell compatibility guide only; blood banks must perform laboratory cross-matching.",
        }
    )


@public_bp.get("/insights")
def insights():
    return jsonify(get_network_insights())


@public_bp.post("/donors/register")
def register_consented_donor():
    """
    Allows voluntary, explicit consent-based enrollment into the Smart Backup Donor Chain.
    Private contact channels are never exposed in public endpoints.
    """
    data = request.get_json(silent=True) or {}
    errors = {}

    blood_group = normalize_blood_group(data.get("blood_group"))
    if not blood_group:
        errors["blood_group"] = "Select a valid ABO/Rh blood group."

    city = (data.get("city") or "").strip()
    if len(city) < 2:
        errors["city"] = "City is required."

    area = (data.get("area") or "").strip()
    if len(area) < 2:
        errors["area"] = "Area or neighbourhood is required."

    contact_ref = (data.get("contact_ref") or "").strip()
    if len(contact_ref) < 5:
        errors["contact_ref"] = "Provide a valid phone or email notification channel."

    consent = bool(data.get("consent", False))
    if not consent:
        errors["consent"] = "Explicit consent is required before joining the backup donor network."

    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    donor = Donor(
        blood_group=blood_group,
        city=city[:100],
        area=area[:120],
        contact_ref=f"Opt-In/{contact_ref[:105]}",
        consent=True,
        availability=bool(data.get("availability", True)),
        is_sample=False,
    )
    db.session.add(donor)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Thank you. Your consented donor profile has been recorded for the Smart Backup Donor Chain.",
                "donor_code": f"DNR-{donor.donor_id:04d}",
                "blood_group": donor.blood_group,
                "city": donor.city,
                "area": donor.area,
                "privacy_note": "Your personal contact channel is stored confidentially and never shown on public search or tracking pages.",
            }
        ),
        201,
    )


@public_bp.get("/blood-banks")
def list_blood_banks():
    city = (request.args.get("city") or "").strip()
    query = BloodBank.query
    if city:
        query = query.filter(BloodBank.city.ilike(f"%{city}%"))
    banks = query.order_by(BloodBank.city.asc(), BloodBank.name.asc()).all()

    items = []
    for bank in banks:
        stocks = BloodStock.query.filter_by(bank_id=bank.bank_id).all()
        items.append(
            {
                **bank.to_dict(),
                "stocks": [s.to_dict() for s in stocks],
            }
        )

    return jsonify(
        {
            "count": len(items),
            "source_status": get_data_source_status(),
            "blood_banks": items,
        }
    )


@public_bp.get("/camps")
def list_camps():
    city = (request.args.get("city") or "").strip()
    query = DonationCamp.query
    if city:
        query = query.filter(DonationCamp.city.ilike(f"%{city}%"))
    camps = query.order_by(DonationCamp.event_date.asc()).all()
    return jsonify(
        {
            "count": len(camps),
            "camps": [c.to_dict() for c in camps],
            "notice": "Please verify camp timing and eligibility requirements directly with the organizer before attending.",
        }
    )


@public_bp.post("/requests")
def create_emergency_request():
    data = request.get_json(silent=True) or {}
    errors = {}

    blood_group = normalize_blood_group(data.get("blood_group"))
    if not blood_group:
        errors["blood_group"] = f"Select a valid blood group ({', '.join(VALID_BLOOD_GROUPS)})."

    try:
        units = int(data.get("units", 0))
        if units < 1 or units > 20:
            errors["units"] = "Units required must be between 1 and 20."
    except (TypeError, ValueError):
        units = 0
        errors["units"] = "Units required must be a valid whole number."

    hospital = (data.get("hospital") or "").strip()
    if len(hospital) < 3:
        errors["hospital"] = "Hospital name must be at least 3 characters."

    location = (data.get("location") or "").strip()
    if len(location) < 2:
        errors["location"] = "City or area location is required."

    urgency = (data.get("urgency") or "High").strip()
    if urgency not in VALID_URGENCIES:
        errors["urgency"] = f"Urgency must be one of: {', '.join(VALID_URGENCIES)}."

    contact_method = (data.get("contact_method") or "").strip()
    if len(contact_method) < 5:
        errors["contact_method"] = "Provide a valid phone number or email contact method."

    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    req_id = generate_request_id()
    while EmergencyRequest.query.filter_by(request_id=req_id).first():
        req_id = generate_request_id()

    current_user = get_authenticated_user()
    is_suspicious, dupe_reason = detect_suspicious_request(blood_group, hospital, contact_method, units)
    req_lat, req_lng = resolve_city_coords(location)

    req_obj = EmergencyRequest(
        request_id=req_id,
        requester_user_id=current_user.user_id if current_user else None,
        blood_group=blood_group,
        units=units,
        hospital=hospital[:180],
        location=location[:150],
        urgency=urgency,
        contact_method=contact_method[:150],
        contact_person=(data.get("contact_person") or data.get("requester_name") or "").strip()[:120] or None,
        requester_name=(data.get("requester_name") or data.get("contact_person") or "").strip()[:120] or None,
        required_datetime=(data.get("required_datetime") or "").strip()[:80] or None,
        notes=(data.get("notes") or "").strip()[:500] or None,
        latitude=req_lat,
        longitude=req_lng,
        is_suspicious=is_suspicious,
        duplicate_flag_reason=dupe_reason,
        status="Submitted",
    )
    db.session.add(req_obj)
    if current_user:
        create_notification(
            user_id=current_user.user_id,
            role_target="user",
            title=f"Emergency Request {req_id} Submitted",
            message=f"Matching consented {blood_group} donors near {location}.",
            category="request",
            related_request_id=req_id,
            commit=False,
        )
    create_notification(
        role_target="donor",
        title=f"New Urgent Need: {blood_group} ({units} units)",
        message=f"{hospital} ({location}) requires {blood_group}. Open your Donor Dashboard to respond.",
        category="donor",
        related_request_id=req_id,
        commit=False,
    )
    db.session.commit()

    chain_init = initialize_donor_chain(req_obj)

    return (
        jsonify(
            {
                "message": "Emergency blood request submitted successfully.",
                "request": req_obj.to_dict(include_contact=False),
                "donor_chain_init": chain_init,
                "donor_chain": get_public_chain_summary(req_obj.request_id),
                "clinical_notice": (
                    "LifeLink is a coordination prototype and does not reserve blood or guarantee clinical availability. "
                    "Please contact the hospital and nearby blood banks directly for immediate medical arrangements."
                ),
            }
        ),
        201,
    )


@public_bp.get("/requests/<string:request_id>")
def track_emergency_request(request_id: str):
    req_obj = EmergencyRequest.query.filter_by(request_id=request_id.strip().upper()).first()
    if not req_obj:
        return jsonify({"error": "Emergency request not found. Check the Request ID and try again."}), 404

    # Evaluate whether active backup stage has timed out and should notify next stage
    evaluate_and_advance_chain(req_obj.request_id, force_timeout=False)

    return jsonify(
        {
            "request": req_obj.to_dict(include_contact=False),
            "donor_chain": get_public_chain_summary(req_obj.request_id),
            "clinical_notice": (
                "Contact the hospital or blood bank directly for immediate clinical arrangements. "
                "Blood banks must verify donor eligibility and cross-matching."
            ),
        }
    )


@public_bp.post("/donor-chain/respond")
def donor_respond():
    data = request.get_json(silent=True) or {}
    token = (data.get("response_token") or "").strip()
    decision = (data.get("decision") or "").strip()
    note = data.get("note")

    if not token:
        return jsonify({"error": "Response token is required."}), 400

    result, error = record_donor_response(token, decision, note)
    if error:
        return jsonify({"error": error}), 400
    return jsonify(result)
