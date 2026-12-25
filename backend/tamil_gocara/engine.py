"""Brihat Samhita ch. 104 v. 4 gocara classifier + read-only DE421/Lahiri transit engine.

Does not modify or duplicate horoscope/Dasa/Mandi/PDF logic. Reads the pinned
Brihat Samhita 104.4 JSON dataset and optionally queries Skyfield DE421 read-only.
"""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple

DATA_PATH = Path(__file__).resolve().parent / "data" / "graha-gocara-brihat-samhita-104.json"

ALL_PLANETS = ("Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu")
PEYARCHI_PLANETS = ("Jupiter", "Saturn", "Rahu", "Ketu")

PLANET_LABELS_TA: Dict[str, str] = {
    "Sun": "சூரியன்",
    "Moon": "சந்திரன்",
    "Mars": "செவ்வாய்",
    "Mercury": "புதன்",
    "Jupiter": "குரு",
    "Venus": "சுக்கிரன்",
    "Saturn": "சனி",
    "Rahu": "ராகு",
    "Ketu": "கேது",
}

RASI_NAMES_TA: Tuple[str, ...] = (
    "மேஷம்",
    "ரிஷபம்",
    "மிதுனம்",
    "கடகம்",
    "சிம்மம்",
    "கன்னி",
    "துலாம்",
    "விருச்சிகம்",
    "தனுசு",
    "மகரம்",
    "கும்பம்",
    "மீனம்",
)

RASI_NAMES_EN: Tuple[str, ...] = (
    "Aries",
    "Taurus",
    "Gemini",
    "Cancer",
    "Leo",
    "Virgo",
    "Libra",
    "Scorpio",
    "Sagittarius",
    "Capricorn",
    "Aquarius",
    "Pisces",
)

# Bracket step sizes (milliseconds) chosen to catch every direct or retrograde ingress safely.
INGRESS_STEP_MS: Dict[str, int] = {
    "Moon": 6 * 3_600_000,
    "Sun": 12 * 3_600_000,
    "Mercury": 12 * 3_600_000,
    "Venus": 12 * 3_600_000,
    "Mars": 24 * 3_600_000,
    "Jupiter": 3 * 24 * 3_600_000,
    "Saturn": 3 * 24 * 3_600_000,
    "Rahu": 3 * 24 * 3_600_000,
    "Ketu": 3 * 24 * 3_600_000,
}

_DE421_BODY_KEY: Dict[str, str] = {
    "Sun": "sun",
    "Moon": "moon",
    "Mars": "mars barycenter",
    "Mercury": "mercury barycenter",
    "Jupiter": "jupiter barycenter",
    "Venus": "venus barycenter",
    "Saturn": "saturn barycenter",
}

MAX_INGRESS_SPAN_MS = 4 * 366 * 24 * 3_600_000


@lru_cache(maxsize=1)
def load_dataset() -> Dict[str, Any]:
    with DATA_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def normalize_angle(deg: float) -> float:
    return ((deg % 360.0) + 360.0) % 360.0


def julian_day_from_ms(epoch_ms: float) -> float:
    return epoch_ms / 86_400_000.0 + 2_440_587.5


def lahiri_ayanamsa(jd: float) -> float:
    """Exact Chitrapaksha (Lahiri) formula used by existing horoscope engine."""
    t_cent = (jd - 2_451_545.0) / 36_525.0
    return 23.857092 + 1.396971 * t_cent + 0.000308 * t_cent * t_cent


def format_dms(deg: float) -> str:
    norm = normalize_angle(deg) % 30.0
    d = int(math.floor(norm))
    m_full = (norm - d) * 60.0
    m = int(math.floor(m_full))
    s = int(round((m_full - m) * 60.0))
    if s == 60:
        s = 59
    return f"{d:02d}° {m:02d}' {s:02d}\""


