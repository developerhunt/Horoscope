"""Shared constants, location allowlist, and metadata for Tamil Calendar backend."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

MIN_ISO = "2000-01-01"
MAX_ISO = "2049-12-31"
MIN_YEAR = 1999
MAX_YEAR = 2049

VAKYA_PAMBU_SOURCE_URL = "https://www.epanchang.com/pambu-panchangam-monthly-calendar"

DRIK_METHOD_INFO: Dict[str, Any] = {
    "id": "drik-de421-lahiri-v1",
    "nameTamil": "திருக்கணிதம் (லாஹிரி)",
    "engine": "python-skyfield-de421",
    "ayanamsa": "Chitrapaksha Lahiri (DE421)",
    "supportedRange": f"{MIN_ISO} – {MAX_ISO}",
}

VAKYA_METHOD_INFO: Dict[str, Any] = {
    "id": "vakyakarana-1962-manyadi-v1",
    "nameTamil": "வாக்கியகரணம் (1962) + மான்யாதி",
    "engine": "python-vakyakarana-1962",
    "anchorLabelTamil": "உஜ்ஜைனி சராசரி உதயம் (06:26:52 IST)",
    "anchorUtcTime": "00:56:52 UTC",
    "horizonLabelTamil": "உண்மைத் தொடுவானம் · சூரிய மையம் (ஒளிவிலக்கு இல்லை)",
    "moonriseLabelTamil": "வானியல் துணை (சந்திரோதயம்)",
    "pambuConventionLabelTamil": "பாம்பு அச்சு நேர மரபு (காலை 6 + நாழிகை)",
    "pambuSourceUrl": VAKYA_PAMBU_SOURCE_URL,
    "pambuDisclaimer": (
        "Not an official Pambu edition or endorsement; no claim of exact Nithra parity. "
        "Pambu printed clock (06:00 + source nazhigai:vinadi) is a secondary display only."
    ),
    "supportedRange": f"{MIN_ISO} – {MAX_ISO}",
}

# Exact 6 supported locations matching src/calendar/panchangam.ts
PLACES: Tuple[Dict[str, Any], ...] = (
    {"index": 0, "name": "கோயம்புத்தூர்", "english": "Coimbatore", "lat": 11.0168, "lon": 76.9558, "zone": "Asia/Kolkata"},
    {"index": 1, "name": "சென்னை", "english": "Chennai", "lat": 13.0827, "lon": 80.2707, "zone": "Asia/Kolkata"},
    {"index": 2, "name": "மதுரை", "english": "Madurai", "lat": 9.9252, "lon": 78.1198, "zone": "Asia/Kolkata"},
    {"index": 3, "name": "சிங்கப்பூர்", "english": "Singapore", "lat": 1.3521, "lon": 103.8198, "zone": "Asia/Singapore"},
    {"index": 4, "name": "லண்டன்", "english": "London", "lat": 51.5074, "lon": -0.1278, "zone": "Europe/London"},
    {"index": 5, "name": "நியூ யார்க்", "english": "New York", "lat": 40.7128, "lon": -74.006, "zone": "America/New_York"},
)

MONTHS: Tuple[str, ...] = (
    "சித்திரை", "வைகாசி", "ஆனி", "ஆடி", "ஆவணி", "புரட்டாசி",
    "ஐப்பசி", "கார்த்திகை", "மார்கழி", "தை", "மாசி", "பங்குனி",
)

CYCLE_YEARS: Tuple[str, ...] = (
    "பிரபவ", "விபவ", "சுக்கில", "பிரமோதூத", "பிரசோற்பத்தி", "ஆங்கீரச",
    "ஸ்ரீமுக", "பவ", "யுவ", "தாது", "ஈஸ்வர", "வெகுதானிய",
    "பிரமாதி", "விக்கிரம", "விஷு", "சித்திரபானு", "சுபானு", "தாரண",
    "பார்த்திப", "விய", "சர்வசித்து", "சர்வதாரி", "விரோதி", "விக்ருதி",
    "கர", "நந்தன", "விஜய", "ஜய", "மன்மத", "துன்முகி",
    "ஹேவிளம்பி", "விளம்பி", "விகாரி", "சார்வரி", "பிலவ", "சுபகிருது",
    "சோபகிருது", "குரோதி", "விசுவாவசு", "பராபவ", "பிலவங்க", "கீலக",
    "சௌமிய", "சாதாரண", "விரோதிகிருது", "பரிதாபி", "பிரமாதீச", "ஆனந்த",
    "ராட்சச", "நள", "பிங்கள", "காளயுக்தி", "சித்தார்த்தி", "ரௌத்திரி",
    "துன்மதி", "துந்துபி", "ருத்ரோத்காரி", "ரக்தாட்சி", "குரோதன", "அட்சய",
)

RASI_NAMES_TAMIL: Tuple[str, ...] = (
    "மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்",
    "சிம்மம்", "கன்னி", "துலாம்", "விருச்சிகம்",
    "தனுசு", "மகரம்", "கும்பம்", "மீனம்",
)

THITHI_NAMES: Tuple[str, ...] = (
    "பிரதமை", "துவிதியை", "திருதியை", "சதுர்த்தி", "பஞ்சமி",
    "சஷ்டி", "சப்தமி", "அஷ்டமி", "நவமி", "தசமி",
    "ஏகாதசி", "துவாதசி", "திரயோதசி", "சதுர்த்தசி", "பௌர்ணமி / அமாவாசை",
)

NAKSHATRAS: Tuple[str, ...] = (
    "அஸ்வினி", "பரணி", "கார்த்திகை", "ரோகிணி", "மிருகசீரிஷம்", "திருவாதிரை",
    "புனர்பூசம்", "பூசம்", "ஆயில்யம்", "மகம்", "பூரம்", "உத்திரம்",
    "அஸ்தம்", "சித்திரை", "சுவாதி", "விசாகம்", "அனுஷம்", "கேட்டை",
    "மூலம்", "பூராடம்", "உத்திராடம்", "திருவோணம்", "அவிட்டம்", "சதயம்",
    "பூரட்டாதி", "உத்திரட்டாதி", "ரேவதி",
)

NITHYA_YOGAS: Tuple[str, ...] = (
    "விஷ்கம்பம்", "ப்ரீதி", "ஆயுஷ்மான்", "சௌபாக்யம்", "சோபனம்",
    "அதிகண்டம்", "சுகர்மம்", "திருதி", "சூலம்", "கண்டம்",
    "விருத்தி", "துருவம்", "வியாகாதம்", "ஹர்ஷணம்", "வஜ்ரம்",
    "சித்தி", "வியதீபாதம்", "வரீயான்", "பரிகம்", "சிவம்",
    "சித்தம்", "சாத்தியம்", "சுபம்", "சுப்ரம்", "பிராம்யம்",
    "ஐந்திரம்", "வைதிருதி",
)

KARANAS: Tuple[str, ...] = (
    "பவம்", "பாலவம்", "கௌலவம்", "தைதுலை", "கரசை",
    "வனசை", "பத்திரை", "சகுனி", "சதுஷ்பாதம்", "நாகவம்", "கிம்ஸ்துக்கினம்",
)

LIMB_NAMES: Tuple[str, ...] = ("திதி", "நட்சத்திரம்", "பாதம்", "யோகம்", "கரணம்")

PRADOSHA_WEEKDAY_NAMES: Tuple[str, ...] = (
    "ரவிப் பிரதோஷம்",
    "சோம பிரதோஷம்",
    "பௌம பிரதோஷம்",
    "புத பிரதோஷம்",
    "குரு பிரதோஷம்",
    "சுக்கிர பிரதோஷம்",
    "சனிப் பிரதோஷம்",
)

# Indexed by Sunday=0 .. Saturday=6
SOOLAM_TABLE: Tuple[Dict[str, str], ...] = (
    {"direction": "மேற்கு", "directionEnglish": "West", "remedy": "வெல்லம்", "remedyEnglish": "Jaggery"},
    {"direction": "கிழக்கு", "directionEnglish": "East", "remedy": "தயிர்", "remedyEnglish": "Curd"},
    {"direction": "வடக்கு", "directionEnglish": "North", "remedy": "பால்", "remedyEnglish": "Milk"},
    {"direction": "வடக்கு", "directionEnglish": "North", "remedy": "பால்", "remedyEnglish": "Milk"},
    {"direction": "தெற்கு", "directionEnglish": "South", "remedy": "நல்லெண்ணெய் / கடுகு", "remedyEnglish": "Sesame oil / Mustard"},
    {"direction": "மேற்கு", "directionEnglish": "West", "remedy": "வெல்லம்", "remedyEnglish": "Jaggery"},
    {"direction": "கிழக்கு", "directionEnglish": "East", "remedy": "தயிர் / எள்", "remedyEnglish": "Curd / Sesame"},
)

MEL_NOKKU_STARS = frozenset({3, 5, 7, 11, 20, 21, 22, 23, 25})
KEEL_NOKKU_STARS = frozenset({1, 2, 8, 9, 10, 15, 18, 19, 24})

GOWRI_META: Dict[str, Dict[str, Any]] = {
    "amirdham": {"key": "amirdham", "labelTamil": "அமிர்தம்", "auspicious": True, "noteTamil": "மிகவும் சிறப்பு"},
    "dhanam": {"key": "dhanam", "labelTamil": "தனம்", "auspicious": True, "noteTamil": "செல்வ வளம்"},
    "labam": {"key": "labam", "labelTamil": "லாபம்", "auspicious": True, "noteTamil": "ஆதாயம்"},
    "sugam": {"key": "sugam", "labelTamil": "சுகம்", "auspicious": True, "noteTamil": "நலம் / அமைதி"},
    "uthi": {"key": "uthi", "labelTamil": "உதி", "auspicious": True, "noteTamil": "நல்ல தொடக்கம்"},
    "rogam": {"key": "rogam", "labelTamil": "ரோகம்", "auspicious": False, "noteTamil": "தவிர்க்கவும்"},
    "soram": {"key": "soram", "labelTamil": "சோரம்", "auspicious": False, "noteTamil": "தவிர்க்கவும்"},
    "visham": {"key": "visham", "labelTamil": "விஷம்", "auspicious": False, "noteTamil": "தவிர்க்கவும்"},
}

GOWRI_DAY_SEQUENCES: Tuple[Tuple[str, ...], ...] = (
    ("uthi", "amirdham", "rogam", "labam", "dhanam", "sugam", "soram", "visham"),
    ("amirdham", "visham", "rogam", "labam", "dhanam", "sugam", "soram", "uthi"),
    ("rogam", "labam", "dhanam", "sugam", "soram", "uthi", "visham", "amirdham"),
    ("labam", "dhanam", "sugam", "soram", "visham", "uthi", "amirdham", "rogam"),
    ("dhanam", "sugam", "soram", "uthi", "amirdham", "visham", "rogam", "labam"),
    ("sugam", "soram", "uthi", "visham", "amirdham", "rogam", "labam", "dhanam"),
    ("soram", "uthi", "visham", "amirdham", "rogam", "labam", "dhanam", "sugam"),
)

GOWRI_NIGHT_SEQUENCES: Tuple[Tuple[str, ...], ...] = (
    ("dhanam", "sugam", "soram", "visham", "uthi", "amirdham", "rogam", "labam"),
    ("sugam", "soram", "uthi", "amirdham", "visham", "rogam", "labam", "dhanam"),
    ("soram", "uthi", "visham", "amirdham", "rogam", "labam", "dhanam", "sugam"),
    ("uthi", "amirdham", "rogam", "labam", "dhanam", "sugam", "soram", "visham"),
    ("amirdham", "visham", "rogam", "labam", "dhanam", "sugam", "soram", "uthi"),
    ("rogam", "labam", "dhanam", "sugam", "soram", "uthi", "visham", "amirdham"),
    ("labam", "dhanam", "sugam", "soram", "visham", "uthi", "amirdham", "rogam"),
)

CHALDEAN_ORDER: Tuple[str, ...] = ("சனி", "குரு", "செவ்வாய்", "சூரியன்", "சுக்கிரன்", "புதன்", "சந்திரன்")
WEEKDAY_HORA_START_INDEX: Tuple[int, ...] = (3, 6, 2, 5, 1, 4, 0)  # Sun .. Sat

GRID_SYMBOL_PRIORITY: Tuple[str, ...] = (
    "tamil_new_year",
    "thai_poosam",
    "arudra",
    "vaikunta_ekadashi",
    "amavasai",
    "pournami_vrat",
    "pradosham",
    "ekadashi",
    "skanda_sashti",
    "sankatahara_chaturthi",
    "vinayaka_chaturthi",
    "sivarathiri",
    "karthigai",
    "thiruvonam",
    "tamil_month_start",
    "gregorian_new_year",
)

OBSERVANCE_LEGEND: List[Dict[str, str]] = [
    {"symbol": "●", "label": "அமாவாசை"},
    {"symbol": "○", "label": "பௌர்ணமி விரதம்"},
    {"symbol": "◈", "label": "பிரதோஷம்"},
    {"symbol": "✧", "label": "ஏகாதசி"},
    {"symbol": "△", "label": "கந்த சஷ்டி"},
    {"symbol": "◇", "label": "சதுர்த்தி"},
    {"symbol": "☽", "label": "சிவராத்திரி"},
    {"symbol": "✶", "label": "கார்த்திகை விரதம்"},
    {"symbol": "✹", "label": "திருவோணம் விரதம்"},
    {"symbol": "✺", "label": "ஆருத்ரா / தைப்பூசம்"},
    {"symbol": "★", "label": "மாதப் பிறப்பு"},
    {"symbol": "◆", "label": "ஆங்கிலப் புத்தாண்டு"},
]


def limb_label(k: int, i: int) -> str:
    if k == 0:
        paksha = "வளர்பிறை" if i < 15 else "தேய்பிறை"
        name = "பௌர்ணமி" if i == 14 else ("அமாவாசை" if i == 29 else THITHI_NAMES[i % 15])
        return f"{paksha} · {name}"
    if k == 1:
        return NAKSHATRAS[i]
    if k == 2:
        return str((i % 4) + 1)
    if k == 3:
        return NITHYA_YOGAS[i]
    return KARANAS[10 if i == 0 else (i - 50 if i >= 57 else (i - 1) % 7)]


def resolve_place(location: str | int) -> Optional[Dict[str, Any]]:
    """Resolve a place strictly from the 6-location allowlist by index, Tamil name, or English name."""
    if isinstance(location, int):
        return PLACES[location] if 0 <= location < len(PLACES) else None
    raw = str(location).strip()
    if raw.isdigit():
        idx = int(raw)
        return PLACES[idx] if 0 <= idx < len(PLACES) else None
    lower = raw.lower()
    for p in PLACES:
        if p["name"] == raw or p["english"].lower() == lower:
            return p
    return None
