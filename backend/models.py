from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import inspect, text

db = SQLAlchemy()

VALID_BLOOD_GROUPS = ("A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-")
VALID_URGENCIES = ("Critical", "High", "Standard")
VALID_USER_ROLES = ("user", "donor", "hospital", "admin")
VALID_REQUEST_STATUSES = (
    # LifeLink 3D lifecycle
    "Pending",
    "Matching",
    "Donor Accepted",
    "Hospital Confirmation",
    "Completed",
    "Cancelled",
    # Backward-compatible statuses
    "Submitted",
    "Under Review",
    "Contacting Facilities",
    "Fulfilled",
    "Closed",
)
TERMINAL_REQUEST_STATUSES = ("Fulfilled", "Closed", "Completed", "Cancelled")


def utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(db.Model):
    __tablename__ = "users"

    user_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    full_name = db.Column(db.String(140), nullable=False)
    email = db.Column(db.String(160), unique=True, nullable=False, index=True)
    mobile = db.Column(db.String(40), nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="user", index=True)  # user | donor | hospital | admin
    blood_group = db.Column(db.String(5), nullable=True)
    city = db.Column(db.String(100), nullable=True)
    area = db.Column(db.String(120), nullable=True)
    language = db.Column(db.String(10), nullable=False, default="en")  # en | ta
    reduced_motion = db.Column(db.Boolean, nullable=False, default=False)
    privacy_consent = db.Column(db.Boolean, nullable=False, default=True)
    notifications_enabled = db.Column(db.Boolean, nullable=False, default=True)
    is_verified = db.Column(db.Boolean, nullable=False, default=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    is_sample = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)

    def to_dict(self) -> dict:
        return {
            "user_id": self.user_id,
            "full_name": self.full_name,
            "email": self.email,
            "mobile": self.mobile,
            "role": self.role,
            "blood_group": self.blood_group,
            "city": self.city,
            "area": self.area,
            "language": self.language,
            "reduced_motion": self.reduced_motion,
            "privacy_consent": self.privacy_consent,
            "notifications_enabled": self.notifications_enabled,
            "is_verified": self.is_verified,
            "is_active": self.is_active,
            "is_sample": self.is_sample,
            "created_at": self.created_at.isoformat() + "Z",
        }


class Hospital(db.Model):
    __tablename__ = "hospitals"

    hospital_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    name = db.Column(db.String(180), nullable=False)
    facility_type = db.Column(db.String(40), nullable=False, default="Hospital")  # Hospital | Blood Bank
    address = db.Column(db.String(255), nullable=False)
    city = db.Column(db.String(100), nullable=False, index=True)
    area = db.Column(db.String(100), nullable=True)
    pin_code = db.Column(db.String(12), nullable=True)
    latitude = db.Column(db.Float, nullable=False, default=12.9716)
    longitude = db.Column(db.Float, nullable=False, default=77.5946)
    phone = db.Column(db.String(40), nullable=True)
    license_no = db.Column(db.String(80), nullable=True)
    is_verified = db.Column(db.Boolean, nullable=False, default=False)
    is_sample = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)

    def to_dict(self) -> dict:
        return {
            "hospital_id": self.hospital_id,
            "user_id": self.user_id,
            "name": self.name,
            "facility_type": self.facility_type,
            "address": self.address,
            "city": self.city,
            "area": self.area,
            "pin_code": self.pin_code,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "phone": self.phone,
            "license_no": self.license_no,
            "is_verified": self.is_verified,
            "is_sample": self.is_sample,
            "created_at": self.created_at.isoformat() + "Z",
        }


