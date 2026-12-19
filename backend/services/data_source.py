import math
from sqlalchemy import func, or_
from flask import current_app
from models import (
    BloodBank,
    BloodStock,
    DonationCamp,
    Donor,
    EmergencyRequest,
    ImportLog,
    SystemSetting,
    TERMINAL_REQUEST_STATUSES,
    VALID_BLOOD_GROUPS,
    db,
    utcnow_naive,
)

SAMPLE_SOURCE_LABEL = "Sample Verified Registry (Demo)"

# Red Blood Cell (RBC) compatibility reference — clinical cross-matching is still mandatory.
BLOOD_COMPATIBILITY = {
    "O-": {"receive_from": ["O-"], "donate_to": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"], "role": "Universal Red Cell Donor"},
    "O+": {"receive_from": ["O+", "O-"], "donate_to": ["O+", "A+", "B+", "AB+"], "role": "Common Positive Donor"},
    "A-": {"receive_from": ["A-", "O-"], "donate_to": ["A-", "A+", "AB-", "AB+"], "role": "Rh-Negative A Donor"},
    "A+": {"receive_from": ["A+", "A-", "O+", "O-"], "donate_to": ["A+", "AB+"], "role": "Common A-Positive"},
    "B-": {"receive_from": ["B-", "O-"], "donate_to": ["B-", "B+", "AB-", "AB+"], "role": "Rh-Negative B Donor"},
    "B+": {"receive_from": ["B+", "B-", "O+", "O-"], "donate_to": ["B+", "AB+"], "role": "Common B-Positive"},
    "AB-": {"receive_from": ["AB-", "A-", "B-", "O-"], "donate_to": ["AB-", "AB+"], "role": "Rh-Negative AB"},
    "AB+": {"receive_from": ["AB+", "AB-", "A+", "A-", "B+", "B-", "O+", "O-"], "donate_to": ["AB+"], "role": "Universal Red Cell Recipient"},
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 1)


def normalize_blood_group(raw: str | None) -> str | None:
    if not raw:
        return None
    cleaned = raw.strip().upper().replace("−", "-").replace(" ", "")
    return cleaned if cleaned in VALID_BLOOD_GROUPS else None


def get_setting(key: str, default: str) -> str:
    row = SystemSetting.query.filter_by(setting_key=key).first()
    return row.setting_value if row else default


def set_setting(key: str, value: str) -> None:
    row = SystemSetting.query.filter_by(setting_key=key).first()
    if row:
        row.setting_value = value
    else:
        db.session.add(SystemSetting(setting_key=key, setting_value=value))
    db.session.commit()


def get_data_source_status() -> dict:
    mode = get_setting("data_source_mode", current_app.config["DATA_SOURCE_MODE"])
    eraktkosh_authorized = current_app.config.get("ERAKTKOSH_AUTHORIZED", False)
    eraktkosh_key_present = bool(current_app.config.get("ERAKTKOSH_API_KEY", "").strip())

    latest_stock = BloodStock.query.order_by(BloodStock.updated_at.desc()).first()
    last_updated = (latest_stock.updated_at.isoformat() + "Z") if latest_stock else None

    if mode == "simulated_outage":
        return {
            "mode": mode,
            "source_name": "Approved External Source (Unavailable)",
            "external_available": False,
            "using_cached_fallback": True,
            "last_cached_at": last_updated,
            "notice": (
                "External approved data feed is currently unavailable. Displaying last permitted "
                "cached snapshot with timestamps. Confirm availability directly with the blood bank."
            ),
        }

    if mode == "eraktkosh_stub":
        if not (eraktkosh_authorized and eraktkosh_key_present):
            return {
                "mode": mode,
                "source_name": "e-RaktKosh (Authorization Pending)",
                "external_available": False,
                "using_cached_fallback": True,
                "last_cached_at": last_updated,
                "notice": (
                    "e-RaktKosh API access requires written permission and approved credentials from "
                    "C-DAC / MoHFW. Scraping is disabled. Showing labelled sample/cached data instead."
                ),
            }
        return {
            "mode": mode,
            "source_name": "e-RaktKosh Approved API",
            "external_available": True,
            "using_cached_fallback": False,
            "last_cached_at": last_updated,
            "notice": "Connected to approved external feed.",
        }

    return {
        "mode": "sample",
        "source_name": SAMPLE_SOURCE_LABEL,
        "external_available": True,
        "using_cached_fallback": False,
        "last_cached_at": last_updated,
        "notice": (
            "Demonstration mode using clearly labelled sample blood-bank & stock data. "
            "Search results are not a reservation or medical guarantee."
        ),
    }


def search_blood_availability(
    blood_group_raw: str,
    location_raw: str,
    include_compatible: bool = False,
    user_lat: float | None = None,
    user_lng: float | None = None,
) -> tuple[dict | None, str | None]:
    blood_group = normalize_blood_group(blood_group_raw)
    if not blood_group:
        return None, "Please select a valid ABO/Rh blood group (A+, A-, B+, B-, O+, O-, AB+, AB-)."

    location = (location_raw or "").strip()
    if len(location) < 2:
        return None, "Please enter a city, area, or PIN code (at least 2 characters)."

    source_status = get_data_source_status()
    pattern = f"%{location}%"

    matching_banks = (
        BloodBank.query.filter(
            or_(
                BloodBank.city.ilike(pattern),
                BloodBank.area.ilike(pattern),
                BloodBank.address.ilike(pattern),
                BloodBank.pin_code.ilike(pattern),
            )
        )
        .order_by(BloodBank.name.asc())
        .all()
    )

    compat_info = BLOOD_COMPATIBILITY[blood_group]
    alt_groups = [g for g in compat_info["receive_from"] if g != blood_group]

    results = []
    for bank in matching_banks:
        all_bank_stocks = {s.blood_group: s for s in bank.stocks}
        stock = all_bank_stocks.get(blood_group)
        units = stock.units if stock else 0
        updated_at = (stock.updated_at.isoformat() + "Z") if stock else None
        source = stock.source if stock else SAMPLE_SOURCE_LABEL
        if source_status["using_cached_fallback"] and stock:
            source = f"{stock.source} (Cached)"

        compatible_alternatives = []
        if include_compatible:
            for alt_bg in alt_groups:
                alt_stock = all_bank_stocks.get(alt_bg)
                if alt_stock and alt_stock.units > 0:
                    compatible_alternatives.append(
                        {
                            "blood_group": alt_bg,
                            "units": alt_stock.units,
                            "updated_at": alt_stock.updated_at.isoformat() + "Z",
                        }
                    )

        dist_km = (
            haversine_km(user_lat, user_lng, bank.latitude, bank.longitude)
            if user_lat is not None and user_lng is not None
            else None
        )

        results.append(
            {
                **bank.to_dict(),
                "blood_group": blood_group,
                "units": units,
                "available": units > 0,
                "updated_at": updated_at,
                "source": source,
                "stock_is_sample": stock.is_sample if stock else True,
                "distance_km": dist_km,
                "compatible_alternatives": compatible_alternatives,
                "all_stocks": [
                    {
                        "blood_group": bg,
                        "units": all_bank_stocks[bg].units if bg in all_bank_stocks else 0,
                        "updated_at": (all_bank_stocks[bg].updated_at.isoformat() + "Z") if bg in all_bank_stocks else None,
                    }
                    for bg in VALID_BLOOD_GROUPS
                ],
            }
        )

    if user_lat is not None and user_lng is not None:
        results.sort(key=lambda item: (0 if item["available"] else 1, item["distance_km"] or 9999, -item["units"]))
    else:
        results.sort(key=lambda item: (-item["units"], item["name"]))

    return {
        "query": {
            "blood_group": blood_group,
            "location": location,
            "include_compatible": include_compatible,
        },
        "compatibility": {
            "blood_group": blood_group,
            **compat_info,
            "clinical_note": "RBC compatibility reference only. Hospital cross-matching is mandatory before transfusion.",
        },
        "count": len(results),
        "available_banks_count": sum(1 for r in results if r["available"]),
        "source_status": source_status,
        "results": results,
        "disclaimers": [
            "A map pin indicates location; it does not prove that stock is currently available.",
            "Blood-stock information can change quickly; contact the blood bank directly to confirm availability.",
        ],
    }, None


def get_network_insights() -> dict:
    total_units = db.session.query(func.coalesce(func.sum(BloodStock.units), 0)).scalar() or 0
    by_group_rows = (
        db.session.query(BloodStock.blood_group, func.coalesce(func.sum(BloodStock.units), 0))
        .group_by(BloodStock.blood_group)
        .all()
    )
    by_group_map = {bg: int(units) for bg, units in by_group_rows}
    by_group = [{"blood_group": bg, "units": by_group_map.get(bg, 0)} for bg in VALID_BLOOD_GROUPS]

    city_rows = (
        db.session.query(BloodBank.city, func.count(BloodBank.bank_id))
        .group_by(BloodBank.city)
        .order_by(BloodBank.city.asc())
        .all()
    )
    cities = [{"city": city, "banks": int(cnt)} for city, cnt in city_rows]

    return {
        "total_banks": BloodBank.query.count(),
        "total_units_indexed": int(total_units),
        "active_requests": EmergencyRequest.query.filter(
            EmergencyRequest.status.notin_(TERMINAL_REQUEST_STATUSES)
        ).count(),
        "consented_donors": Donor.query.filter_by(consent=True, availability=True).count(),
        "upcoming_camps": DonationCamp.query.count(),
        "by_blood_group": by_group,
        "cities": cities,
        "source_status": get_data_source_status(),
    }


def run_approved_source_sync() -> dict:
    """Simulates or executes a sync from the configured approved data source and records an ImportLog."""
    status = get_data_source_status()
    mode = status["mode"]

    if mode == "simulated_outage":
        log = ImportLog(
            source_name="Approved External Source",
            status="Unavailable",
            records_processed=0,
            message="External data provider timed out / unreachable. Retained last permitted cached snapshot.",
        )
        db.session.add(log)
        db.session.commit()
        return {"ok": False, "log": log.to_dict(), "source_status": status}

    if mode == "eraktkosh_stub" and not status["external_available"]:
        log = ImportLog(
            source_name="e-RaktKosh Portal",
            status="Unauthorized",
            records_processed=0,
            message=(
                "Blocked sync: written authorization and official API credentials from C-DAC / MoHFW "
                "are not configured. Scraping is strictly prohibited."
            ),
        )
        db.session.add(log)
        db.session.commit()
        return {"ok": False, "log": log.to_dict(), "source_status": status}

    # In sample mode (or authorized mode), refresh sample stock timestamps cleanly
    stocks = BloodStock.query.all()
    now = utcnow_naive()
    for stock in stocks:
        stock.updated_at = now
    log = ImportLog(
        source_name=status["source_name"],
        status="Success",
        records_processed=len(stocks),
        message=f"Refreshed timestamps for {len(stocks)} stock records from {status['source_name']}.",
    )
    db.session.add(log)
    db.session.commit()
    return {"ok": True, "log": log.to_dict(), "source_status": get_data_source_status()}
