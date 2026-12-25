"""Pure-stdlib Python parity module for Amirthadi Yogam, Vivaha candidate screening,
Tamil Nadu government holidays, and Pambu-style Chennai festival references.

Reads the exact same shared JSON datasets under backend/tamil_calendar/data/
that TypeScript imports via Vite. Zero network dependency.
"""

from __future__ import annotations

import json
import math
from functools import lru_cache
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

from .constants import NAKSHATRAS

DATA_DIR = Path(__file__).resolve().parent / "data"

# ---------------------------------------------------------------------------
# 1. Amirthadi Yogam (distinct from 27 Nitya Yogas)
# ---------------------------------------------------------------------------

AMIRTHADI_SOURCE_URL = "https://navapanchangam.com/learn/muhurtha_rules/amrita-siddha-marana-yogas"

AMIRTHADI_AMRITHA_SETS: Tuple[frozenset[int], ...] = (
    frozenset({12, 13, 19, 21, 22, 26, 27}),  # Sun
    frozenset({4, 5, 7, 15, 22}),             # Mon
    frozenset({4, 12, 19, 26}),               # Tue
    frozenset({3, 11, 12, 20, 21, 25}),       # Wed
    frozenset({1, 7, 8, 10, 15}),             # Thu
    frozenset({1, 13, 19, 27}),               # Fri
    frozenset({3, 4, 10, 15, 24}),            # Sat
)

AMIRTHADI_MARANA_SETS: Tuple[frozenset[int], ...] = (
    frozenset({10, 16, 17, 18, 23}),          # Sun
    frozenset({3, 10, 16, 21, 25}),           # Mon
    frozenset({6, 16, 24, 25}),               # Tue
    frozenset({1, 13, 19, 23, 27}),           # Wed
    frozenset({3, 4, 5, 6, 12, 24}),          # Thu
    frozenset({4, 8, 9, 10, 18, 22}),         # Fri
    frozenset({9, 12, 13, 14, 25, 27}),       # Sat
)

AMIRTHADI_LABELS_TA: Dict[str, str] = {
    "amirtha": "அமிர்த யோகம்",
    "siddha": "சித்த யோகம்",
    "marana": "மரண யோகம்",
}


def classify_amirthadi(weekday0: int, nakshatra1: int) -> str:
    wd = weekday0 % 7
    if nakshatra1 in AMIRTHADI_AMRITHA_SETS[wd]:
        return "amirtha"
    if nakshatra1 in AMIRTHADI_MARANA_SETS[wd]:
        return "marana"
    return "siddha"


