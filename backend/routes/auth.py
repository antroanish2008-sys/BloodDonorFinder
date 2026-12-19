from flask import Blueprint, g, jsonify, request
from models import (
    BloodBank,
    BloodStock,
    Donor,
    Hospital,
    VALID_BLOOD_GROUPS,
    VerificationRecord,
    db,
    utcnow_naive,
)
from services.ai_engine import create_notification, resolve_city_coords
from services.auth import (
    create_user_token,
    hash_password,
    require_auth,
    verify_password,
)
from services.data_source import SAMPLE_SOURCE_LABEL, normalize_blood_group

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register_user():
    data = request.get_json(silent=True) or {}
    errors = {}

    role = (data.get("role") or "user").strip().lower()
    if role not in ("user", "donor", "hospital"):
        errors["role"] = "Registration role must be user, donor, or hospital."

    full_name = (data.get("full_name") or "").strip()
    if len(full_name) < 2:
        errors["full_name"] = "Full name or facility name is required."

    email = (data.get("email") or "").strip().lower()
    if "@" not in email or len(email) < 5:
        errors["email"] = "Valid email address is required."
    elif email and __import__("models").User.query.filter_by(email=email).first():
        errors["email"] = "An account with this email already exists."

    mobile = (data.get("mobile") or "").strip()
    if len(mobile) < 6:
        errors["mobile"] = "Valid mobile number is required."

    password = data.get("password") or ""
    if len(password) < 6:
        errors["password"] = "Password must be at least 6 characters."

    city = (data.get("city") or "").strip()
    if len(city) < 2:
        errors["city"] = "City is required."

    area = (data.get("area") or "").strip() or city

    blood_group = normalize_blood_group(data.get("blood_group"))
    if role == "donor" and not blood_group:
        errors["blood_group"] = "Valid ABO/Rh blood group is required for donors."

    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    from models import User

    user = User(
        full_name=full_name[:140],
        email=email[:160],
        mobile=mobile[:40],
        password_hash=hash_password(password),
        role=role,
        blood_group=blood_group,
        city=city[:100],
        area=area[:120],
        language=(data.get("language") or "en")[:10],
        privacy_consent=bool(data.get("privacy_consent", True)),
        notifications_enabled=bool(data.get("notifications_enabled", True)),
        is_verified=(role == "user"),
        is_sample=False,
    )
    db.session.add(user)
    db.session.flush()

    lat, lng = resolve_city_coords(city)

    if role == "donor":
        donor = Donor(
            user_id=user.user_id,
            display_name=full_name[:120],
            blood_group=blood_group,
            city=city[:100],
            area=area[:120],
            latitude=lat,
            longitude=lng,
            contact_ref=f"Account/{mobile[:80]}",
            consent=bool(data.get("privacy_consent", True)),
            availability=bool(data.get("availability", True)),
            is_verified=False,
            eligibility_ok=True,
            is_sample=False,
        )
        db.session.add(donor)
        db.session.flush()
        db.session.add(
            VerificationRecord(
                target_type="donor",
                target_id=donor.donor_id,
                status="Pending",
                notes="New donor registration awaiting admin review.",
            )
        )

    elif role == "hospital":
        facility_type = (data.get("facility_type") or "Hospital").strip()
        address = (data.get("address") or f"{area}, {city}").strip()
        hosp = Hospital(
            user_id=user.user_id,
            name=full_name[:180],
            facility_type=facility_type if facility_type in ("Hospital", "Blood Bank") else "Hospital",
            address=address[:255],
            city=city[:100],
            area=area[:120],
            pin_code=(data.get("pin_code") or "").strip()[:12] or None,
            latitude=lat or 12.9716,
            longitude=lng or 77.5946,
            phone=mobile[:40],
            license_no=(data.get("license_no") or "").strip()[:80] or "PENDING-LICENSE",
            is_verified=False,
            is_sample=False,
        )
        db.session.add(hosp)
        db.session.flush()

        bank = BloodBank(
            hospital_id=hosp.hospital_id,
            name=full_name[:180],
            address=address[:255],
            city=city[:100],
            area=area[:120],
            pin_code=hosp.pin_code,
            latitude=hosp.latitude,
            longitude=hosp.longitude,
            phone=mobile[:40],
            is_verified=False,
            is_sample=False,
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
                    source=f"{full_name[:60]} (Pending Verification)",
                    is_sample=False,
                )
            )
        db.session.add(
            VerificationRecord(
                target_type="hospital",
                target_id=hosp.hospital_id,
                status="Pending",
                notes="New hospital/blood bank registration awaiting verification.",
            )
        )

    create_notification(
        user_id=user.user_id,
        role_target=role,
        title="Welcome to LifeLink 3D",
        message="Your account is active. You can update preferences, privacy, and notifications anytime in Settings.",
        category="system",
        commit=False,
    )
    db.session.commit()

    token = create_user_token(user)
    return jsonify({"token": token, "user": user.to_dict()}), 201