def house_from_moon(transit_sign0: int, natal_moon_sign0: int) -> int:
    """One-based house relative to selected natal Moon sign: ((t - m + 12) % 12) + 1."""
    if not isinstance(transit_sign0, int) or isinstance(transit_sign0, bool) or not (0 <= transit_sign0 <= 11):
        raise ValueError("transit_sign0 must be an integer between 0 and 11.")
    if not isinstance(natal_moon_sign0, int) or isinstance(natal_moon_sign0, bool) or not (0 <= natal_moon_sign0 <= 11):
        raise ValueError("natal_moon_sign0 must be an integer between 0 and 11.")
    return ((transit_sign0 - natal_moon_sign0 + 12) % 12) + 1


def classify_transit(planet: str, transit_sign0: int, natal_moon_sign0: int) -> Dict[str, Any]:
    """Classify a measured sidereal transit sign using Brihat Samhita ch. 104 v. 4 only."""
    if planet not in ALL_PLANETS:
        raise ValueError(f"Unsupported planet: {planet}")
    house = house_from_moon(transit_sign0, natal_moon_sign0)
    data = load_dataset()
    fav_map: Dict[str, List[int]] = data["traditionallyFavourableHouses"]
    if planet in fav_map:
        favourable = house in fav_map[planet]
        return {
            "planet": planet,
            "planetTa": PLANET_LABELS_TA[planet],
            "natalMoonSign0": natal_moon_sign0,
            "natalMoonSignTa": RASI_NAMES_TA[natal_moon_sign0],
            "transitSign0": transit_sign0,
            "transitSignTa": RASI_NAMES_TA[transit_sign0],
            "house": house,
            "coveredBySource": True,
            "favourable": favourable,
            "classificationTa": "பாரம்பரிய சுபம் (BS 104.4)" if favourable else "மற்ற நிலை (BS 104.4)",
            "favourableHouses": list(fav_map[planet]),
        }
    return {
        "planet": planet,
        "planetTa": PLANET_LABELS_TA[planet],
        "natalMoonSign0": natal_moon_sign0,
        "natalMoonSignTa": RASI_NAMES_TA[natal_moon_sign0],
        "transitSign0": transit_sign0,
        "transitSignTa": RASI_NAMES_TA[transit_sign0],
        "house": house,
        "coveredBySource": False,
        "favourable": None,
        "classificationTa": "வகைப்பாடு இல்லை (BS 104.4-இல் ராகு/கேது இல்லை)",
        "favourableHouses": [],
    }


def get_saturn_moon_labels(saturn_sign0: int, natal_moon_sign0: int) -> Dict[str, Any]:
    """Return cultural Sade Sati (12/1/2) and Ashtama Saturn (8) labels only."""
    house = house_from_moon(saturn_sign0, natal_moon_sign0)
    sade_map = {
        12: "விரயச் சனி (ஏழரைச் சனி — 12-ஆம் இடம்)",
        1: "ஜென்மச் சனி (ஏழரைச் சனி — 1-ஆம் இடம்)",
        2: "பாதச் சனி (ஏழரைச் சனி — 2-ஆம் இடம்)",
    }
    is_sade = house in sade_map
    is_ashtama = house == 8
    return {
        "saturnSign0": saturn_sign0,
        "saturnSignTa": RASI_NAMES_TA[saturn_sign0],
        "houseFromMoon": house,
        "isSadeSati": is_sade,
        "sadeSatiPhaseTa": sade_map.get(house),
        "isAshtamaSaturn": is_ashtama,
        "ashtamaLabelTa": "அஷ்டமச் சனி (8-ஆம் இடம்)" if is_ashtama else None,
        "noteTa": "பாரம்பரிய கலாச்சாரக் குறிப்பு மட்டுமே — விளைவுக் கணிப்பு அல்ல.",
    }


def get_meta() -> Dict[str, Any]:
    data = load_dataset()
    return {
        "schemaVersion": data["schemaVersion"],
        "source": data["source"],
        "convention": data["convention"],
        "traditionallyFavourableHouses": data["traditionallyFavourableHouses"],
        "note": data["note"],
        "planets": [{"key": p, "labelTa": PLANET_LABELS_TA[p]} for p in ALL_PLANETS],
        "peyarchiPlanets": list(PEYARCHI_PLANETS),
        "rasisTa": list(RASI_NAMES_TA),
        "rasisEn": list(RASI_NAMES_EN),
        "nodeModes": ["mean", "true"],
        "method": "திருக்கணிதம் (DE421 + Chitrapaksha Lahiri Ayanamsa)",
    }


