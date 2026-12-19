from datetime import date
from flask import Blueprint, current_app, g, jsonify, request
from models import (
    Admin,
    BloodBank,
    BloodStock,
    Complaint,
    DonationCamp,
    Donor,
    EmergencyRequest,
    Hospital,
    ImportLog,
    TERMINAL_REQUEST_STATUSES,
    User,
    VALID_BLOOD_GROUPS,
    VALID_REQUEST_STATUSES,
    VerificationRecord,
    db,
    utcnow_naive,
)
from services.auth import create_admin_token, require_admin, verify_password
from services.data_source import (
    SAMPLE_SOURCE_LABEL,
    get_data_source_status,
    normalize_blood_group,
    run_approved_source_sync,
    set_setting,
)
from services.donor_chain import (
    evaluate_and_advance_chain,
    get_admin_chain_details,
    get_chain_config,
    get_public_chain_summary,
    record_donor_response,
    stop_pending_notifications,
)

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.post("/login")
def admin_login():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    if not username or not password:
        return jsonify({"error": "Username and password are required."}), 400

    admin = Admin.query.filter_by(username=username).first()
    if not admin or not verify_password(admin.password_hash, password):
        return jsonify({"error": "Invalid username or password."}), 401

    token = create_admin_token(admin)
    return jsonify(
        {
            "token": token,
            "admin": {
                "admin_id": admin.admin_id,
                "username": admin.username,
                "role": admin.role,
            },
        }
    )


@admin_bp.get("/dashboard")
@require_admin
def dashboard_overview():
    total_requests = EmergencyRequest.query.count()
    open_requests = EmergencyRequest.query.filter(
        EmergencyRequest.status.notin_(TERMINAL_REQUEST_STATUSES)
    ).count()
    completed_requests = EmergencyRequest.query.filter(
        EmergencyRequest.status.in_(("Fulfilled", "Completed"))
    ).count()
    suspicious_requests = EmergencyRequest.query.filter_by(is_suspicious=True).count()
    total_banks = BloodBank.query.count()
    total_hospitals = Hospital.query.count()
    total_users = User.query.filter_by(is_active=True).count()
    consented_donors = Donor.query.filter_by(consent=True, availability=True).count()
    open_complaints = Complaint.query.filter(Complaint.status != "Resolved").count()
    logs = ImportLog.query.order_by(ImportLog.created_at.desc()).limit(10).all()

    return jsonify(
        {
            "admin": {"username": g.current_admin.username, "role": g.current_admin.role},
            "metrics": {
                "total_requests": total_requests,
                "open_requests": open_requests,
                "completed_requests": completed_requests,
                "pending_requests": open_requests,
                "suspicious_requests": suspicious_requests,
                "total_blood_banks": total_banks,
                "registered_hospitals": total_hospitals,
                "total_users": total_users,
                "consented_available_donors": consented_donors,
                "active_donors": consented_donors,
                "upcoming_camps": DonationCamp.query.count(),
                "open_complaints": open_complaints,
            },
            "data_source": get_data_source_status(),
            "donor_chain_config": get_chain_config(),
            "import_logs": [log.to_dict() for log in logs],
        }
    )


@admin_bp.get("/requests")
@require_admin
def list_requests():
    status_filter = (request.args.get("status") or "").strip()
    query = EmergencyRequest.query
    if status_filter and status_filter in VALID_REQUEST_STATUSES:
        query = query.filter_by(status=status_filter)

    requests_list = query.order_by(EmergencyRequest.created_at.desc()).all()
    items = []
    for req_obj in requests_list:
        items.append(
            {
                **req_obj.to_dict(include_contact=True),
                "donor_chain": get_public_chain_summary(req_obj.request_id),
            }
        )
    return jsonify({"requests": items})


@admin_bp.patch("/requests/<string:request_id>")
@require_admin
def update_request_status(request_id: str):
    req_obj = EmergencyRequest.query.filter_by(request_id=request_id.strip().upper()).first()
    if not req_obj:
        return jsonify({"error": "Emergency request not found."}), 404

    data = request.get_json(silent=True) or {}
    new_status = (data.get("status") or "").strip()
    if new_status not in VALID_REQUEST_STATUSES:
        return jsonify({"error": f"Status must be one of: {', '.join(VALID_REQUEST_STATUSES)}"}), 400

    req_obj.status = new_status
    db.session.commit()

    stopped_count = 0
    if new_status in TERMINAL_REQUEST_STATUSES:
        stopped_count = stop_pending_notifications(req_obj.request_id)

    return jsonify(
        {
            "request": req_obj.to_dict(include_contact=True),
            "stopped_notifications": stopped_count,
            "donor_chain": get_public_chain_summary(req_obj.request_id),
        }
    )