@auth_bp.post("/login")
def login_user():
    from models import User

    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email, is_active=True).first()
    if not user or not verify_password(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    token = create_user_token(user)
    return jsonify({"token": token, "user": user.to_dict()})


@auth_bp.get("/me")
@require_auth()
def get_me():
    user = getattr(g, "current_user", None)
    if not user:
        return jsonify({"user": {"role": "admin", "full_name": "Administrator"}})
    return jsonify({"user": user.to_dict()})


@auth_bp.patch("/settings")
@require_auth()
def update_settings():
    user = getattr(g, "current_user", None)
    if not user:
        return jsonify({"error": "User account session required."}), 400

    data = request.get_json(silent=True) or {}
    if "full_name" in data and len((data["full_name"] or "").strip()) >= 2:
        user.full_name = data["full_name"].strip()[:140]
    if "mobile" in data and len((data["mobile"] or "").strip()) >= 6:
        user.mobile = data["mobile"].strip()[:40]
    if "city" in data and len((data["city"] or "").strip()) >= 2:
        user.city = data["city"].strip()[:100]
    if "area" in data:
        user.area = (data["area"] or "").strip()[:120]
    if "blood_group" in data:
        bg = normalize_blood_group(data["blood_group"])
        if bg:
            user.blood_group = bg
    if "language" in data and data["language"] in ("en", "ta"):
        user.language = data["language"]
    if "reduced_motion" in data:
        user.reduced_motion = bool(data["reduced_motion"])
    if "privacy_consent" in data:
        user.privacy_consent = bool(data["privacy_consent"])
        donor = Donor.query.filter_by(user_id=user.user_id).first()
        if donor:
            donor.consent = user.privacy_consent
    if "notifications_enabled" in data:
        user.notifications_enabled = bool(data["notifications_enabled"])

    db.session.commit()
    return jsonify({"user": user.to_dict(), "message": "Settings saved."})


@auth_bp.post("/password")
@require_auth()
def change_password():
    user = getattr(g, "current_user", None)
    if not user:
        return jsonify({"error": "User account session required."}), 400

    data = request.get_json(silent=True) or {}
    current_pw = data.get("current_password") or ""
    new_pw = data.get("new_password") or ""
    if not verify_password(user.password_hash, current_pw):
        return jsonify({"error": "Current password is incorrect."}), 400
    if len(new_pw) < 6:
        return jsonify({"error": "New password must be at least 6 characters."}), 400

    user.password_hash = hash_password(new_pw)
    db.session.commit()
    return jsonify({"message": "Password updated successfully."})


@auth_bp.delete("/account")
@require_auth()
def delete_account():
    user = getattr(g, "current_user", None)
    if not user:
        return jsonify({"error": "User account session required."}), 400
    if user.is_sample:
        return jsonify({"error": "Demo sample accounts cannot be deleted."}), 400

    user.is_active = False
    donor = Donor.query.filter_by(user_id=user.user_id).first()
    if donor:
        donor.availability = False
        donor.consent = False
    db.session.commit()
    return jsonify({"deleted": True, "message": "Your account has been deactivated and donor sharing disabled."})