class BloodBank(db.Model):
    __tablename__ = "blood_banks"

    bank_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    hospital_id = db.Column(db.Integer, db.ForeignKey("hospitals.hospital_id", ondelete="SET NULL"), nullable=True)
    name = db.Column(db.String(180), nullable=False)
    address = db.Column(db.String(255), nullable=False)
    city = db.Column(db.String(100), nullable=False, index=True)
    area = db.Column(db.String(100), nullable=True)
    pin_code = db.Column(db.String(12), nullable=True, index=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    phone = db.Column(db.String(40), nullable=True)
    is_verified = db.Column(db.Boolean, nullable=False, default=True)
    is_sample = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)

    stocks = db.relationship("BloodStock", back_populates="bank", cascade="all, delete-orphan")

    def to_dict(self) -> dict:
        return {
            "bank_id": self.bank_id,
            "hospital_id": self.hospital_id,
            "name": self.name,
            "address": self.address,
            "city": self.city,
            "area": self.area,
            "pin_code": self.pin_code,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "phone": self.phone,
            "is_verified": self.is_verified,
            "is_sample": self.is_sample,
        }


class BloodStock(db.Model):
    __tablename__ = "blood_stock"
    __table_args__ = (
        db.UniqueConstraint("bank_id", "blood_group", name="uq_bank_blood_group"),
    )

    stock_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    bank_id = db.Column(db.Integer, db.ForeignKey("blood_banks.bank_id", ondelete="CASCADE"), nullable=False)
    blood_group = db.Column(db.String(5), nullable=False, index=True)
    units = db.Column(db.Integer, nullable=False, default=0)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)
    source = db.Column(db.String(150), nullable=False, default="Sample Verified Registry (Demo)")
    is_sample = db.Column(db.Boolean, nullable=False, default=True)

    bank = db.relationship("BloodBank", back_populates="stocks")

    def to_dict(self) -> dict:
        return {
            "stock_id": self.stock_id,
            "bank_id": self.bank_id,
            "blood_group": self.blood_group,
            "units": self.units,
            "updated_at": self.updated_at.isoformat() + "Z",
            "source": self.source,
            "is_sample": self.is_sample,
        }


class InventoryHistory(db.Model):
    __tablename__ = "inventory_history"

    history_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    bank_id = db.Column(db.Integer, db.ForeignKey("blood_banks.bank_id", ondelete="CASCADE"), nullable=False)
    blood_group = db.Column(db.String(5), nullable=False)
    previous_units = db.Column(db.Integer, nullable=False, default=0)
    new_units = db.Column(db.Integer, nullable=False, default=0)
    updated_by = db.Column(db.String(120), nullable=False, default="System")
    source = db.Column(db.String(150), nullable=False, default="Facility Portal")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)

    def to_dict(self) -> dict:
        return {
            "history_id": self.history_id,
            "bank_id": self.bank_id,
            "blood_group": self.blood_group,
            "previous_units": self.previous_units,
            "new_units": self.new_units,
            "updated_by": self.updated_by,
            "source": self.source,
            "created_at": self.created_at.isoformat() + "Z",
        }


class EmergencyRequest(db.Model):
    __tablename__ = "emergency_requests"

    request_id = db.Column(db.String(32), primary_key=True)
    requester_user_id = db.Column(db.Integer, db.ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    assigned_hospital_id = db.Column(db.Integer, db.ForeignKey("hospitals.hospital_id", ondelete="SET NULL"), nullable=True)
    blood_group = db.Column(db.String(5), nullable=False)
    units = db.Column(db.Integer, nullable=False)
    hospital = db.Column(db.String(180), nullable=False)
    location = db.Column(db.String(150), nullable=False)
    urgency = db.Column(db.String(20), nullable=False, default="High")
    contact_method = db.Column(db.String(150), nullable=False)
    contact_person = db.Column(db.String(120), nullable=True)
    requester_name = db.Column(db.String(120), nullable=True)
    required_datetime = db.Column(db.String(80), nullable=True)
    notes = db.Column(db.String(500), nullable=True)
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    status = db.Column(db.String(40), nullable=False, default="Submitted")
    is_suspicious = db.Column(db.Boolean, nullable=False, default=False)
    duplicate_flag_reason = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive, onupdate=utcnow_naive)

    queue_entries = db.relationship("BackupQueue", back_populates="request", cascade="all, delete-orphan")
    responses = db.relationship("DonorResponse", back_populates="request", cascade="all, delete-orphan")

    def to_dict(self, include_contact: bool = False) -> dict:
        data = {
            "request_id": self.request_id,
            "requester_user_id": self.requester_user_id,
            "assigned_hospital_id": self.assigned_hospital_id,
            "blood_group": self.blood_group,
            "units": self.units,
            "hospital": self.hospital,
            "location": self.location,
            "urgency": self.urgency,
            "required_datetime": self.required_datetime,
            "status": self.status,
            "is_suspicious": self.is_suspicious,
            "duplicate_flag_reason": self.duplicate_flag_reason,
            "created_at": self.created_at.isoformat() + "Z",
            "updated_at": self.updated_at.isoformat() + "Z",
        }
        if include_contact:
            data["contact_method"] = self.contact_method
            data["contact_person"] = self.contact_person or self.requester_name
            data["requester_name"] = self.requester_name
            data["notes"] = self.notes
        return data


