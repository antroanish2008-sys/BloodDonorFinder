import re
from datetime import timedelta
from sqlalchemy import or_
from models import (
    BloodBank,
    BloodStock,
    Donor,
    EmergencyRequest,
    Notification,
    VALID_BLOOD_GROUPS,
    db,
    utcnow_naive,
)
from services.data_source import BLOOD_COMPATIBILITY, haversine_km, normalize_blood_group

CITY_COORDS = {
    "bengaluru": (12.9716, 77.5946),
    "bangalore": (12.9716, 77.5946),
    "chennai": (13.0827, 80.2707),
    "mumbai": (19.0760, 72.8777),
    "delhi": (28.6139, 77.2090),
    "hyderabad": (17.3850, 78.4867),
}


def resolve_city_coords(location: str | None) -> tuple[float | None, float | None]:
    if not location:
        return None, None
    loc = location.strip().lower()
    for city, coords in CITY_COORDS.items():
        if city in loc:
            return coords
    return None, None


def create_notification(
    title: str,
    message: str,
    category: str = "system",
    user_id: int | None = None,
    role_target: str | None = None,
    related_request_id: str | None = None,
    commit: bool = True,
) -> Notification:
    note = Notification(
        user_id=user_id,
        role_target=role_target,
        title=title[:160],
        message=message[:500],
        category=category[:40],
        related_request_id=related_request_id,
    )
    db.session.add(note)
    if commit:
        db.session.commit()
    return note


def detect_suspicious_request(
    blood_group: str,
    hospital: str,
    contact_method: str,
    units: int,
) -> tuple[bool, str | None]:
    """Detects rapid duplicate submissions or unusually large emergency unit requests."""
    if units >= 12:
        return True, f"High unit quantity requested ({units} units) — requires admin verification."

    cutoff = utcnow_naive() - timedelta(hours=2)
    recent_dupe = EmergencyRequest.query.filter(
        EmergencyRequest.created_at >= cutoff,
        EmergencyRequest.blood_group == blood_group,
        EmergencyRequest.hospital.ilike(hospital.strip()),
        EmergencyRequest.contact_method == contact_method.strip(),
    ).first()
    if recent_dupe:
        return (
            True,
            f"Possible duplicate of {recent_dupe.request_id} (same hospital, blood group, and contact within 2h).",
        )
    return False, None


def smart_match_donors(
    blood_group_raw: str | None,
    city: str | None = None,
    area: str | None = None,
    radius_km: float = 25.0,
    user_lat: float | None = None,
    user_lng: float | None = None,
    include_compatible: bool = True,
    available_only: bool = True,
) -> tuple[dict | None, str | None]:
    """
    AI-assisted rule-based smart matching engine.
    Considers blood group compatibility, distance, availability, verification, and response history.
    Never exposes private donor contact info.
    """
    blood_group = normalize_blood_group(blood_group_raw) if blood_group_raw else None
    if blood_group_raw and not blood_group:
        return None, "Please select a valid ABO/Rh blood group."

    compat_groups = (
        BLOOD_COMPATIBILITY[blood_group]["receive_from"]
        if blood_group and include_compatible
        else ([blood_group] if blood_group else list(VALID_BLOOD_GROUPS))
    )

    query = Donor.query.filter(Donor.consent.is_(True))
    if available_only:
        query = query.filter(Donor.availability.is_(True))
    if blood_group:
        query = query.filter(Donor.blood_group.in_(compat_groups))

    city_clean = (city or "").strip()
    area_clean = (area or "").strip()
    if city_clean:
        query = query.filter(
            or_(
                Donor.city.ilike(f"%{city_clean}%"),
                Donor.area.ilike(f"%{city_clean}%"),
            )
        )
    if area_clean:
        query = query.filter(Donor.area.ilike(f"%{area_clean}%"))

    candidates = query.all()

    ref_lat, ref_lng = user_lat, user_lng
    if ref_lat is None or ref_lng is None:
        ref_lat, ref_lng = resolve_city_coords(city_clean or area_clean)

    ranked = []
    for donor in candidates:
        dist_km = None
        if ref_lat is not None and ref_lng is not None and donor.latitude is not None and donor.longitude is not None:
            dist_km = haversine_km(ref_lat, ref_lng, donor.latitude, donor.longitude)
            if radius_km and dist_km > radius_km:
                continue

        score = 45
        reasons = []
        if blood_group and donor.blood_group == blood_group:
            score += 25
            compat_type = "Exact Match"
            reasons.append(f"Exact {blood_group} match")
        elif blood_group:
            score += 15
            compat_type = "Compatible RBC"
            reasons.append(f"Compatible ({donor.blood_group} -> {blood_group})")
        else:
            compat_type = "Verified Pool"

        if donor.availability:
            score += 10
            reasons.append("Currently available")
        if donor.is_verified:
            score += 8
            reasons.append("Admin verified")
        if donor.eligibility_ok:
            score += 5
        score += round((donor.response_score or 0.8) * 7)

        if dist_km is not None:
            if dist_km <= 5:
                score += 8
                reasons.append(f"Nearby ({dist_km} km)")
            elif dist_km <= 15:
                score += 4
                reasons.append(f"Within {dist_km} km")

        ranked.append(
            donor.to_public_card(
                distance_km=dist_km,
                match_score=min(99, score),
                match_reason=" • ".join(reasons),
                compatibility_type=compat_type,
            )
        )

    ranked.sort(
        key=lambda d: (
            -(d["match_score"] or 0),
            d["distance_km"] if d["distance_km"] is not None else 9999.0,
        )
    )

    return {
        "query": {
            "blood_group": blood_group,
            "city": city_clean,
            "area": area_clean,
            "radius_km": radius_km,
            "include_compatible": include_compatible,
            "available_only": available_only,
        },
        "count": len(ranked),
        "donors": ranked,
        "disclaimer": (
            "Demo & AI-assisted rule-based ranking only. Final transfusion compatibility and donation "
            "eligibility must always be confirmed by qualified medical professionals."
        ),
    }, None