def _cross(a: Sequence[float], b: Sequence[float]) -> Tuple[float, float, float]:
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def _sidereal_lon_skyfield(
    ephem: Any,
    ts: Any,
    ecliptic_frame: Any,
    planet: str,
    epoch_ms: float,
    node_mode: str = "mean",
) -> float:
    dt = datetime.fromtimestamp(epoch_ms / 1000.0, tz=timezone.utc)
    t = ts.from_datetime(dt)
    jd = julian_day_from_ms(epoch_ms)
    ayan = lahiri_ayanamsa(jd)

    if planet in ("Rahu", "Ketu"):
        t_cent = (jd - 2_451_545.0) / 36_525.0
        trop_rahu = normalize_angle(125.04452 - 1934.136261 * t_cent + 0.0020708 * t_cent * t_cent)
        if node_mode == "true":
            moon = (ephem["moon"] - ephem["earth"]).at(t)
            pos, vel = moon.frame_xyz_and_velocity(ecliptic_frame)
            hx, hy, _ = _cross(pos.au, vel.au_per_d)
            trop_rahu = math.degrees(math.atan2(hx, -hy))
        sid_rahu = normalize_angle(trop_rahu - ayan)
        return sid_rahu if planet == "Rahu" else normalize_angle(sid_rahu + 180.0)

    earth = ephem["earth"]
    body = ephem[_DE421_BODY_KEY[planet]]
    app = earth.at(t).observe(body).apparent()
    _, lon_ecl, _ = app.frame_latlon(ecliptic_frame)
    return normalize_angle(float(lon_ecl.degrees) - ayan)


def compute_daily_gocara(
    epoch_ms: float,
    natal_moon_sign0: int,
    get_skyfield_data: Callable[[], Tuple[Any, Any]],
    node_mode: str = "mean",
) -> Dict[str, Any]:
    """Compute read-only DE421/Lahiri transit positions and BS 104.4 classifications."""
    if node_mode not in ("mean", "true"):
        raise ValueError("node_mode must be 'mean' or 'true'.")
    house_from_moon(0, natal_moon_sign0)

    ephem, ts = get_skyfield_data()
    if ephem is None or ts is None:
        raise RuntimeError("Skyfield DE421 ephemeris is unavailable.")
    from skyfield.framelib import ecliptic_frame

    jd = julian_day_from_ms(epoch_ms)
    ayan = lahiri_ayanamsa(jd)
    delta_ms = 20 * 60_000.0
    rows: List[Dict[str, Any]] = []
    saturn_sign0 = 0

    for planet in ALL_PLANETS:
        sid_lon = _sidereal_lon_skyfield(ephem, ts, ecliptic_frame, planet, epoch_ms, node_mode)
        if planet in ("Sun", "Moon"):
            is_retro = False
        elif planet in ("Rahu", "Ketu") and node_mode == "mean":
            is_retro = True
        else:
            next_lon = _sidereal_lon_skyfield(ephem, ts, ecliptic_frame, planet, epoch_ms + delta_ms, node_mode)
            d_lon = ((next_lon - sid_lon + 540.0) % 360.0) - 180.0
            is_retro = d_lon < 0.0

        sign0 = int(math.floor(sid_lon / 30.0)) % 12
        if planet == "Saturn":
            saturn_sign0 = sign0
        cls = classify_transit(planet, sign0, natal_moon_sign0)
        rows.append(
            {
                **cls,
                "rawLon": sid_lon,
                "degInSign": sid_lon % 30.0,
                "dms": format_dms(sid_lon),
                "isRetrograde": is_retro,
            }
        )

    data = load_dataset()
    return {
        "epochMs": int(round(epoch_ms)),
        "natalMoonSign0": natal_moon_sign0,
        "natalMoonSignTa": RASI_NAMES_TA[natal_moon_sign0],
        "nodeMode": node_mode,
        "ayanamsa": ayan,
        "ayanamsaDms": format_dms(ayan),
        "method": "திருக்கணிதம் (DE421 + Chitrapaksha Lahiri Ayanamsa)",
        "planets": rows,
        "saturnLabels": get_saturn_moon_labels(saturn_sign0, natal_moon_sign0),
        "source": data["source"],
        "note": data["note"],
    }


