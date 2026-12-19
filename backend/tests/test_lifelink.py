import json
from datetime import timedelta
import pytest
from app import create_app
from models import BackupQueue, BloodStock, Donor, EmergencyRequest, db, utcnow_naive


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_lifelink.db"
    app = create_app(
        {
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": f"sqlite:///{db_file.as_posix()}",
            "SECRET_KEY": "test-secret-key",
            "DONOR_CHAIN_GROUP_SIZE": 2,
            "DONOR_CHAIN_TIMEOUT_SECONDS": 10,
        }
    )
    with app.test_client() as test_client:
        yield test_client, app


def admin_login(client):
    resp = client.post(
        "/api/admin/login",
        json={"username": "admin", "password": "LifeLink@Admin2026"},
    )
    assert resp.status_code == 200
    token = resp.get_json()["token"]
    return {"Authorization": f"Bearer {token}"}


def test_search_valid_blood_group_and_city(client):
    test_client, _ = client
    resp = test_client.get("/api/search?blood_group=O%2B&location=Bengaluru")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["query"]["blood_group"] == "O+"
    assert data["count"] >= 3
    assert data["available_banks_count"] >= 1
    first = data["results"][0]
    assert "updated_at" in first and first["updated_at"] is not None
    assert "Sample" in first["source"]
    assert first["latitude"] and first["longitude"]


def test_search_unicode_minus_blood_group(client):
    test_client, _ = client
    resp = test_client.get("/api/search?blood_group=A%E2%88%92&location=Mumbai")
    assert resp.status_code == 200
    assert resp.get_json()["query"]["blood_group"] == "A-"


def test_search_no_matching_result(client):
    test_client, _ = client
    resp = test_client.get("/api/search?blood_group=O%2B&location=Atlantis")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["count"] == 0
    assert data["results"] == []


def test_search_invalid_blood_group(client):
    test_client, _ = client
    resp = test_client.get("/api/search?blood_group=XYZ&location=Bengaluru")
    assert resp.status_code == 400
    assert "valid" in resp.get_json()["error"].lower()


def test_submit_emergency_request_missing_fields(client):
    test_client, _ = client
    resp = test_client.post(
        "/api/requests",
        json={"blood_group": "INVALID", "units": 0, "hospital": "", "location": ""},
    )
    assert resp.status_code == 400
    data = resp.get_json()
    assert "fields" in data
    assert "blood_group" in data["fields"]
    assert "units" in data["fields"]
    assert "hospital" in data["fields"]
    assert "location" in data["fields"]
    assert "contact_method" in data["fields"]


def test_submit_valid_emergency_request_and_privacy(client):
    test_client, app = client
    resp = test_client.post(
        "/api/requests",
        json={
            "blood_group": "O+",
            "units": 2,
            "hospital": "St. Martha Hospital",
            "location": "Bengaluru",
            "urgency": "Critical",
            "contact_method": "+91-9900011122",
        },
    )
    assert resp.status_code == 201
    data = resp.get_json()
    req_id = data["request"]["request_id"]
    assert req_id.startswith("REQ-")
    assert data["request"]["status"] == "Submitted"
    # Public response must never expose private donor contact_ref or requester contact_method
    serialized = json.dumps(data)
    assert "SMS/Relay" not in serialized
    assert "+91-9900011122" not in serialized

    # Unconsented donor (consent=False) must never be queued
    with app.app_context():
        unconsented = Donor.query.filter_by(consent=False).first()
        queued = BackupQueue.query.filter_by(request_id=req_id, donor_id=unconsented.donor_id).first()
        assert queued is None


def test_external_source_unavailable_fallback_with_timestamp(client):
    test_client, _ = client
    headers = admin_login(test_client)

    patch_resp = test_client.patch(
        "/api/admin/settings",
        headers=headers,
        json={"data_source_mode": "simulated_outage"},
    )
    assert patch_resp.status_code == 200

    sync_resp = test_client.post("/api/admin/import-sync", headers=headers)
    assert sync_resp.status_code == 200
    assert sync_resp.get_json()["log"]["status"] == "Unavailable"

    search_resp = test_client.get("/api/search?blood_group=O%2B&location=Bengaluru")
    assert search_resp.status_code == 200
    data = search_resp.get_json()
    assert data["source_status"]["using_cached_fallback"] is True
    assert data["source_status"]["external_available"] is False
    assert data["source_status"]["last_cached_at"] is not None
    assert "Cached" in data["results"][0]["source"]