class Donor(db.Model):
    """Stores ONLY explicitly consented, authorized donor network records."""
    __tablename__ = "donors"

    donor_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    display_name = db.Column(db.String(120), nullable=True)
    blood_group = db.Column(db.String(5), nullable=False, index=True)
    area = db.Column(db.String(120), nullable=False)
    city = db.Column(db.String(100), nullable=False, index=True)
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    contact_ref = db.Column(db.String(120), nullable=False)
    consent = db.Column(db.Boolean, nullable=False, default=False)
    availability = db.Column(db.Boolean, nullable=False, default=True)
    is_verified = db.Column(db.Boolean, nullable=False, default=True)
    eligibility_ok = db.Column(db.Boolean, nullable=False, default=True)
    last_donated_at = db.Column(db.Date, nullable=True)
    response_score = db.Column(db.Float, nullable=False, default=0.9)
    is_sample = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)

    def to_public_card(
        self,
        distance_km: float | None = None,
        match_score: int | None = None,
        match_reason: str | None = None,
        compatibility_type: str | None = None,
    ) -> dict:
        # Approximate area coords only (never expose private contact_ref or home street)
        return {
            "donor_id": self.donor_id,
            "donor_code": f"DNR-{self.donor_id:04d}",
            "display_name": self.display_name or f"Verified Donor #{self.donor_id:03d}",
            "blood_group": self.blood_group,
            "city": self.city,
            "area": self.area,
            "approx_latitude": self.latitude,
            "approx_longitude": self.longitude,
            "availability": self.availability,
            "is_verified": self.is_verified,
            "eligibility_ok": self.eligibility_ok,
            "distance_km": distance_km,
            "match_score": match_score,
            "match_reason": match_reason,
            "compatibility_type": compatibility_type,
            "is_sample": self.is_sample,
            "privacy_mode": "Relay Protected (Consent Required)",
        }

    def to_admin_dict(self) -> dict:
        return {
            "donor_id": self.donor_id,
            "user_id": self.user_id,
            "donor_code": f"DNR-{self.donor_id:04d}",
            "display_name": self.display_name or f"Donor #{self.donor_id:03d}",
            "blood_group": self.blood_group,
            "area": self.area,
            "city": self.city,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "contact_ref": self.contact_ref,
            "consent": self.consent,
            "availability": self.availability,
            "is_verified": self.is_verified,
            "eligibility_ok": self.eligibility_ok,
            "response_score": self.response_score,
            "is_sample": self.is_sample,
        }


class DonorResponse(db.Model):
    __tablename__ = "donor_responses"

    response_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    request_id = db.Column(db.String(32), db.ForeignKey("emergency_requests.request_id", ondelete="CASCADE"), nullable=False)
    donor_id = db.Column(db.Integer, db.ForeignKey("donors.donor_id", ondelete="CASCADE"), nullable=False)
    response = db.Column(db.String(30), nullable=False)  # Accepted | Declined | No Response
    responded_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)
    note = db.Column(db.String(255), nullable=True)

    request = db.relationship("EmergencyRequest", back_populates="responses")
    donor = db.relationship("Donor")


