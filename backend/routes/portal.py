from flask import Blueprint, g, jsonify, request
from models import (
    BackupQueue,
    BloodBank,
    BloodStock,
    Complaint,
    DonationHistory,
    Donor,
    DonorResponse,
    EmergencyRequest,
    Hospital,
    InventoryHistory,
    Notification,
    TERMINAL_REQUEST_STATUSES,
    VALID_BLOOD_GROUPS,
    db,
    utcnow_naive,
)
from services.ai_engine import (
    create_notification,
    process_assistant_query,
    smart_match_donors,
)
from services.auth import get_authenticated_user, require_auth
from services.data_source import BLOOD_COMPATIBILITY, normalize_blood_group

portal_bp = Blueprint("portal", __name__, url_prefix="/api")


@portal_bp.get("/donors/match")
def match_donors():
    blood_group = request.args.get("blood_group", "")
    city = request.args.get("city", "")
    area = request.args.get("area", "")
    include_compatible = request.args.get("include_compatible", "true").lower() == "true"
    available_only = request.args.get("available_only", "true").lower() == "true"

    try:
        radius_km = float(request.args.get("radius_km", "50"))
    except ValueError:
        radius_km = 50.0

    user_lat = user_lng = None
    try:
        if request.args.get("lat") and request.args.get("lng"):
            user_lat = float(request.args.get("lat"))
            user_lng = float(request.args.get("lng"))
    except ValueError:
        user_lat = user_lng = None

    payload, error = smart_match_donors(
        blood_group_raw=blood_group or None,
        city=city or None,
        area=area or None,
        radius_km=radius_km,
        user_lat=user_lat,
        user_lng=user_lng,
        include_compatible=include_compatible,
        available_only=available_only,
    )
    if error:
        return jsonify({"error": error}), 400
    return jsonify(payload)


@portal_bp.post("/donors/contact-request")
def request_donor_relay():
    """Consent-based relay message to a donor without exposing personal contact info."""
    data = request.get_json(silent=True) or {}
    donor_id = data.get("donor_id")
    message = (data.get("message") or "").strip() or "Someone nearby urgently needs compatible blood via LifeLink 3D."
    donor = Donor.query.filter_by(donor_id=donor_id, consent=True).first()
    if not donor:
        return jsonify({"error": "Consented donor profile not found."}), 404

    if donor.user_id:
        create_notification(
            user_id=donor.user_id,
            role_target="donor",
            title=f"Direct Relay Alert ({donor.blood_group})",
            message=message[:450],
            category="donor",
        )
    return jsonify(
        {
            "sent": True,
            "donor_code": f"DNR-{donor.donor_id:04d}",
            "message": "Consent-based relay notification queued. Donor contact remains private until accepted.",
        }
    )


@portal_bp.get("/user/dashboard")
@require_auth(("user", "donor", "hospital", "admin"))
def person_dashboard():
    user = g.current_user
    city = user.city or "Bengaluru"
    match_data, _ = smart_match_donors(user.blood_group or "O+", city=city, radius_km=40)
    hospitals = Hospital.query.filter(Hospital.city.ilike(f"%{city}%")).limit(6).all()
    my_requests = (
        EmergencyRequest.query.filter_by(requester_user_id=user.user_id)
        .order_by(EmergencyRequest.created_at.desc())
        .limit(8)
        .all()
    )
    notes = (
        Notification.query.filter_by(user_id=user.user_id)
        .order_by(Notification.created_at.desc())
        .limit(10)
        .all()
    )
    return jsonify(
        {
            "user": user.to_dict(),
            "nearby_donors": (match_data or {}).get("donors", [])[:6],
            "nearby_hospitals": [h.to_dict() for h in hospitals],
            "my_requests": [r.to_dict(include_contact=True) for r in my_requests],
            "notifications": [n.to_dict() for n in notes],
        }
    )