def test_donor_chain_staged_escalation_and_disable_rule(client):
    test_client, app = client
    headers = admin_login(test_client)

    # Create request for O+ in Bengaluru (5 consented donors -> stages 1(2), 2(2), 3(1))
    create_resp = test_client.post(
        "/api/requests",
        json={
            "blood_group": "O+",
            "units": 2,
            "hospital": "Civic Trauma Centre",
            "location": "Bengaluru",
            "urgency": "Critical",
            "contact_method": "family@example.com",
        },
    )
    assert create_resp.status_code == 201
    req_id = create_resp.get_json()["request"]["request_id"]
    summary = create_resp.get_json()["donor_chain"]
    assert summary["stages"][0]["notified"] == 2
    assert summary["stages"][1]["pending"] == 2

    # Before timeout elapses, tracking should NOT escalate to stage 2
    track_resp = test_client.get(f"/api/requests/{req_id}")
    assert track_resp.status_code == 200
    assert track_resp.get_json()["donor_chain"]["stages"][1]["pending"] == 2

    # Simulate timeout elapsed on stage 1
    with app.app_context():
        stage1_entries = BackupQueue.query.filter_by(request_id=req_id, stage=1).all()
        for entry in stage1_entries:
            entry.notified_at = utcnow_naive() - timedelta(seconds=60)
        db.session.commit()

    # Now tracking triggers stage 2 notification automatically
    track_after = test_client.get(f"/api/requests/{req_id}")
    assert track_after.status_code == 200
    stages = track_after.get_json()["donor_chain"]["stages"]
    assert stages[0]["timed_out"] == 2
    assert stages[1]["notified"] == 2

    # Disable donor network -> further escalation must NOT happen
    test_client.patch(
        "/api/admin/settings",
        headers=headers,
        json={"authorized_donor_network_enabled": False},
    )
    adv_disabled = test_client.post(
        f"/api/admin/requests/{req_id}/advance-chain",
        headers=headers,
        json={"force_timeout": True},
    )
    assert adv_disabled.status_code == 200
    assert adv_disabled.get_json()["outcome"]["advanced"] is False
    assert adv_disabled.get_json()["summary"]["stages"][2]["pending"] == 1


def test_closed_request_stops_notifications(client):
    test_client, _ = client
    headers = admin_login(test_client)

    create_resp = test_client.post(
        "/api/requests",
        json={
            "blood_group": "O+",
            "units": 1,
            "hospital": "Apollo Clinic",
            "location": "Bengaluru",
            "urgency": "High",
            "contact_method": "9876543210",
        },
    )
    req_id = create_resp.get_json()["request"]["request_id"]

    # Close the request via admin
    close_resp = test_client.patch(
        f"/api/admin/requests/{req_id}",
        headers=headers,
        json={"status": "Closed"},
    )
    assert close_resp.status_code == 200
    assert close_resp.get_json()["stopped_notifications"] >= 1

    # Advancing chain after closure must refuse and keep notifications stopped
    adv_resp = test_client.post(
        f"/api/admin/requests/{req_id}/advance-chain",
        headers=headers,
        json={"force_timeout": True},
    )
    assert adv_resp.status_code == 200
    assert adv_resp.get_json()["outcome"]["advanced"] is False
    stages = adv_resp.get_json()["summary"]["stages"]
    assert all(s["notified"] == 0 and s["pending"] == 0 for s in stages)


def test_admin_auth_required_and_stock_update(client):
    test_client, _ = client
    unauth = test_client.get("/api/admin/dashboard")
    assert unauth.status_code == 401

    headers = admin_login(test_client)
    update = test_client.put(
        "/api/admin/stock",
        headers=headers,
        json={"bank_id": 1, "blood_group": "O-", "units": 12},
    )
    assert update.status_code == 200
    assert update.get_json()["stock"]["units"] == 12


def test_compatibility_compatible_search_and_distance(client):
    test_client, _ = client
    comp = test_client.get("/api/compatibility?blood_group=O-")
    assert comp.status_code == 200
    assert comp.get_json()["receive_from"] == ["O-"]

    search = test_client.get(
        "/api/search?blood_group=AB%2B&location=Bengaluru&include_compatible=true&lat=12.9716&lng=77.5946"
    )
    assert search.status_code == 200
    data = search.get_json()
    assert data["results"][0]["distance_km"] is not None
    assert len(data["results"][0]["all_stocks"]) == 8
    assert len(data["results"][0]["compatible_alternatives"]) >= 1


def test_network_insights_and_donor_opt_in_requires_consent(client):
    test_client, _ = client
    insights = test_client.get("/api/insights")
    assert insights.status_code == 200
    ins_data = insights.get_json()
    assert ins_data["total_banks"] >= 8
    assert ins_data["total_units_indexed"] > 0

    # Without explicit consent, registration must fail
    no_consent = test_client.post(
        "/api/donors/register",
        json={
            "blood_group": "A-",
            "city": "Bengaluru",
            "area": "Indiranagar",
            "contact_ref": "+91-9880011223",
            "consent": False,
        },
    )
    assert no_consent.status_code == 400
    assert "consent" in no_consent.get_json()["fields"]

    # With explicit consent, registration succeeds and masks private contact
    ok = test_client.post(
        "/api/donors/register",
        json={
            "blood_group": "A-",
            "city": "Bengaluru",
            "area": "Indiranagar",
            "contact_ref": "+91-9880011223",
            "consent": True,
        },
    )
    assert ok.status_code == 201
    ok_data = ok.get_json()
    assert ok_data["donor_code"].startswith("DNR-")
    assert "+91-9880011223" not in json.dumps(ok_data)