def _extract_blood_group_from_text(text: str) -> str | None:
    upper = text.upper()
    m = re.search(r"\b(AB|A|B|O)\s*([+-]|POSITIVE|NEGATIVE|பாசிட்டிவ்|நெகட்டிவ்)\b", upper)
    if m:
        grp = m.group(1)
        sign_raw = m.group(2)
        sign = "-" if ("-" in sign_raw or "NEG" in sign_raw or "நெக" in sign_raw) else "+"
        return f"{grp}{sign}"
    return None


def _extract_city_from_text(text: str) -> str | None:
    lower = text.lower()
    city_map = {
        "bengaluru": "Bengaluru",
        "bangalore": "Bengaluru",
        "பெங்களூர்": "Bengaluru",
        "chennai": "Chennai",
        "சென்னை": "Chennai",
        "mumbai": "Mumbai",
        "மும்பை": "Mumbai",
        "delhi": "Delhi",
        "டெல்லி": "Delhi",
        "hyderabad": "Hyderabad",
        "ஹைதராபாத்": "Hyderabad",
    }
    for key, val in city_map.items():
        if key in lower:
            return val
    return None


def process_assistant_query(message: str, language: str = "en") -> dict:
    """
    Bilingual (English + Tamil) conversational and voice navigation assistant.
    Returns text reply, speech text, suggested UI route, and optional live match preview.
    """
    raw = (message or "").strip()
    lower = raw.lower()
    is_tamil = language == "ta" or bool(re.search(r"[\u0B80-\u0BFF]", raw))
    detected_bg = _extract_blood_group_from_text(raw)
    detected_city = _extract_city_from_text(raw)

    # 1. Navigation intents
    if any(w in lower for w in ("virtual city", "3d city", "city", "நகரம்", "3டி")):
        reply = (
            "3D மருத்துவ நகரத்திற்கு அழைத்துச் செல்கிறேன். அங்கு Donor Centre, Emergency Hospital, Blood Bank, AI Centre மற்றும் Awareness Centre கட்டிடங்களை கிளிக் செய்யலாம்."
            if is_tamil
            else "Opening the 3D Virtual Medical City. Click any illuminated building—Donor Centre, Emergency Hospital, Blood Bank, AI Centre, or Awareness Centre—to launch that service."
        )
        return {"reply": reply, "speech": reply, "language": "ta" if is_tamil else "en", "action": {"type": "navigate", "to": "/city"}}

    if any(w in lower for w in ("emergency", "urgent", "request", "அவசரம்", "உதவி", "கோரிக்கை")):
        reply = (
            "அவசர இரத்தக் கோரிக்கை பக்கத்திற்குச் செல்கிறேன். இரத்த வகை, யூனிட் மற்றும் மருத்துவமனை விவரங்களை உடனே சமர்ப்பிக்கலாம்."
            if is_tamil
            else "Taking you to the Emergency Blood Request portal. Fill in the required blood group, units, and hospital location to alert matching consented donors immediately."
        )
        return {"reply": reply, "speech": reply, "language": "ta" if is_tamil else "en", "action": {"type": "navigate", "to": "/emergency"}}

    if any(w in lower for w in ("awareness", "eligib", "myth", "donate process", "விழிப்புணர்வு", "தகுதி")):
        reply = (
            "இரத்த தான விழிப்புணர்வு மையத்தைத் திறக்கிறேன். 8 இரத்த வகைகள், தகுதி விதிகள் மற்றும் 3D இரத்த அணு காட்சியைப் பார்க்கலாம்."
            if is_tamil
            else "Opening the Blood Awareness Centre with interactive 3D red blood cells, all 8 ABO/Rh blood groups, donor eligibility rules, and myth-busters."
        )
        return {"reply": reply, "speech": reply, "language": "ta" if is_tamil else "en", "action": {"type": "navigate", "to": "/awareness"}}

    if any(w in lower for w in ("blood bank", "stock", "inventory", "வங்கி", "இருப்பு")):
        city_q = detected_city or "Bengaluru"
        banks_count = BloodBank.query.filter(BloodBank.city.ilike(f"%{city_q}%")).count()
        reply = (
            f"{city_q} பகுதியில் {banks_count} மாதிரி இரத்த வங்கிகள் உள்ளன. இரத்த வங்கி இருப்புப் பக்கத்திற்குச் செல்கிறேன்."
            if is_tamil
            else f"Found {banks_count} sample blood banks in {city_q}. Opening the Smart Blood Finder & Bank Inventory view."
        )
        return {"reply": reply, "speech": reply, "language": "ta" if is_tamil else "en", "action": {"type": "navigate", "to": f"/search?location={city_q}"}}

    # 2. Blood group compatibility or donor search
    if detected_bg or any(w in lower for w in ("donor", "find", "search", "compatible", "இரத்த", "தானம்", "நன்கொடையாளர்")):
        bg = detected_bg or "O+"
        city = detected_city or "Bengaluru"
        compat = BLOOD_COMPATIBILITY[bg]
        match_data, _ = smart_match_donors(bg, city=city, radius_km=50, include_compatible=True)
        count = match_data["count"] if match_data else 0
        recv_str = ", ".join(compat["receive_from"])
        donate_str = ", ".join(compat["donate_to"])
        if is_tamil:
            reply = (
                f"{bg} இரத்த வகை ({compat['role']}): {recv_str} ஆகியவற்றிலிருந்து இரத்தம் பெறலாம்; {donate_str} ஆகியோருக்கு வழங்கலாம். "
                f"{city} பகுதியில் {count} இணக்கமான மாதிரி நன்கொடையாளர்கள் உள்ளனர்."
            )
        else:
            reply = (
                f"{bg} ({compat['role']}): Can receive from {recv_str} and donate to {donate_str}. "
                f"AI Smart Matching found {count} available consented sample donors near {city}. Opening Donor Finder."
            )
        return {
            "reply": reply,
            "speech": reply,
            "language": "ta" if is_tamil else "en",
            "action": {"type": "navigate", "to": f"/search?blood_group={bg.replace('+', '%2B')}&location={city}"},
            "preview_count": count,
        }

    # 3. Default helpful response
    if is_tamil:
        reply = (
            "வணக்கம்! நான் LifeLink 3D AI உதவியாளர். 'சென்னையில் O+ நன்கொடையாளர் தேடு', 'அவசர கோரிக்கை', "
            "'3D நகரம்', அல்லது 'விழிப்புணர்வு' எனக் கேளுங்கள்."
        )
    else:
        reply = (
            "Hello! I am the LifeLink 3D AI Assistant. Try asking: 'Find O+ donors in Bengaluru', "
            "'Open Emergency Request', 'Explain AB- compatibility', or 'Explore 3D Virtual City'."
        )
    return {"reply": reply, "speech": reply, "language": "ta" if is_tamil else "en", "action": None}