@portal_bp.get("/donors/me")
@require_auth(("donor", "admin"))
def donor_dashboard():
    user = g.current_user
    donor = Donor.query.filter_by(user_id=user.user_id).first()
    if not donor:
        donor = Donor(
            user_id=user.user_id,
            display_name=user.full_name,
            blood_group=user.blood_group or "O+",
            city=user.city or "Bengaluru",
            area=user.area or "Central",
            contact_ref=f"Account/{user.mobile}",
            consent=user.privacy_consent,
            availability=True,
            is_verified=user.is_verified,
            is_sample=user.is_sample,
        )
        db.session.add(donor)
        db.session.commit()

    compat_targets = BLOOD_COMPATIBILITY.get(donor.blood_group, {}).get("donate_to", [donor.blood_group])
    incoming = (
        EmergencyRequest.query.filter(
            EmergencyRequest.blood_group.in_(compat_targets),
            EmergencyRequest.status.notin_(TERMINAL_REQUEST_STATUSES),
        )
        .order_by(EmergencyRequest.created_at.desc())
        .limit(12)
        .all()
    )
    history = (
        DonationHistory.query.filter_by(donor_id=donor.donor_id)
        .order_by(DonationHistory.donated_at.desc())
        .all()
    )
    notes = (
        Notification.query.filter(
            (Notification.user_id == user.user_id) | (Notification.role_target == "donor")
        )
        .order_by(Notification.created_at.desc())
        .limit(10)
        .all()
    )
    my_responses = {
        r.request_id: r.response
        for r in DonorResponse.query.filter_by(donor_id=donor.donor_id).all()
    }

    return jsonify(
        {
            "donor": donor.to_admin_dict(),
            "incoming_requests": [
                {**req.to_dict(include_contact=False), "my_response": my_responses.get(req.request_id)}
                for req in incoming
            ],
            "donation_history": [h.to_dict() for h in history],
            "notifications": [n.to_dict() for n in notes],
        }
    )


@portal_bp.patch("/donors/me")
@require_auth(("donor", "admin"))
def update_donor_profile():
    user = g.current_user
    donor = Donor.query.filter_by(user_id=user.user_id).first()
    if not donor:
        return jsonify({"error": "Donor profile not found."}), 404

    data = request.get_json(silent=True) or {}
    if "availability" in data:
        donor.availability = bool(data["availability"])
    if "city" in data and len((data["city"] or "").strip()) >= 2:
        donor.city = data["city"].strip()[:100]
        user.city = donor.city
    if "area" in data and len((data["area"] or "").strip()) >= 2:
        donor.area = data["area"].strip()[:120]
        user.area = donor.area
    if "blood_group" in data:
        bg = normalize_blood_group(data["blood_group"])
        if bg:
            donor.blood_group = bg
            user.blood_group = bg
    if "consent" in data:
        donor.consent = bool(data["consent"])
        user.privacy_consent = donor.consent

    db.session.commit()
    return jsonify({"donor": donor.to_admin_dict(), "message": "Donor profile updated."})


@portal_bp.post("/donors/me/respond")
@require_auth(("donor", "admin"))
def donor_respond_to_request():
    user = g.current_user
    donor = Donor.query.filter_by(user_id=user.user_id).first()
    if not donor:
        return jsonify({"error": "Donor profile not found."}), 404

    data = request.get_json(silent=True) or {}
    req_id = (data.get("request_id") or "").strip().upper()
    decision = (data.get("decision") or "").strip()
    if decision not in ("Accepted", "Declined"):
        return jsonify({"error": "Decision must be Accepted or Declined."}), 400

    req_obj = EmergencyRequest.query.filter_by(request_id=req_id).first()
    if not req_obj:
        return jsonify({"error": "Request not found."}), 404

    existing_resp = DonorResponse.query.filter_by(request_id=req_id, donor_id=donor.donor_id).first()
    if existing_resp:
        existing_resp.response = decision
        existing_resp.note = (data.get("note") or "").strip()[:250] or None
        existing_resp.responded_at = utcnow_naive()
    else:
        db.session.add(
            DonorResponse(
                request_id=req_id,
                donor_id=donor.donor_id,
                response=decision,
                note=(data.get("note") or "").strip()[:250] or None,
            )
        )

    queue_entry = BackupQueue.query.filter_by(request_id=req_id, donor_id=donor.donor_id).first()
    if queue_entry:
        queue_entry.status = decision

    if decision == "Accepted" and req_obj.status in ("Submitted", "Pending", "Matching", "Under Review", "Contacting Facilities"):
        req_obj.status = "Donor Accepted"

    if req_obj.requester_user_id:
        create_notification(
            user_id=req_obj.requester_user_id,
            role_target="user",
            title=f"Donor {decision}: {req_id}",
            message=f"Consented donor {donor.display_name or f'DNR-{donor.donor_id:04d}'} ({donor.blood_group}) has {decision.lower()} request {req_id}.",
            category="request",
            related_request_id=req_id,
            commit=False,
        )

    db.session.commit()
    return jsonify({"status": decision, "request": req_obj.to_dict(include_contact=False)})