def find_sign_ingresses(
    start_ms: float,
    end_ms: float,
    natal_moon_sign0: int,
    get_skyfield_data: Callable[[], Tuple[Any, Any]],
    planets: Optional[Sequence[str]] = None,
    node_mode: str = "mean",
) -> List[Dict[str, Any]]:
    """Find actual sidereal sign transitions in [start_ms, end_ms] via bracket + 1s bisection."""
    if node_mode not in ("mean", "true"):
        raise ValueError("node_mode must be 'mean' or 'true'.")
    if end_ms <= start_ms:
        raise ValueError("endMs must be strictly greater than startMs.")
    if (end_ms - start_ms) > MAX_INGRESS_SPAN_MS:
        raise ValueError("Ingress scan window must be at most 4 years.")
    house_from_moon(0, natal_moon_sign0)

    selected = list(planets) if planets else list(ALL_PLANETS)
    for p in selected:
        if p not in ALL_PLANETS:
            raise ValueError(f"Unsupported planet: {p}")

    ephem, ts = get_skyfield_data()
    if ephem is None or ts is None:
        raise RuntimeError("Skyfield DE421 ephemeris is unavailable.")
    from skyfield.framelib import ecliptic_frame

    events: List[Dict[str, Any]] = []
    for planet in selected:
        step = 6 * 3_600_000 if node_mode == "true" and planet in ("Rahu", "Ketu") else INGRESS_STEP_MS[planet]
        t0 = float(start_ms)
        lon0 = _sidereal_lon_skyfield(ephem, ts, ecliptic_frame, planet, t0, node_mode)
        s0 = int(math.floor(lon0 / 30.0)) % 12
        while t0 < end_ms:
            t1 = min(t0 + step, float(end_ms))
            lon1 = _sidereal_lon_skyfield(ephem, ts, ecliptic_frame, planet, t1, node_mode)
            s1 = int(math.floor(lon1 / 30.0)) % 12
            if s1 != s0:
                lo, hi, s_lo = t0, t1, s0
                while (hi - lo) > 1000.0:
                    mid = (lo + hi) / 2.0
                    s_mid = int(math.floor(_sidereal_lon_skyfield(ephem, ts, ecliptic_frame, planet, mid, node_mode) / 30.0)) % 12
                    if s_mid == s_lo:
                        lo = mid
                    else:
                        hi = mid
                if planet in ("Sun", "Moon"):
                    is_retro = False
                elif planet in ("Rahu", "Ketu") and node_mode == "mean":
                    is_retro = True
                else:
                    l_a = _sidereal_lon_skyfield(ephem, ts, ecliptic_frame, planet, hi - 300_000.0, node_mode)
                    l_b = _sidereal_lon_skyfield(ephem, ts, ecliptic_frame, planet, hi + 300_000.0, node_mode)
                    is_retro = (((l_b - l_a + 540.0) % 360.0) - 180.0) < 0.0
                cls = classify_transit(planet, s1, natal_moon_sign0)
                events.append(
                    {
                        "planet": planet,
                        "planetTa": PLANET_LABELS_TA[planet],
                        "atMs": int(round(hi)),
                        "fromSign0": s0,
                        "fromSignTa": RASI_NAMES_TA[s0],
                        "toSign0": s1,
                        "toSignTa": RASI_NAMES_TA[s1],
                        "toHouse": cls["house"],
                        "coveredBySource": cls["coveredBySource"],
                        "favourable": cls["favourable"],
                        "classificationTa": cls["classificationTa"],
                        "isRetrograde": is_retro,
                    }
                )
            t0, s0 = t1, s1

    events.sort(key=lambda e: e["atMs"])
    return events