@admin_bp.get("/requests/<string:request_id>/chain")
@require_admin
def inspect_request_chain(request_id: str):
    req_obj = EmergencyRequest.query.filter_by(request_id=request_id.strip().upper()).first()
    if not req_obj:
        return jsonify({"error": "Emergency request not found."}), 404

    return jsonify(
        {
            "request": req_obj.to_dict(include_contact=True),
            "summary": get_public_chain_summary(req_obj.request_id),
            "queue": get_admin_chain_details(req_obj.request_id),
        }
    )


@admin_bp.post("/requests/<string:request_id>/advance-chain")
@require_admin
def admin_advance_chain(request_id: str):
    req_obj = EmergencyRequest.query.filter_by(request_id=request_id.strip().upper()).first()
    if not req_obj:
        return jsonify({"error": "Emergency request not found."}), 404

    data = request.get_json(silent=True) or {}
    force_timeout = bool(data.get("force_timeout", True))
    outcome = evaluate_and_advance_chain(req_obj.request_id, force_timeout=force_timeout)
    return jsonify(
        {
            "outcome": outcome,
            "summary": get_public_chain_summary(req_obj.request_id),
            "queue": get_admin_chain_details(req_obj.request_id),
        }
    )


@admin_bp.post("/requests/<string:request_id>/simulate-response")
@require_admin
def admin_simulate_donor_response(request_id: str):
    data = request.get_json(silent=True) or {}
    token = (data.get("response_token") or "").strip()
    decision = (data.get("decision") or "").strip()
    note = data.get("note") or "Simulated response via Admin Dashboard"
    result, error = record_donor_response(token, decision, note)
    if error:
        return jsonify({"error": error}), 400
    return jsonify(
        {
            **result,
            "queue": get_admin_chain_details(request_id.strip().upper()),
        }
    )


@admin_bp.get("/blood-banks")
@require_admin
def admin_list_banks():
    banks = BloodBank.query.order_by(BloodBank.city.asc(), BloodBank.name.asc()).all()
    return jsonify(
        {
            "blood_banks": [
                {
                    **b.to_dict(),
                    "stocks": [s.to_dict() for s in sorted(b.stocks, key=lambda x: VALID_BLOOD_GROUPS.index(x.blood_group))],
                }
                for b in banks
            ]
        }
    )