@portal_bp.get("/hospital/dashboard")
@require_auth(("hospital", "admin"))
def hospital_dashboard():
    user = g.current_user
    hosp = Hospital.query.filter_by(user_id=user.user_id).first() or Hospital.query.first()
    bank = BloodBank.query.filter_by(hospital_id=hosp.hospital_id).first() if hosp else BloodBank.query.first()
    if not bank and hosp:
        bank = BloodBank(
            hospital_id=hosp.hospital_id,
            name=hosp.name,
            address=hosp.address,
            city=hosp.city,
            area=hosp.area,
            pin_code=hosp.pin_code,
            latitude=hosp.latitude,
            longitude=hosp.longitude,
            phone=hosp.phone,
            is_verified=hosp.is_verified,
            is_sample=hosp.is_sample,
        )
        db.session.add(bank)
        db.session.flush()
        now = utcnow_naive()
        for bg in VALID_BLOOD_GROUPS:
            db.session.add(BloodStock(bank_id=bank.bank_id, blood_group=bg, units=0, updated_at=now, is_sample=hosp.is_sample))
        db.session.commit()

    stocks = (
        sorted(bank.stocks, key=lambda s: VALID_BLOOD_GROUPS.index(s.blood_group))
        if bank
        else []
    )
    history = (
        InventoryHistory.query.filter_by(bank_id=bank.bank_id)
        .order_by(InventoryHistory.created_at.desc())
        .limit(15)
        .all()
        if bank
        else []
    )
    requests_list = EmergencyRequest.query.order_by(EmergencyRequest.created_at.desc()).limit(20).all()
    notes = (
        Notification.query.filter(
            (Notification.user_id == user.user_id) | (Notification.role_target == "hospital")
        )
        .order_by(Notification.created_at.desc())
        .limit(10)
        .all()
    )

    return jsonify(
        {
            "hospital": hosp.to_dict() if hosp else None,
            "blood_bank": bank.to_dict() if bank else None,
            "stocks": [s.to_dict() for s in stocks],
            "inventory_history": [h.to_dict() for h in history],
            "requests": [r.to_dict(include_contact=True) for r in requests_list],
            "notifications": [n.to_dict() for n in notes],
        }
    )


@portal_bp.put("/hospital/inventory")
@require_auth(("hospital", "admin"))
def hospital_update_inventory():
    user = g.current_user
    hosp = Hospital.query.filter_by(user_id=user.user_id).first()
    bank = BloodBank.query.filter_by(hospital_id=hosp.hospital_id).first() if hosp else None
    if not bank and user.role == "admin":
        bank = BloodBank.query.first()
    if not bank:
        return jsonify({"error": "No blood bank linked to this facility account."}), 404

    data = request.get_json(silent=True) or {}
    bg = normalize_blood_group(data.get("blood_group"))
    try:
        units = int(data.get("units", -1))
    except (TypeError, ValueError):
        units = -1
    if not bg or units < 0 or units > 500:
        return jsonify({"error": "Valid blood_group and units (0-500) are required."}), 400

    stock = BloodStock.query.filter_by(bank_id=bank.bank_id, blood_group=bg).first()
    prev_units = stock.units if stock else 0
    now = utcnow_naive()
    source_label = (
        f"{bank.name} (Verified Facility)"
        if bank.is_verified
        else f"{bank.name} (Demo / Unverified)"
    )

    if stock:
        stock.units = units
        stock.updated_at = now
        stock.source = source_label[:150]
    else:
        stock = BloodStock(
            bank_id=bank.bank_id,
            blood_group=bg,
            units=units,
            updated_at=now,
            source=source_label[:150],
            is_sample=bank.is_sample,
        )
        db.session.add(stock)

    db.session.add(
        InventoryHistory(
            bank_id=bank.bank_id,
            blood_group=bg,
            previous_units=prev_units,
            new_units=units,
            updated_by=user.full_name,
            source=source_label[:150],
        )
    )
    db.session.commit()
    return jsonify({"stock": stock.to_dict()})