class BackupQueue(db.Model):
    __tablename__ = "backup_queue"

    queue_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    request_id = db.Column(db.String(32), db.ForeignKey("emergency_requests.request_id", ondelete="CASCADE"), nullable=False)
    donor_id = db.Column(db.Integer, db.ForeignKey("donors.donor_id", ondelete="CASCADE"), nullable=False)
    stage = db.Column(db.Integer, nullable=False)
    notified_at = db.Column(db.DateTime, nullable=True)
    status = db.Column(db.String(30), nullable=False, default="Pending")  # Pending | Notified | Accepted | Declined | Timed Out | Stopped
    response_token = db.Column(db.String(64), nullable=False)

    request = db.relationship("EmergencyRequest", back_populates="queue_entries")
    donor = db.relationship("Donor")


class Notification(db.Model):
    __tablename__ = "notifications"

    notification_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.user_id", ondelete="CASCADE"), nullable=True, index=True)
    role_target = db.Column(db.String(20), nullable=True, index=True)
    title = db.Column(db.String(160), nullable=False)
    message = db.Column(db.String(500), nullable=False)
    category = db.Column(db.String(40), nullable=False, default="system")
    related_request_id = db.Column(db.String(32), nullable=True)
    is_read = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)

    def to_dict(self) -> dict:
        return {
            "notification_id": self.notification_id,
            "user_id": self.user_id,
            "role_target": self.role_target,
            "title": self.title,
            "message": self.message,
            "category": self.category,
            "related_request_id": self.related_request_id,
            "is_read": self.is_read,
            "created_at": self.created_at.isoformat() + "Z",
        }


class DonationHistory(db.Model):
    __tablename__ = "donation_history"

    history_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    donor_id = db.Column(db.Integer, db.ForeignKey("donors.donor_id", ondelete="CASCADE"), nullable=False, index=True)
    request_id = db.Column(db.String(32), nullable=True)
    hospital_name = db.Column(db.String(180), nullable=False)
    blood_group = db.Column(db.String(5), nullable=False)
    units = db.Column(db.Integer, nullable=False, default=1)
    donated_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)
    notes = db.Column(db.String(255), nullable=True)
    is_sample = db.Column(db.Boolean, nullable=False, default=True)

    def to_dict(self) -> dict:
        return {
            "history_id": self.history_id,
            "donor_id": self.donor_id,
            "request_id": self.request_id,
            "hospital_name": self.hospital_name,
            "blood_group": self.blood_group,
            "units": self.units,
            "donated_at": self.donated_at.isoformat() + "Z",
            "notes": self.notes,
            "is_sample": self.is_sample,
        }


class VerificationRecord(db.Model):
    __tablename__ = "verification_records"

    verification_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    target_type = db.Column(db.String(30), nullable=False)  # donor | hospital
    target_id = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(30), nullable=False, default="Pending")  # Pending | Verified | Rejected
    reviewed_by = db.Column(db.String(120), nullable=True)
    notes = db.Column(db.String(300), nullable=True)
    reviewed_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)

    def to_dict(self) -> dict:
        return {
            "verification_id": self.verification_id,
            "target_type": self.target_type,
            "target_id": self.target_id,
            "status": self.status,
            "reviewed_by": self.reviewed_by,
            "notes": self.notes,
            "reviewed_at": self.reviewed_at.isoformat() + "Z",
        }


class Complaint(db.Model):
    __tablename__ = "complaints"

    complaint_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    reporter_name = db.Column(db.String(120), nullable=False, default="Citizen")
    subject = db.Column(db.String(180), nullable=False)
    description = db.Column(db.String(600), nullable=False)
    status = db.Column(db.String(30), nullable=False, default="Open")  # Open | Investigating | Resolved
    resolution_note = db.Column(db.String(400), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)

    def to_dict(self) -> dict:
        return {
            "complaint_id": self.complaint_id,
            "user_id": self.user_id,
            "reporter_name": self.reporter_name,
            "subject": self.subject,
            "description": self.description,
            "status": self.status,
            "resolution_note": self.resolution_note,
            "created_at": self.created_at.isoformat() + "Z",
        }