@admin_bp.post("/blood-banks")
@require_admin
def admin_create_bank():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    address = (data.get("address") or "").strip()
    city = (data.get("city") or "").strip()
    if not name or not address or not city:
        return jsonify({"error": "Name, address, and city are required."}), 400

    try:
        lat = float(data.get("latitude", 0))
        lng = float(data.get("longitude", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Valid numeric latitude and longitude are required."}), 400

    bank = BloodBank(
        name=name[:180],
        address=address[:255],
        city=city[:100],
        area=(data.get("area") or "").strip()[:100] or None,
        pin_code=(data.get("pin_code") or "").strip()[:12] or None,
        latitude=lat,
        longitude=lng,
        phone=(data.get("phone") or "").strip()[:40] or None,
        is_sample=bool(data.get("is_sample", True)),
    )
    db.session.add(bank)
    db.session.flush()

    now = utcnow_naive()
    for bg in VALID_BLOOD_GROUPS:
        db.session.add(
            BloodStock(
                bank_id=bank.bank_id,
                blood_group=bg,
                units=0,
                updated_at=now,
                source=SAMPLE_SOURCE_LABEL,
                is_sample=bank.is_sample,
            )
        )
    db.session.commit()
    return jsonify({"blood_bank": {**bank.to_dict(), "stocks": [s.to_dict() for s in bank.stocks]}}), 201


@admin_bp.put("/stock")
@require_admin
def admin_update_stock():
    data = request.get_json(silent=True) or {}
    bank_id = data.get("bank_id")
    blood_group = normalize_blood_group(data.get("blood_group"))
    try:
        units = int(data.get("units", -1))
    except (TypeError, ValueError):
        units = -1

    if not bank_id or not blood_group or units < 0 or units > 500:
        return jsonify({"error": "Valid bank_id, blood_group, and non-negative units (0-500) are required."}), 400

    bank = BloodBank.query.filter_by(bank_id=bank_id).first()
    if not bank:
        return jsonify({"error": "Blood bank not found."}), 404

    stock = BloodStock.query.filter_by(bank_id=bank.bank_id, blood_group=blood_group).first()
    source = (data.get("source") or SAMPLE_SOURCE_LABEL).strip()[:150]
    now = utcnow_naive()

    if stock:
        stock.units = units
        stock.updated_at = now
        stock.source = source
    else:
        stock = BloodStock(
            bank_id=bank.bank_id,
            blood_group=blood_group,
            units=units,
            updated_at=now,
            source=source,
            is_sample=bank.is_sample,
        )
        db.session.add(stock)

    db.session.commit()
    return jsonify({"stock": stock.to_dict()})


@admin_bp.get("/camps")
@require_admin
def admin_list_camps():
    camps = DonationCamp.query.order_by(DonationCamp.event_date.asc()).all()
    return jsonify({"camps": [c.to_dict() for c in camps]})


@admin_bp.post("/camps")
@require_admin
def admin_create_camp():
    data = request.get_json(silent=True) or {}
    organizer = (data.get("organizer") or "").strip()
    venue = (data.get("venue") or "").strip()
    city = (data.get("city") or "").strip()
    event_date_str = (data.get("event_date") or "").strip()
    event_time = (data.get("event_time") or "").strip()
    contact = (data.get("contact") or "").strip()

    if not all([organizer, venue, city, event_date_str, event_time, contact]):
        return jsonify({"error": "All camp fields are required."}), 400

    try:
        parsed_date = date.fromisoformat(event_date_str)
    except ValueError:
        return jsonify({"error": "event_date must be YYYY-MM-DD."}), 400

    camp = DonationCamp(
        organizer=organizer[:180],
        venue=venue[:255],
        city=city[:100],
        event_date=parsed_date,
        event_time=event_time[:80],
        contact=contact[:120],
        is_sample=bool(data.get("is_sample", True)),
    )
    db.session.add(camp)
    db.session.commit()
    return jsonify({"camp": camp.to_dict()}), 201


@admin_bp.delete("/camps/<int:camp_id>")
@require_admin
def admin_delete_camp(camp_id: int):
    camp = DonationCamp.query.filter_by(camp_id=camp_id).first()
    if not camp:
        return jsonify({"error": "Donation camp not found."}), 404
    db.session.delete(camp)
    db.session.commit()
    return jsonify({"deleted": True})


@admin_bp.get("/donors")
@require_admin
def admin_list_donors():
    donors = Donor.query.order_by(Donor.donor_id.asc()).all()
    return jsonify({"donors": [d.to_admin_dict() for d in donors]})


@admin_bp.get("/settings")
@require_admin
def admin_get_settings():
    return jsonify(
        {
            "data_source": get_data_source_status(),
            "donor_chain": get_chain_config(),
            "eraktkosh_authorized": current_app.config.get("ERAKTKOSH_AUTHORIZED", False),
        }
    )


@admin_bp.patch("/settings")
@require_admin
def admin_update_settings():
    data = request.get_json(silent=True) or {}

    if "data_source_mode" in data:
        mode = (data["data_source_mode"] or "").strip()
        if mode not in ("sample", "eraktkosh_stub", "simulated_outage"):
            return jsonify({"error": "Invalid data_source_mode."}), 400
        set_setting("data_source_mode", mode)

    if "authorized_donor_network_enabled" in data:
        val = "true" if bool(data["authorized_donor_network_enabled"]) else "false"
        set_setting("authorized_donor_network_enabled", val)

    if "donor_chain_group_size" in data:
        try:
            size = int(data["donor_chain_group_size"])
            if size < 1 or size > 20:
                raise ValueError
            set_setting("donor_chain_group_size", str(size))
        except (TypeError, ValueError):
            return jsonify({"error": "donor_chain_group_size must be between 1 and 20."}), 400

    if "donor_chain_timeout_seconds" in data:
        try:
            timeout = int(data["donor_chain_timeout_seconds"])
            if timeout < 5 or timeout > 3600:
                raise ValueError
            set_setting("donor_chain_timeout_seconds", str(timeout))
        except (TypeError, ValueError):
            return jsonify({"error": "donor_chain_timeout_seconds must be between 5 and 3600."}), 400

    return jsonify(
        {
            "data_source": get_data_source_status(),
            "donor_chain": get_chain_config(),
        }
    )


@admin_bp.post("/import-sync")
@require_admin
def admin_trigger_sync():
    result = run_approved_source_sync()
    return jsonify(result)


@admin_bp.get("/users")
@require_admin
def admin_list_users():
    users = User.query.order_by(User.created_at.desc()).all()
    return jsonify({"users": [u.to_dict() for u in users]})


@admin_bp.patch("/users/<int:user_id>")
@require_admin
def admin_update_user(user_id: int):
    user = User.query.filter_by(user_id=user_id).first()
    if not user:
        return jsonify({"error": "User not found."}), 404
    data = request.get_json(silent=True) or {}
    if "is_active" in data:
        user.is_active = bool(data["is_active"])
    if "is_verified" in data:
        user.is_verified = bool(data["is_verified"])
    db.session.commit()
    return jsonify({"user": user.to_dict()})


@admin_bp.get("/hospitals")
@require_admin
def admin_list_hospitals():
    hospitals = Hospital.query.order_by(Hospital.created_at.desc()).all()
    return jsonify({"hospitals": [h.to_dict() for h in hospitals]})


@admin_bp.post("/verify")
@require_admin
def admin_verify_entity():
    data = request.get_json(silent=True) or {}
    target_type = (data.get("target_type") or "").strip().lower()
    target_id = data.get("target_id")
    status = (data.get("status") or "Verified").strip()
    notes = (data.get("notes") or "").strip()[:300] or None

    if target_type not in ("donor", "hospital") or status not in ("Verified", "Rejected", "Pending"):
        return jsonify({"error": "Invalid target_type or verification status."}), 400

    approved = status == "Verified"
    if target_type == "donor":
        donor = Donor.query.filter_by(donor_id=target_id).first()
        if not donor:
            return jsonify({"error": "Donor not found."}), 404
        donor.is_verified = approved
        if donor.user_id:
            u = User.query.filter_by(user_id=donor.user_id).first()
            if u:
                u.is_verified = approved
    else:
        hosp = Hospital.query.filter_by(hospital_id=target_id).first()
        if not hosp:
            return jsonify({"error": "Hospital not found."}), 404
        hosp.is_verified = approved
        bank = BloodBank.query.filter_by(hospital_id=hosp.hospital_id).first()
        if bank:
            bank.is_verified = approved
        if hosp.user_id:
            u = User.query.filter_by(user_id=hosp.user_id).first()
            if u:
                u.is_verified = approved

    rec = VerificationRecord(
        target_type=target_type,
        target_id=int(target_id),
        status=status,
        reviewed_by=g.current_admin.username,
        notes=notes,
    )
    db.session.add(rec)
    db.session.commit()
    return jsonify({"verification": rec.to_dict()})


@admin_bp.get("/complaints")
@require_admin
def admin_list_complaints():
    items = Complaint.query.order_by(Complaint.created_at.desc()).all()
    return jsonify({"complaints": [c.to_dict() for c in items]})


@admin_bp.patch("/complaints/<int:complaint_id>")
@require_admin
def admin_update_complaint(complaint_id: int):
    comp = Complaint.query.filter_by(complaint_id=complaint_id).first()
    if not comp:
        return jsonify({"error": "Complaint not found."}), 404
    data = request.get_json(silent=True) or {}
    if "status" in data and data["status"] in ("Open", "Investigating", "Resolved"):
        comp.status = data["status"]
    if "resolution_note" in data:
        comp.resolution_note = (data["resolution_note"] or "").strip()[:400] or None
    db.session.commit()
    return jsonify({"complaint": comp.to_dict()})


@admin_bp.get("/analytics")
@require_admin
def admin_analytics():
    by_status = {}
    for req in EmergencyRequest.query.all():
        by_status[req.status] = by_status.get(req.status, 0) + 1

    stock_by_group = {bg: 0 for bg in VALID_BLOOD_GROUPS}
    for s in BloodStock.query.all():
        if s.blood_group in stock_by_group:
            stock_by_group[s.blood_group] += s.units

    verifications = VerificationRecord.query.order_by(VerificationRecord.reviewed_at.desc()).limit(15).all()
    return jsonify(
        {
            "requests_by_status": by_status,
            "stock_by_blood_group": stock_by_group,
            "recent_verifications": [v.to_dict() for v in verifications],
        }
    )