def build_amirthadi_segments(
    weekday0: int,
    rise: int,
    next_rise: int,
    initial_nakshatra0: int,
    nakshatra_events: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    sorted_evs = sorted(
        [e for e in nakshatra_events if rise < e["at"] < next_rise],
        key=lambda e: e["at"],
    )
    segments: List[Dict[str, Any]] = []
    cur_start = rise
    cur_nak0 = initial_nakshatra0

    for ev in sorted_evs:
        if ev["at"] > cur_start:
            nak1 = (cur_nak0 % 27) + 1
            key = classify_amirthadi(weekday0, nak1)
            segments.append({
                "start": cur_start,
                "end": ev["at"],
                "nakshatraIndex0": cur_nak0,
                "nakshatra1": nak1,
                "nakshatraTamil": NAKSHATRAS[cur_nak0 % 27],
                "yogaKey": key,
                "labelTamil": AMIRTHADI_LABELS_TA[key],
            })
        cur_start = ev["at"]
        cur_nak0 = ev["index"]

    if next_rise > cur_start:
        nak1 = (cur_nak0 % 27) + 1
        key = classify_amirthadi(weekday0, nak1)
        segments.append({
            "start": cur_start,
            "end": next_rise,
            "nakshatraIndex0": cur_nak0,
            "nakshatra1": nak1,
            "nakshatraTamil": NAKSHATRAS[cur_nak0 % 27],
            "yogaKey": key,
            "labelTamil": AMIRTHADI_LABELS_TA[key],
        })
    return segments


# ---------------------------------------------------------------------------
# 2. General Vivaha Candidate Windows (limited documented screen)
# ---------------------------------------------------------------------------

VIVAHA_SOURCE_URL = "https://www.epanchang.com/Muhurtham-dates?year=2027"
VIVAHA_REGIONAL_SOURCE_URL = (
    "https://www.drikpanchang.com/shubh-dates/info/choosing-auspicious-marriage-date.html"
)
VIVAHA_NAKSHATRAS_1BASED = frozenset({4, 5, 10, 12, 13, 15, 17, 19, 21, 26, 27})
VIVAHA_SOLAR_RASIS_1BASED = frozenset({1, 2, 3, 8, 10, 11})
VIVAHA_EXCLUDED_TITHIS_IN_PAKSHA = frozenset({4, 9, 14, 15})
VIVAHA_MIN_DURATION_MS = 48 * 60 * 1000

EXCLUSION_REASON_TA: Dict[str, str] = {
    "tuesday": "செவ்வாய்க்கிழமை விலக்கப்பட்டுள்ளது",
    "solar_rasi": "சூரிய ராசி தகுதியான பட்டியலில் இல்லை (மேஷம், ரிஷபம், மிதுனம், விருச்சிகம், மகரம், கும்பம்)",
    "nakshatra": "பகல் நட்சத்திரம் விவாஹப் பொதுத் தகுதிப் பட்டியலில் இல்லை",
    "tithi": "திதி 4 / 9 / 14 / 15 (பௌர்ணமி / அமாவாசை உட்பட) விலக்கப்பட்டுள்ளது",
    "vishti_karana": "பத்திரை (விஷ்டி) கரணம் விலக்கப்பட்டுள்ளது",
    "rahu_yama": "ராகு காலம் / எமகண்டம் விலக்கப்பட்டது",
    "duration_under_48m": "தொடர்ச்சியான தகுதியான நேரம் 48 நிமிடங்களுக்கும் குறைவு",
}


def is_vishti_karana(karana60: int) -> bool:
    return 1 <= karana60 <= 56 and (karana60 % 7 == 0)


def _js_round(value: float) -> int:
    return math.floor(value + 0.5)


def _state_at(t: float, initial: int, events: List[Dict[str, Any]]) -> int:
    val = initial
    for ev in events:
        if ev["at"] <= t:
            val = ev["index"]
        else:
            break
    return val


def find_solar_sign_transitions(
    solar_sign_fn: Callable[[float], int],
    start: int,
    end: int,
) -> Tuple[int, List[Dict[str, int]]]:
    initial = solar_sign_fn(start)
    after = solar_sign_fn(end)
    if after == initial:
        return initial, []
    lo, hi = start, end
    while hi - lo > 1000:
        mid = (lo + hi) // 2
        if solar_sign_fn(mid) == initial:
            lo = mid
        else:
            hi = mid
    return initial, [{"at": hi, "index": after}]


def evaluate_vivaha_candidates(
    iso: str,
    weekday0: int,
    rise: int,
    set_ms: int,
    rahu: Dict[str, Any],
    yama: Dict[str, Any],
    initial_tithi0: int,
    tithi_events: List[Dict[str, Any]],
    initial_nakshatra0: int,
    nakshatra_events: List[Dict[str, Any]],
    initial_karana0: int,
    karana_events: List[Dict[str, Any]],
    initial_solar_sign0: int,
    solar_sign_events: List[Dict[str, Any]],
) -> Dict[str, Any]:
    sorted_t = sorted(tithi_events, key=lambda e: e["at"])
    sorted_n = sorted(nakshatra_events, key=lambda e: e["at"])
    sorted_k = sorted(karana_events, key=lambda e: e["at"])
    sorted_s = sorted(solar_sign_events, key=lambda e: e["at"])

    breaks = {rise, set_ms}
    for group in (sorted_t, sorted_n, sorted_k, sorted_s):
        for ev in group:
            if rise < ev["at"] < set_ms:
                breaks.add(ev["at"])
    for val in (rahu["start"], rahu["end"], yama["start"], yama["end"]):
        if rise < val < set_ms:
            breaks.add(val)

    points = sorted(breaks)
    reasons_seen: set[str] = set()
    if weekday0 == 2:
        reasons_seen.add("tuesday")

    raw_good: List[Dict[str, Any]] = []
    any_passed_astro = False

    for i in range(len(points) - 1):
        t0, t1 = points[i], points[i + 1]
        if t1 <= t0:
            continue
        mid = (t0 + t1) / 2.0
        solar_rasi1 = (_state_at(t0, initial_solar_sign0, sorted_s) % 12) + 1
        nak1 = (_state_at(t0, initial_nakshatra0, sorted_n) % 27) + 1
        tithi0 = _state_at(t0, initial_tithi0, sorted_t) % 30
        tithi_in_paksha1 = (tithi0 % 15) + 1
        karana60 = _state_at(t0, initial_karana0, sorted_k) % 60

        ok_weekday = weekday0 != 2
        ok_rasi = solar_rasi1 in VIVAHA_SOLAR_RASIS_1BASED
        ok_nak = nak1 in VIVAHA_NAKSHATRAS_1BASED
        ok_tithi = tithi_in_paksha1 not in VIVAHA_EXCLUDED_TITHIS_IN_PAKSHA
        ok_karana = not is_vishti_karana(karana60)
        in_rahu = rahu["start"] <= mid < rahu["end"]
        in_yama = yama["start"] <= mid < yama["end"]

        if not ok_rasi:
            reasons_seen.add("solar_rasi")
        if not ok_nak:
            reasons_seen.add("nakshatra")
        if not ok_tithi:
            reasons_seen.add("tithi")
        if not ok_karana:
            reasons_seen.add("vishti_karana")
        if in_rahu or in_yama:
            reasons_seen.add("rahu_yama")

        if ok_weekday and ok_rasi and ok_nak and ok_tithi and ok_karana:
            any_passed_astro = True
            if not in_rahu and not in_yama:
                paksha = "valarpirai" if tithi0 < 15 else "theipirai"
                if raw_good and raw_good[-1]["end"] == t0 and raw_good[-1]["paksha"] == paksha:
                    raw_good[-1]["end"] = t1
                else:
                    raw_good.append({"start": t0, "end": t1, "paksha": paksha})

    qualifying = [
        {
            "start": seg["start"],
            "end": seg["end"],
            "durationMinutes": _js_round((seg["end"] - seg["start"]) / 60000.0),
            "paksha": seg["paksha"],
            "pakshaLabelTamil": "வளர்பிறை" if seg["paksha"] == "valarpirai" else "தேய்பிறை",
        }
        for seg in raw_good
        if seg["end"] - seg["start"] >= VIVAHA_MIN_DURATION_MS
    ]

    if not qualifying and raw_good and any_passed_astro:
        reasons_seen.add("duration_under_48m")

    has_valar = any(w["paksha"] == "valarpirai" for w in qualifying)
    has_thei = any(w["paksha"] == "theipirai" for w in qualifying)
    paksha_summary = (
        "both" if (has_valar and has_thei) else ("valarpirai" if has_valar else ("theipirai" if has_thei else "none"))
    )

    ordered_keys = (
        []
        if qualifying
        else [
            k
            for k in (
                "tuesday",
                "solar_rasi",
                "nakshatra",
                "tithi",
                "vishti_karana",
                "rahu_yama",
                "duration_under_48m",
            )
            if k in reasons_seen
        ]
    )

    return {
        "date": iso,
        "weekday": weekday0,
        "eligible": len(qualifying) > 0,
        "windows": qualifying,
        "pakshaSummary": paksha_summary,
        "excludedReasons": ordered_keys,
        "excludedReasonsTa": [EXCLUSION_REASON_TA[k] for k in ordered_keys],
    }


# ---------------------------------------------------------------------------
# 3 & 4. Shared JSON loaders (TN holidays + Festival reference list)
# ---------------------------------------------------------------------------

@lru_cache(maxsize=1)
def _load_tn_holidays() -> Dict[str, Any]:
    return json.loads((DATA_DIR / "tn_holidays_2026_2027.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def _load_festivals() -> Dict[str, Any]:
    return json.loads((DATA_DIR / "festivals_reference_2026_2027.json").read_text(encoding="utf-8"))


def get_tn_holidays_for_year(year: int) -> Dict[str, Any]:
    data = _load_tn_holidays()
    if year not in data["supportedYears"]:
        return {
            "year": year,
            "available": False,
            "messageTa": data["unavailableMessageTa"],
            "disclaimerTa": data["disclaimerTa"],
            "holidays": [],
            "amendments": [],
        }
    yk = str(year)
    return {
        "year": year,
        "available": True,
        "disclaimerTa": data["disclaimerTa"],
        "source": data["sources"].get(yk),
        "holidays": list(data["years"].get(yk, [])),
        "amendments": list(data["amendments"].get(yk, [])),
    }


def get_tn_holidays_for_date(iso: str) -> List[Dict[str, Any]]:
    year = int(iso[:4])
    res = get_tn_holidays_for_year(year)
    if not res["available"]:
        return []
    return [h for h in (*res["holidays"], *res["amendments"]) if h["date"] == iso]


def get_tn_holidays_for_range(start_iso: str, end_iso: str) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    for y in range(int(start_iso[:4]), int(end_iso[:4]) + 1):
        res = get_tn_holidays_for_year(y)
        if not res["available"]:
            continue
        for h in (*res["holidays"], *res["amendments"]):
            if start_iso <= h["date"] < end_iso:
                out.append(h)
    return out


def get_festival_references_for_year(year: int) -> Dict[str, Any]:
    data = _load_festivals()
    if year not in data["supportedYears"]:
        return {
            "year": year,
            "available": False,
            "sourceLabelTa": data["sourceLabelTa"],
            "sourceUrl": data["sourceUrl"],
            "disclaimerTa": data["disclaimerTa"],
            "festivals": [],
        }
    yk = str(year)
    rows = [
        {**item, "sourceLabelTa": data["sourceLabelTa"], "sourceUrl": data["sourceUrl"]}
        for item in data["years"].get(yk, [])
    ]
    return {
        "year": year,
        "available": True,
        "sourceLabelTa": data["sourceLabelTa"],
        "sourceUrl": data["sourceUrl"],
        "disclaimerTa": data["disclaimerTa"],
        "festivals": rows,
    }


def get_festival_references_for_date(iso: str) -> List[Dict[str, Any]]:
    year = int(iso[:4])
    res = get_festival_references_for_year(year)
    if not res["available"]:
        return []
    return [f for f in res["festivals"] if f["date"] == iso]


def get_festival_references_for_range(start_iso: str, end_iso: str) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    for y in range(int(start_iso[:4]), int(end_iso[:4]) + 1):
        res = get_festival_references_for_year(y)
        if not res["available"]:
            continue
        for f in res["festivals"]:
            if start_iso <= f["date"] < end_iso:
                out.append(f)
    return out