class DonationCamp(db.Model):
    __tablename__ = "donation_camps"

    camp_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    organizer = db.Column(db.String(180), nullable=False)
    venue = db.Column(db.String(255), nullable=False)
    city = db.Column(db.String(100), nullable=False, index=True)
    event_date = db.Column(db.Date, nullable=False)
    event_time = db.Column(db.String(80), nullable=False)
    contact = db.Column(db.String(120), nullable=False)
    is_sample = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)

    def to_dict(self) -> dict:
        return {
            "camp_id": self.camp_id,
            "organizer": self.organizer,
            "venue": self.venue,
            "city": self.city,
            "event_date": self.event_date.isoformat(),
            "event_time": self.event_time,
            "contact": self.contact,
            "is_sample": self.is_sample,
        }


class Admin(db.Model):
    __tablename__ = "admins"

    admin_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(40), nullable=False, default="admin")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)


class SystemSetting(db.Model):
    __tablename__ = "system_settings"

    setting_key = db.Column(db.String(80), primary_key=True)
    setting_value = db.Column(db.String(255), nullable=False)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive, onupdate=utcnow_naive)


class ImportLog(db.Model):
    __tablename__ = "import_logs"

    log_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    source_name = db.Column(db.String(120), nullable=False)
    status = db.Column(db.String(30), nullable=False)  # Success | Unavailable | Unauthorized | Error
    records_processed = db.Column(db.Integer, nullable=False, default=0)
    message = db.Column(db.String(500), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow_naive)

    def to_dict(self) -> dict:
        return {
            "log_id": self.log_id,
            "source_name": self.source_name,
            "status": self.status,
            "records_processed": self.records_processed,
            "message": self.message,
            "created_at": self.created_at.isoformat() + "Z",
        }


def ensure_schema_columns() -> None:
    """Safely add newly introduced columns when upgrading an existing database."""
    inspector = inspect(db.engine)
    existing_tables = set(inspector.get_table_names())
    is_postgres = db.engine.dialect.name == "postgresql"
    bool_true = "TRUE" if is_postgres else "1"
    bool_false = "FALSE" if is_postgres else "0"

    alterations = {
        "blood_banks": [
            ("hospital_id", "INTEGER"),
            ("is_verified", f"BOOLEAN DEFAULT {bool_true}"),
        ],
        "emergency_requests": [
            ("requester_user_id", "INTEGER"),
            ("assigned_hospital_id", "INTEGER"),
            ("contact_person", "VARCHAR(120)"),
            ("required_datetime", "VARCHAR(80)"),
            ("latitude", "FLOAT"),
            ("longitude", "FLOAT"),
            ("is_suspicious", f"BOOLEAN DEFAULT {bool_false}"),
            ("duplicate_flag_reason", "VARCHAR(255)"),
        ],
        "donors": [
            ("user_id", "INTEGER"),
            ("display_name", "VARCHAR(120)"),
            ("latitude", "FLOAT"),
            ("longitude", "FLOAT"),
            ("is_verified", f"BOOLEAN DEFAULT {bool_true}"),
            ("eligibility_ok", f"BOOLEAN DEFAULT {bool_true}"),
            ("last_donated_at", "DATE"),
            ("response_score", "FLOAT DEFAULT 0.9"),
        ],
    }

    for table_name, columns in alterations.items():
        if table_name not in existing_tables:
            continue
        existing_cols = {col["name"] for col in inspector.get_columns(table_name)}
        for col_name, col_type in columns:
            if col_name not in existing_cols:
                db.session.execute(
                    text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}")
                )
    db.session.commit()
