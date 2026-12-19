from datetime import date, timedelta
from flask import current_app
from models import (
    Admin,
    BloodBank,
    BloodStock,
    Complaint,
    DonationCamp,
    DonationHistory,
    Donor,
    EmergencyRequest,
    Hospital,
    ImportLog,
    InventoryHistory,
    Notification,
    SystemSetting,
    User,
    VALID_BLOOD_GROUPS,
    VerificationRecord,
    db,
    utcnow_naive,
)
from services.auth import hash_password
from services.data_source import SAMPLE_SOURCE_LABEL


def seed_database() -> None:
    """Idempotently populates initial sample data, demo role accounts, settings, and default admin."""
    default_settings = {
        "data_source_mode": current_app.config.get("DATA_SOURCE_MODE", "sample"),
        "authorized_donor_network_enabled": (
            "true" if current_app.config.get("AUTHORIZED_DONOR_NETWORK_ENABLED", True) else "false"
        ),
        "donor_chain_group_size": str(current_app.config.get("DONOR_CHAIN_GROUP_SIZE", 2)),
        "donor_chain_timeout_seconds": str(current_app.config.get("DONOR_CHAIN_TIMEOUT_SECONDS", 120)),
    }
    for key, value in default_settings.items():
        if not SystemSetting.query.filter_by(setting_key=key).first():
            db.session.add(SystemSetting(setting_key=key, setting_value=value))

    if not Admin.query.first():
        db.session.add(
            Admin(
                username=current_app.config["DEFAULT_ADMIN_USERNAME"],
                password_hash=hash_password(current_app.config["DEFAULT_ADMIN_PASSWORD"]),
                role="admin",
            )
        )

    # Demo multi-role accounts (clearly labelled fictional demo users)
    demo_user = User.query.filter_by(email="user@lifelink3d.demo").first()
    demo_donor_user = User.query.filter_by(email="donor@lifelink3d.demo").first()
    demo_hospital_user = User.query.filter_by(email="hospital@lifelink3d.demo").first()
    demo_admin_user = User.query.filter_by(email="admin@lifelink3d.demo").first()

    if not demo_user:
        demo_user = User(
            full_name="Aarav Nair (Demo Receiver)",
            email="user@lifelink3d.demo",
            mobile="+91-98000-10001",
            password_hash=hash_password("DemoUser@2026"),
            role="user",
            blood_group="O+",
            city="Bengaluru",
            area="Indiranagar",
            language="en",
            is_verified=True,
            is_sample=True,
        )
        db.session.add(demo_user)

    if not demo_donor_user:
        demo_donor_user = User(
            full_name="Kavya Sundaram (Demo Donor)",
            email="donor@lifelink3d.demo",
            mobile="+91-98000-10002",
            password_hash=hash_password("DemoDonor@2026"),
            role="donor",
            blood_group="O+",
            city="Bengaluru",
            area="Indiranagar",
            language="en",
            is_verified=True,
            is_sample=True,
        )
        db.session.add(demo_donor_user)

    if not demo_hospital_user:
        demo_hospital_user = User(
            full_name="Metro Trauma & Blood Centre (Demo)",
            email="hospital@lifelink3d.demo",
            mobile="+91-80-2221-0101",
            password_hash=hash_password("DemoHospital@2026"),
            role="hospital",
            blood_group=None,
            city="Bengaluru",
            area="Richmond Town",
            language="en",
            is_verified=True,
            is_sample=True,
        )
        db.session.add(demo_hospital_user)

    if not demo_admin_user:
        demo_admin_user = User(
            full_name="LifeLink Command Admin",
            email="admin@lifelink3d.demo",
            mobile="+91-80-2221-9999",
            password_hash=hash_password(current_app.config["DEFAULT_ADMIN_PASSWORD"]),
            role="admin",
            city="Bengaluru",
            area="Central Command",
            language="en",
            is_verified=True,
            is_sample=True,
        )
        db.session.add(demo_admin_user)

    db.session.flush()

    if Hospital.query.count() == 0:
        sample_hospitals = [
            Hospital(
                user_id=demo_hospital_user.user_id,
                name="Bengaluru Central Civic Blood Centre (Sample)",
                facility_type="Blood Bank",
                address="14 Victoria Road, Richmond Town",
                city="Bengaluru",
                area="Richmond Town",
                pin_code="560025",
                latitude=12.9668,
                longitude=77.6068,
                phone="+91-80-2221-0101",
                license_no="KA-BB-DEMO-001",
                is_verified=True,
                is_sample=True,
            ),
            Hospital(
                name="St. Nova Emergency Medical Centre (Sample)",
                facility_type="Hospital",
                address="42 100 Feet Road, Indiranagar",
                city="Bengaluru",
                area="Indiranagar",
                pin_code="560038",
                latitude=12.9784,
                longitude=77.6408,
                phone="+91-80-2528-9000",
                license_no="KA-HSP-DEMO-002",
                is_verified=True,
                is_sample=True,
            ),
            Hospital(
                name="Chennai Harbour Life Medical Hospital (Sample)",
                facility_type="Hospital",
                address="Park Town, EVR Periyar Salai",
                city="Chennai",
                area="Park Town",
                pin_code="600003",
                latitude=13.0816,
                longitude=80.2755,
                phone="+91-44-2530-0707",
                license_no="TN-HSP-DEMO-003",
                is_verified=True,
                is_sample=True,
            ),
            Hospital(
                name="Adyar Coastal Blood Vault (Sample Pending)",
                facility_type="Blood Bank",
                address="18 LB Road, Adyar",
                city="Chennai",
                area="Adyar",
                pin_code="600020",
                latitude=13.0012,
                longitude=80.2565,
                phone="+91-44-2441-8899",
                license_no="TN-BB-DEMO-004",
                is_verified=False,
                is_sample=True,
            ),
        ]
        db.session.add_all(sample_hospitals)
        db.session.flush()

    if BloodBank.query.count() == 0:
        first_hospital = Hospital.query.first()
        sample_banks = [
            {
                "hospital_id": first_hospital.hospital_id if first_hospital else None,
                "name": "Bengaluru Central Civic Blood Centre (Sample)",
                "address": "14 Victoria Road, Richmond Town",
                "city": "Bengaluru",
                "area": "Richmond Town",
                "pin_code": "560025",
                "latitude": 12.9668,
                "longitude": 77.6068,
                "phone": "+91-80-2221-0101",
                "stocks": {"A+": 14, "A-": 3, "B+": 18, "B-": 2, "O+": 22, "O-": 4, "AB+": 6, "AB-": 1},
                "mins_ago": 18,
            },
            {
                "name": "Indiranagar Community Blood Bank (Sample)",
                "address": "100 Feet Road, HAL 2nd Stage",
                "city": "Bengaluru",
                "area": "Indiranagar",
                "pin_code": "560038",
                "latitude": 12.9784,
                "longitude": 77.6408,
                "phone": "+91-80-2528-0202",
                "stocks": {"A+": 9, "A-": 0, "B+": 11, "B-": 4, "O+": 15, "O-": 2, "AB+": 5, "AB-": 0},
                "mins_ago": 42,
            },
            {
                "name": "Jayanagar Regional Transfusion Unit (Sample)",
                "address": "4th Block, 11th Main Road",
                "city": "Bengaluru",
                "area": "Jayanagar",
                "pin_code": "560011",
                "latitude": 12.9250,
                "longitude": 77.5938,
                "phone": "+91-80-2663-0303",
                "stocks": {"A+": 6, "A-": 2, "B+": 7, "B-": 0, "O+": 10, "O-": 0, "AB+": 3, "AB-": 2},
                "mins_ago": 65,
            },
            {
                "name": "Mumbai Metro Red Cross Blood Bank (Sample)",
                "address": "22 Shahid Bhagat Singh Road, Fort",
                "city": "Mumbai",
                "area": "Fort",
                "pin_code": "400001",
                "latitude": 18.9322,
                "longitude": 72.8357,
                "phone": "+91-22-2266-0404",
                "stocks": {"A+": 20, "A-": 5, "B+": 16, "B-": 3, "O+": 25, "O-": 6, "AB+": 8, "AB-": 2},
                "mins_ago": 15,
            },
            {
                "name": "Andheri West Care Blood Centre (Sample)",
                "address": "Link Road, Near DN Nagar Metro",
                "city": "Mumbai",
                "area": "Andheri West",
                "pin_code": "400053",
                "latitude": 19.1264,
                "longitude": 72.8322,
                "phone": "+91-22-2639-0505",
                "stocks": {"A+": 8, "A-": 1, "B+": 12, "B-": 2, "O+": 9, "O-": 1, "AB+": 4, "AB-": 0},
                "mins_ago": 50,
            },
            {
                "name": "Delhi Capital Medical Blood Bank (Sample)",
                "address": "Ansari Nagar East, Ring Road",
                "city": "Delhi",
                "area": "Ansari Nagar",
                "pin_code": "110029",
                "latitude": 28.5672,
                "longitude": 77.2100,
                "phone": "+91-11-2658-0606",
                "stocks": {"A+": 16, "A-": 4, "B+": 19, "B-": 5, "O+": 21, "O-": 5, "AB+": 7, "AB-": 3},
                "mins_ago": 24,
            },
            {
                "name": "Chennai Harbour Life Blood Centre (Sample)",
                "address": "Park Town, EVR Periyar Salai",
                "city": "Chennai",
                "area": "Park Town",
                "pin_code": "600003",
                "latitude": 13.0816,
                "longitude": 80.2755,
                "phone": "+91-44-2530-0707",
                "stocks": {"A+": 11, "A-": 2, "B+": 14, "B-": 1, "O+": 17, "O-": 3, "AB+": 5, "AB-": 1},
                "mins_ago": 35,
            },
            {
                "name": "Hyderabad Jubilee Blood Services (Sample)",
                "address": "Road No. 12, Banjara Hills",
                "city": "Hyderabad",
                "area": "Banjara Hills",
                "pin_code": "500034",
                "latitude": 17.4126,
                "longitude": 78.4400,
                "phone": "+91-40-2335-0808",
                "stocks": {"A+": 10, "A-": 3, "B+": 13, "B-": 2, "O+": 16, "O-": 2, "AB+": 4, "AB-": 1},
                "mins_ago": 30,
            },
        ]

        now = utcnow_naive()
        for item in sample_banks:
            bank = BloodBank(
                hospital_id=item.get("hospital_id"),
                name=item["name"],
                address=item["address"],
                city=item["city"],
                area=item["area"],
                pin_code=item["pin_code"],
                latitude=item["latitude"],
                longitude=item["longitude"],
                phone=item["phone"],
                is_verified=True,
                is_sample=True,
            )
            db.session.add(bank)
            db.session.flush()
            updated_at = now - timedelta(minutes=item["mins_ago"])
            for bg in VALID_BLOOD_GROUPS:
                db.session.add(
                    BloodStock(
                        bank_id=bank.bank_id,
                        blood_group=bg,
                        units=item["stocks"].get(bg, 0),
                        updated_at=updated_at,
                        source=SAMPLE_SOURCE_LABEL,
                        is_sample=True,
                    )
                )

    if DonationCamp.query.count() == 0:
        today = date.today()
        camps = [
            DonationCamp(
                organizer="Civic Youth Red Cross Chapter (Sample)",
                venue="Cubbon Park Bandstand Pavilion",
                city="Bengaluru",
                event_date=today + timedelta(days=5),
                event_time="09:00 AM - 02:00 PM",
                contact="camps-blr@lifelink-demo.org | +91-80-4000-1111",
                is_sample=True,
            ),
            DonationCamp(
                organizer="Tech Park Wellness Initiative (Sample)",
                venue="Indiranagar Community Hall, 12th Main",
                city="Bengaluru",
                event_date=today + timedelta(days=11),
                event_time="10:00 AM - 04:00 PM",
                contact="wellness-blr@lifelink-demo.org | +91-80-4000-2222",
                is_sample=True,
            ),
            DonationCamp(
                organizer="Western Suburbs Voluntary Donors Guild (Sample)",
                venue="Andheri Sports Complex Foyer",
                city="Mumbai",
                event_date=today + timedelta(days=7),
                event_time="08:30 AM - 01:30 PM",
                contact="mumbai-camps@lifelink-demo.org | +91-22-4000-3333",
                is_sample=True,
            ),
            DonationCamp(
                organizer="Capital University NSS Blood Drive (Sample)",
                venue="North Campus Auditorium",
                city="Delhi",
                event_date=today + timedelta(days=14),
                event_time="09:30 AM - 03:30 PM",
                contact="nss-delhi@lifelink-demo.org | +91-11-4000-4444",
                is_sample=True,
            ),
        ]
        db.session.add_all(camps)

    if Donor.query.count() == 0:
        # Preserve exact 5 consented O+ donors in Bengaluru + 1 unconsented donor for existing tests
        donors = [
            Donor(user_id=demo_donor_user.user_id, display_name="Kavya S. (Demo)", blood_group="O+", area="Indiranagar", city="Bengaluru", latitude=12.9784, longitude=77.6408, contact_ref="SMS/Relay #BLR-101", consent=True, availability=True, is_verified=True, response_score=0.98, is_sample=True),
            Donor(display_name="Rohan M. (Demo)", blood_group="O+", area="Richmond Town", city="Bengaluru", latitude=12.9668, longitude=77.6068, contact_ref="SMS/Relay #BLR-102", consent=True, availability=True, is_verified=True, response_score=0.94, is_sample=True),
            Donor(display_name="Divya K. (Demo)", blood_group="O+", area="Jayanagar", city="Bengaluru", latitude=12.9250, longitude=77.5938, contact_ref="Email/Relay #BLR-103", consent=True, availability=True, is_verified=True, response_score=0.91, is_sample=True),
            Donor(display_name="Arjun V. (Demo)", blood_group="O+", area="Koramangala", city="Bengaluru", latitude=12.9352, longitude=77.6245, contact_ref="SMS/Relay #BLR-104", consent=True, availability=True, is_verified=True, response_score=0.89, is_sample=True),
            Donor(display_name="Meera P. (Demo)", blood_group="O+", area="Whitefield", city="Bengaluru", latitude=12.9698, longitude=77.7499, contact_ref="Email/Relay #BLR-105", consent=True, availability=True, is_verified=False, response_score=0.85, is_sample=True),
            Donor(display_name="Nikhil R. (Demo)", blood_group="O-", area="Indiranagar", city="Bengaluru", latitude=12.9742, longitude=77.6380, contact_ref="SMS/Relay #BLR-106", consent=True, availability=True, is_verified=True, response_score=0.96, is_sample=True),
            Donor(display_name="Ananya D. (Demo)", blood_group="O-", area="HSR Layout", city="Bengaluru", latitude=12.9121, longitude=77.6446, contact_ref="SMS/Relay #BLR-107", consent=True, availability=True, is_verified=True, response_score=0.92, is_sample=True),
            Donor(display_name="Karthik B. (Demo)", blood_group="A+", area="Jayanagar", city="Bengaluru", latitude=12.9295, longitude=77.5840, contact_ref="SMS/Relay #BLR-108", consent=True, availability=True, is_verified=True, response_score=0.90, is_sample=True),
            Donor(display_name="Sneha T. (Demo)", blood_group="A+", area="Malleshwaram", city="Bengaluru", latitude=13.0055, longitude=77.5692, contact_ref="Email/Relay #BLR-109", consent=True, availability=False, is_verified=True, response_score=0.82, is_sample=True),
            Donor(display_name="Vikram G. (Demo)", blood_group="B+", area="BTM Layout", city="Bengaluru", latitude=12.9166, longitude=77.6101, contact_ref="SMS/Relay #BLR-110", consent=True, availability=True, is_verified=True, response_score=0.93, is_sample=True),
            Donor(display_name="Priya N. (Demo)", blood_group="B+", area="Yelahanka", city="Bengaluru", latitude=13.1007, longitude=77.5963, contact_ref="Email/Relay #BLR-111", consent=True, availability=True, is_verified=True, response_score=0.87, is_sample=True),
            Donor(display_name="Siddharth J. (Demo)", blood_group="AB+", area="Richmond Town", city="Bengaluru", latitude=12.9630, longitude=77.6010, contact_ref="SMS/Relay #BLR-112", consent=True, availability=True, is_verified=True, response_score=0.95, is_sample=True),
            # Unconsented donor must NEVER be contacted by donor chain
            Donor(display_name="Private Profile (Demo)", blood_group="O+", area="Indiranagar", city="Bengaluru", latitude=12.9760, longitude=77.6410, contact_ref="Unconsented #BLR-999", consent=False, availability=True, is_verified=False, response_score=0.5, is_sample=True),
            Donor(display_name="Aisha K. (Demo)", blood_group="O+", area="Fort", city="Mumbai", latitude=18.9322, longitude=72.8357, contact_ref="SMS/Relay #MUM-201", consent=True, availability=True, is_verified=True, response_score=0.94, is_sample=True),
            Donor(display_name="Devraj S. (Demo)", blood_group="O+", area="Andheri West", city="Mumbai", latitude=19.1264, longitude=72.8322, contact_ref="SMS/Relay #MUM-202", consent=True, availability=True, is_verified=True, response_score=0.91, is_sample=True),
            Donor(display_name="Rhea L. (Demo)", blood_group="A+", area="Andheri West", city="Mumbai", latitude=19.1190, longitude=72.8460, contact_ref="Email/Relay #MUM-203", consent=True, availability=True, is_verified=True, response_score=0.88, is_sample=True),
            Donor(display_name="Manav C. (Demo)", blood_group="B+", area="Ansari Nagar", city="Delhi", latitude=28.5672, longitude=77.2100, contact_ref="SMS/Relay #DEL-301", consent=True, availability=True, is_verified=True, response_score=0.92, is_sample=True),
            Donor(display_name="Zoya H. (Demo)", blood_group="O-", area="Ansari Nagar", city="Delhi", latitude=28.5700, longitude=77.2050, contact_ref="SMS/Relay #DEL-302", consent=True, availability=True, is_verified=True, response_score=0.97, is_sample=True),
            Donor(display_name="Thamizh A. (Demo)", blood_group="O+", area="T. Nagar", city="Chennai", latitude=13.0418, longitude=80.2341, contact_ref="SMS/Relay #CHN-401", consent=True, availability=True, is_verified=True, response_score=0.96, is_sample=True),
            Donor(display_name="Nandhini R. (Demo)", blood_group="A-", area="Adyar", city="Chennai", latitude=13.0012, longitude=80.2565, contact_ref="SMS/Relay #CHN-402", consent=True, availability=True, is_verified=True, response_score=0.93, is_sample=True),
            Donor(display_name="Surya M. (Demo)", blood_group="B-", area="Park Town", city="Chennai", latitude=13.0816, longitude=80.2755, contact_ref="SMS/Relay #CHN-403", consent=True, availability=True, is_verified=True, response_score=0.90, is_sample=True),
        ]
        db.session.add_all(donors)
        db.session.flush()

    if DonationHistory.query.count() == 0:
        first_donor = Donor.query.filter_by(user_id=demo_donor_user.user_id).first() or Donor.query.first()
        if first_donor:
            now = utcnow_naive()
            db.session.add_all(
                [
                    DonationHistory(
                        donor_id=first_donor.donor_id,
                        hospital_name="Bengaluru Central Civic Blood Centre (Sample)",
                        blood_group=first_donor.blood_group,
                        units=1,
                        donated_at=now - timedelta(days=110),
                        notes="Voluntary whole blood donation (Demo record)",
                        is_sample=True,
                    ),
                    DonationHistory(
                        donor_id=first_donor.donor_id,
                        hospital_name="St. Nova Emergency Medical Centre (Sample)",
                        blood_group=first_donor.blood_group,
                        units=1,
                        donated_at=now - timedelta(days=230),
                        notes="Emergency response match (Demo record)",
                        is_sample=True,
                    ),
                ]
            )

    if EmergencyRequest.query.count() == 0:
        db.session.add(
            EmergencyRequest(
                request_id="REQ-DEMO-3D01",
                requester_user_id=demo_user.user_id,
                blood_group="O+",
                units=2,
                hospital="St. Nova Emergency Medical Centre (Sample)",
                location="Indiranagar, Bengaluru",
                urgency="High",
                contact_method="+91-98000-10001",
                contact_person="Aarav Nair",
                requester_name="Aarav Nair",
                required_datetime="Today, 06:00 PM",
                notes="Sample demonstration emergency request for LifeLink 3D dashboard.",
                latitude=12.9784,
                longitude=77.6408,
                status="Matching",
            )
        )

    if Notification.query.count() == 0:
        db.session.add_all(
            [
                Notification(
                    user_id=demo_user.user_id,
                    role_target="user",
                    title="Welcome to LifeLink 3D (Demo)",
                    message="Your sample request REQ-DEMO-3D01 is currently matching nearby verified donors in Bengaluru.",
                    category="request",
                    related_request_id="REQ-DEMO-3D01",
                ),
                Notification(
                    user_id=demo_donor_user.user_id,
                    role_target="donor",
                    title="Emergency Match Nearby: O+ (2 Units)",
                    message="St. Nova Emergency Medical Centre (Indiranagar) needs O+ blood. Review and accept or decline in your Donor Dashboard.",
                    category="donor",
                    related_request_id="REQ-DEMO-3D01",
                ),
                Notification(
                    user_id=demo_hospital_user.user_id,
                    role_target="hospital",
                    title="Low Reserve Alert: AB- Blood Stock",
                    message="Sample inventory for AB- is down to 1 unit. Update verified stock or coordinate nearby donors.",
                    category="hospital",
                ),
            ]
        )

    if VerificationRecord.query.count() == 0:
        pending_hosp = Hospital.query.filter_by(is_verified=False).first()
        if pending_hosp:
            db.session.add(
                VerificationRecord(
                    target_type="hospital",
                    target_id=pending_hosp.hospital_id,
                    status="Pending",
                    notes="Awaiting admin license verification (Demo).",
                )
            )

    if Complaint.query.count() == 0:
        db.session.add(
            Complaint(
                user_id=demo_user.user_id,
                reporter_name="Aarav Nair (Demo)",
                subject="Outdated stock timestamp query",
                description="Sample demo ticket: verify morning stock refresh timing at regional unit.",
                status="Open",
            )
        )

    if InventoryHistory.query.count() == 0:
        first_bank = BloodBank.query.first()
        if first_bank:
            db.session.add(
                InventoryHistory(
                    bank_id=first_bank.bank_id,
                    blood_group="O+",
                    previous_units=20,
                    new_units=22,
                    updated_by="Metro Trauma & Blood Centre (Demo)",
                    source=SAMPLE_SOURCE_LABEL,
                )
            )

    if ImportLog.query.count() == 0:
        db.session.add(
            ImportLog(
                source_name=SAMPLE_SOURCE_LABEL,
                status="Success",
                records_processed=64,
                message="Initial labelled sample blood-bank & stock dataset loaded.",
            )
        )

    # Backfill display names & approximate coordinates for upgraded existing demo donors
    area_coords = {
        "indiranagar": (12.9784, 77.6408),
        "richmond town": (12.9668, 77.6068),
        "jayanagar": (12.9250, 77.5938),
        "koramangala": (12.9352, 77.6245),
        "whitefield": (12.9698, 77.7499),
        "hsr layout": (12.9121, 77.6446),
        "malleshwaram": (13.0055, 77.5692),
        "btm layout": (12.9166, 77.6101),
        "yelahanka": (13.1007, 77.5963),
        "fort": (18.9322, 72.8357),
        "andheri west": (19.1264, 72.8322),
        "ansari nagar": (28.5672, 77.2100),
        "t. nagar": (13.0418, 80.2341),
        "adyar": (13.0012, 80.2565),
        "park town": (13.0816, 80.2755),
    }
    city_fallback = {
        "bengaluru": (12.9716, 77.5946),
        "mumbai": (19.0760, 72.8777),
        "delhi": (28.6139, 77.2090),
        "chennai": (13.0827, 80.2707),
        "hyderabad": (17.3850, 78.4867),
    }
    demo_names = [
        "Kavya S. (Demo)", "Rohan M. (Demo)", "Divya K. (Demo)", "Arjun V. (Demo)",
        "Meera P. (Demo)", "Nikhil R. (Demo)", "Ananya D. (Demo)", "Karthik B. (Demo)",
        "Sneha T. (Demo)", "Vikram G. (Demo)", "Priya N. (Demo)", "Siddharth J. (Demo)",
        "Private Profile (Demo)", "Aisha K. (Demo)", "Devraj S. (Demo)", "Rhea L. (Demo)",
        "Manav C. (Demo)", "Zoya H. (Demo)", "Thamizh A. (Demo)", "Nandhini R. (Demo)",
    ]
    for idx, donor in enumerate(Donor.query.order_by(Donor.donor_id.asc()).all()):
        if not donor.display_name and donor.is_sample:
            donor.display_name = demo_names[idx % len(demo_names)]
        if (donor.latitude is None or donor.longitude is None) and donor.is_sample:
            coords = area_coords.get((donor.area or "").strip().lower()) or city_fallback.get(
                (donor.city or "").strip().lower()
            )
            if coords:
                donor.latitude, donor.longitude = coords
        if donor.response_score is None:
            donor.response_score = 0.9

    # Ensure demo donor user is linked to the first consented Bengaluru O+ donor
    if demo_donor_user and not Donor.query.filter_by(user_id=demo_donor_user.user_id).first():
        first_consented = Donor.query.filter_by(consent=True, city="Bengaluru", blood_group="O+").first()
        if first_consented:
            first_consented.user_id = demo_donor_user.user_id

    db.session.commit()
