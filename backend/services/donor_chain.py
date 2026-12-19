import logging
import secrets
from flask import current_app
from sqlalchemy import or_
from models import (
    BackupQueue,
    Donor,
    DonorResponse,
    EmergencyRequest,
    TERMINAL_REQUEST_STATUSES,
    db,
    utcnow_naive,
)
from services.data_source import get_setting

logger = logging.getLogger("lifelink.donor_chain")


def is_donor_chain_enabled() -> bool:
    default_val = "true" if current_app.config.get("AUTHORIZED_DONOR_NETWORK_ENABLED", True) else "false"
    return get_setting("authorized_donor_network_enabled", default_val).lower() == "true"


def get_chain_config() -> dict:
    return {
        "enabled": is_donor_chain_enabled(),
        "group_size": max(1, int(get_setting("donor_chain_group_size", str(current_app.config.get("DONOR_CHAIN_GROUP_SIZE", 2))))),
        "stage_timeout_seconds": max(5, int(get_setting("donor_chain_timeout_seconds", str(current_app.config.get("DONOR_CHAIN_TIMEOUT_SECONDS", 120))))),
    }


def dispatch_notification(donor: Donor, request_obj: EmergencyRequest, stage: int, token: str) -> None:
    """
    Optional Email/SMS notification hook.
    Logs dispatch without exposing raw personal details publicly.
    """
    logger.info(
        "[Notification] Stage=%s | Request=%s | BloodGroup=%s | DonorCode=DNR-%04d | Channel=%s | Token=%s",
        stage,
        request_obj.request_id,
        request_obj.blood_group,
        donor.donor_id,
        donor.contact_ref,
        token,
    )


def find_matching_consented_donors(blood_group: str, location: str) -> list[Donor]:
    """
    Matches ONLY explicitly consenting, available donors from the authorized donor pool.
    Prioritizes donors matching the requested city/area.
    """
    loc = (location or "").strip()
    exact_city_or_area = (
        Donor.query.filter(
            Donor.consent.is_(True),
            Donor.availability.is_(True),
            Donor.blood_group == blood_group,
            or_(
                Donor.city.ilike(f"%{loc}%"),
                Donor.area.ilike(f"%{loc}%"),
            ),
        )
        .order_by(Donor.donor_id.asc())
        .all()
    )

    if exact_city_or_area:
        return exact_city_or_area

    # Also match if the location string contains the donor's city (e.g., "Indiranagar, Bengaluru")
    all_group_donors = (
        Donor.query.filter(
            Donor.consent.is_(True),
            Donor.availability.is_(True),
            Donor.blood_group == blood_group,
        )
        .order_by(Donor.donor_id.asc())
        .all()
    )
    loc_lower = loc.lower()
    matched = [
        d for d in all_group_donors
        if d.city.lower() in loc_lower or d.area.lower() in loc_lower
    ]
    return matched