@portal_bp.patch("/hospital/requests/<string:request_id>")
@require_auth(("hospital", "admin"))
def hospital_update_request(request_id: str):
    req_obj = EmergencyRequest.query.filter_by(request_id=request_id.strip().upper()).first()
    if not req_obj:
        return jsonify({"error": "Emergency request not found."}), 404

    data = request.get_json(silent=True) or {}
    new_status = (data.get("status") or "").strip()
    if new_status not in ("Matching", "Donor Accepted", "Hospital Confirmation", "Completed", "Cancelled", "Fulfilled"):
        return jsonify({"error": "Invalid hospital status transition."}), 400

    req_obj.status = new_status
    if req_obj.requester_user_id:
        create_notification(
            user_id=req_obj.requester_user_id,
            role_target="user",
            title=f"Hospital Update: {req_obj.request_id}",
            message=f"Status updated to '{new_status}' by facility coordination team.",
            category="hospital",
            related_request_id=req_obj.request_id,
            commit=False,
        )
    db.session.commit()
    return jsonify({"request": req_obj.to_dict(include_contact=True)})


@portal_bp.get("/notifications")
@require_auth()
def list_notifications():
    user = getattr(g, "current_user", None)
    if not user:
        notes = Notification.query.order_by(Notification.created_at.desc()).limit(25).all()
    else:
        notes = (
            Notification.query.filter(
                (Notification.user_id == user.user_id) | (Notification.role_target == user.role)
            )
            .order_by(Notification.created_at.desc())
            .limit(25)
            .all()
        )
    unread = sum(1 for n in notes if not n.is_read)
    return jsonify({"unread_count": unread, "notifications": [n.to_dict() for n in notes]})


@portal_bp.post("/notifications/<int:notification_id>/read")
@require_auth()
def mark_notification_read(notification_id: int):
    note = Notification.query.filter_by(notification_id=notification_id).first()
    if not note:
        return jsonify({"error": "Notification not found."}), 404
    note.is_read = True
    db.session.commit()
    return jsonify({"notification": note.to_dict()})


@portal_bp.post("/complaints")
def submit_complaint():
    user = get_authenticated_user()
    data = request.get_json(silent=True) or {}
    subject = (data.get("subject") or "").strip()
    description = (data.get("description") or "").strip()
    if len(subject) < 3 or len(description) < 6:
        return jsonify({"error": "Subject and detailed description are required."}), 400

    comp = Complaint(
        user_id=user.user_id if user else None,
        reporter_name=(user.full_name if user else (data.get("reporter_name") or "Guest Citizen"))[:120],
        subject=subject[:180],
        description=description[:600],
        status="Open",
    )
    db.session.add(comp)
    db.session.commit()
    return jsonify({"complaint": comp.to_dict(), "message": "Report submitted to LifeLink 3D Admin team."}), 201


@portal_bp.post("/assistant/chat")
def assistant_chat():
    data = request.get_json(silent=True) or {}
    message = (data.get("message") or "").strip()
    language = (data.get("language") or "en").strip().lower()
    if not message:
        return jsonify({"error": "Please enter or speak a query."}), 400
    return jsonify(process_assistant_query(message, language=language))