def initialize_donor_chain(request_obj: EmergencyRequest) -> dict:
    cfg = get_chain_config()
    if not cfg["enabled"]:
        return {"started": False, "reason": "Authorized donor network is currently disabled."}

    if request_obj.status in TERMINAL_REQUEST_STATUSES:
        return {"started": False, "reason": "Request is already closed or fulfilled."}

    existing = BackupQueue.query.filter_by(request_id=request_obj.request_id).count()
    if existing > 0:
        return {"started": True, "reason": "Chain already initialized."}

    donors = find_matching_consented_donors(request_obj.blood_group, request_obj.location)
    if not donors:
        return {"started": False, "reason": "No matching consented donors found for this blood group and location."}

    group_size = cfg["group_size"]
    now = utcnow_naive()
    created_entries = []

    for idx, donor in enumerate(donors):
        stage = (idx // group_size) + 1
        token = secrets.token_urlsafe(16)
        is_first_stage = stage == 1
        entry = BackupQueue(
            request_id=request_obj.request_id,
            donor_id=donor.donor_id,
            stage=stage,
            notified_at=now if is_first_stage else None,
            status="Notified" if is_first_stage else "Pending",
            response_token=token,
        )
        db.session.add(entry)
        created_entries.append((entry, donor))

    db.session.commit()

    for entry, donor in created_entries:
        if entry.stage == 1:
            dispatch_notification(donor, request_obj, entry.stage, entry.response_token)

    return {
        "started": True,
        "total_queued": len(created_entries),
        "stages": max(e.stage for e, _ in created_entries),
    }


def stop_pending_notifications(request_id: str) -> int:
    entries = BackupQueue.query.filter(
        BackupQueue.request_id == request_id,
        BackupQueue.status.in_(("Pending", "Notified")),
    ).all()
    for entry in entries:
        entry.status = "Stopped"
    if entries:
        db.session.commit()
    return len(entries)


def evaluate_and_advance_chain(request_id: str, force_timeout: bool = False) -> dict:
    """
    Evaluates the current notification stage.
    - Stops immediately if request is Fulfilled or Closed.
    - Does not advance if donor network is disabled.
    - If required units are already accepted, stops remaining notifications.
    - Otherwise, if current active stage has timed out (or all declined), notifies next stage.
    """
    req = EmergencyRequest.query.filter_by(request_id=request_id).first()
    if not req:
        return {"advanced": False, "reason": "Request not found."}

    if req.status in TERMINAL_REQUEST_STATUSES:
        stopped = stop_pending_notifications(request_id)
        return {"advanced": False, "stopped": stopped, "reason": f"Request is {req.status}; notifications stopped."}

    cfg = get_chain_config()
    if not cfg["enabled"]:
        return {"advanced": False, "reason": "Authorized donor network is disabled."}

    entries = (
        BackupQueue.query.filter_by(request_id=request_id)
        .order_by(BackupQueue.stage.asc(), BackupQueue.queue_id.asc())
        .all()
    )
    if not entries:
        return {"advanced": False, "reason": "No backup queue entries for this request."}

    accepted_count = sum(1 for e in entries if e.status == "Accepted")
    if accepted_count >= req.units:
        stopped = stop_pending_notifications(request_id)
        return {
            "advanced": False,
            "stopped": stopped,
            "reason": "Required donor commitments reached; further notifications stopped.",
        }

    notified_entries = [e for e in entries if e.status == "Notified"]
    pending_entries = [e for e in entries if e.status == "Pending"]

    if not notified_entries:
        if not pending_entries:
            return {"advanced": False, "reason": "All backup stages completed."}
        # Notify the earliest pending stage
        next_stage = min(e.stage for e in pending_entries)
        now = utcnow_naive()
        to_notify = [e for e in pending_entries if e.stage == next_stage]
        for entry in to_notify:
            entry.status = "Notified"
            entry.notified_at = now
            dispatch_notification(entry.donor, req, next_stage, entry.response_token)
        db.session.commit()
        return {"advanced": True, "activated_stage": next_stage, "notified_count": len(to_notify)}

    active_stage = min(e.stage for e in notified_entries)
    active_stage_entries = [e for e in notified_entries if e.stage == active_stage]
    earliest_notified = min((e.notified_at for e in active_stage_entries if e.notified_at), default=utcnow_naive())
    elapsed_seconds = (utcnow_naive() - earliest_notified).total_seconds()

    if not force_timeout and elapsed_seconds < cfg["stage_timeout_seconds"]:
        return {
            "advanced": False,
            "active_stage": active_stage,
            "seconds_remaining": max(0, int(cfg["stage_timeout_seconds"] - elapsed_seconds)),
            "reason": "Waiting for current group response window.",
        }

    # Mark unresponded entries in active_stage as Timed Out and log No Response
    now = utcnow_naive()
    for entry in active_stage_entries:
        entry.status = "Timed Out"
        db.session.add(
            DonorResponse(
                request_id=request_id,
                donor_id=entry.donor_id,
                response="No Response",
                responded_at=now,
                note=f"Stage {active_stage} response window elapsed.",
            )
        )

    next_pending = [e for e in pending_entries if e.stage > active_stage]
    if not next_pending:
        db.session.commit()
        return {"advanced": False, "timed_out_stage": active_stage, "reason": "No further backup groups remaining."}

    next_stage = min(e.stage for e in next_pending)
    to_notify = [e for e in next_pending if e.stage == next_stage]
    for entry in to_notify:
        entry.status = "Notified"
        entry.notified_at = now
        dispatch_notification(entry.donor, req, next_stage, entry.response_token)

    db.session.commit()
    return {
        "advanced": True,
        "timed_out_stage": active_stage,
        "activated_stage": next_stage,
        "notified_count": len(to_notify),
    }


def record_donor_response(response_token: str, decision: str, note: str | None = None) -> tuple[dict | None, str | None]:
    if decision not in ("Accepted", "Declined"):
        return None, "Decision must be 'Accepted' or 'Declined'."

    entry = BackupQueue.query.filter_by(response_token=response_token).first()
    if not entry:
        return None, "Invalid response token."

    req = EmergencyRequest.query.filter_by(request_id=entry.request_id).first()
    if not req or req.status in TERMINAL_REQUEST_STATUSES or entry.status == "Stopped":
        return None, "This emergency request is closed or coordination is no longer active."

    if entry.status in ("Accepted", "Declined", "Timed Out"):
        return None, f"Response already finalized as '{entry.status}'."

    entry.status = decision
    db.session.add(
        DonorResponse(
            request_id=req.request_id,
            donor_id=entry.donor_id,
            response=decision,
            responded_at=utcnow_naive(),
            note=(note or "").strip()[:255] or None,
        )
    )
    db.session.commit()

    # Check if we met units or if the entire current stage declined
    all_entries = BackupQueue.query.filter_by(request_id=req.request_id).all()
    accepted_count = sum(1 for e in all_entries if e.status == "Accepted")
    if accepted_count >= req.units:
        stop_pending_notifications(req.request_id)
    elif decision == "Declined":
        same_stage_notified = [e for e in all_entries if e.stage == entry.stage and e.status == "Notified"]
        if not same_stage_notified:
            evaluate_and_advance_chain(req.request_id, force_timeout=True)

    return {
        "request_id": req.request_id,
        "stage": entry.stage,
        "decision": decision,
        "chain_summary": get_public_chain_summary(req.request_id),
    }, None


def get_public_chain_summary(request_id: str) -> dict:
    """Anonymized public summary of staged notifications (never exposes donor PII)."""
    cfg = get_chain_config()
    entries = (
        BackupQueue.query.filter_by(request_id=request_id)
        .order_by(BackupQueue.stage.asc(), BackupQueue.queue_id.asc())
        .all()
    )
    if not entries:
        return {
            "enabled": cfg["enabled"],
            "active": False,
            "total_donors_queued": 0,
            "stages": [],
            "disclaimer": (
                "Smart Backup Donor Chain operates only with an authorized, consent-based donor network "
                "and does not guarantee donor arrival or medical eligibility."
            ),
        }

    stages_map: dict[int, dict] = {}
    for e in entries:
        bucket = stages_map.setdefault(
            e.stage,
            {
                "stage": e.stage,
                "label": f"Group {e.stage}",
                "total": 0,
                "notified": 0,
                "accepted": 0,
                "declined": 0,
                "timed_out": 0,
                "pending": 0,
                "stopped": 0,
                "last_notified_at": None,
            },
        )
        bucket["total"] += 1
        key = e.status.lower().replace(" ", "_")
        if key in bucket:
            bucket[key] += 1
        if e.notified_at:
            ts = e.notified_at.isoformat() + "Z"
            if not bucket["last_notified_at"] or ts > bucket["last_notified_at"]:
                bucket["last_notified_at"] = ts

    return {
        "enabled": cfg["enabled"],
        "active": any(e.status in ("Notified", "Pending") for e in entries),
        "group_size": cfg["group_size"],
        "stage_timeout_seconds": cfg["stage_timeout_seconds"],
        "total_donors_queued": len(entries),
        "accepted_total": sum(1 for e in entries if e.status == "Accepted"),
        "stages": [stages_map[k] for k in sorted(stages_map.keys())],
        "disclaimer": (
            "Donor identities are kept strictly private. Blood banks and medical professionals must "
            "confirm all donor eligibility, compatibility, and clinical requirements."
        ),
    }


def get_admin_chain_details(request_id: str) -> list[dict]:
    entries = (
        BackupQueue.query.filter_by(request_id=request_id)
        .order_by(BackupQueue.stage.asc(), BackupQueue.queue_id.asc())
        .all()
    )
    return [
        {
            "queue_id": e.queue_id,
            "stage": e.stage,
            "status": e.status,
            "notified_at": (e.notified_at.isoformat() + "Z") if e.notified_at else None,
            "response_token": e.response_token,
            "donor": e.donor.to_admin_dict() if e.donor else None,
        }
        for e in entries
    ]
