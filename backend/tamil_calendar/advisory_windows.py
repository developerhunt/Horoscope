"""Independent Python parity module for daily advisory windows:
- Brahma Muhurtham (14th of 15 actual night divisions, plus optional fixed 96-48 min)
- Abhijit Muhurtham (8th of 15 actual daylight divisions, Wed excluded, Fri Rahu overlap caution)
- Durmuhurtham (Telugu/South Indian almanac convention, incl. Tue night 7th)
- Star Thyajyam / Varjyam (Nava Panchangam 27 offsets scaled to TRUE full nakshatra span)
- Kari Naal (34-day Tamil solar month/day Varushadi list, incl. Aippasi 20 variant note)
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional, Tuple

from .constants import NAKSHATRAS

BRAHMA_SOURCE_URL = "https://navapanchangam.com/learn/muhurthams/brahma-muhurtham"
ABHIJIT_SOURCE_URL = "https://navapanchangam.com/learn/muhurthams/abhijit-muhurtham"
DURMUHURTHAM_SOURCE_URL = "https://thetelugucalendar.com/durmuhurtham/"
THYAJYAM_SOURCE_URL = "https://navapanchangam.com/learn/muhurtha_rules/thyajyam-varjyam-in-depth"
KARI_NAAL_SOURCE_URL = "https://myiyer.com/kari-naal/"

DURMUHURTHAM_DAY_INDICES: Tuple[Tuple[int, ...], ...] = (
    (14,),     # Sun
    (9, 12),   # Mon
    (4,),      # Tue (+ night 7th)
    (8,),      # Wed
    (6, 12),   # Thu
    (4, 9),    # Fri
    (1, 2),    # Sat
)

DURMUHURTHAM_NIGHT_INDICES: Tuple[Tuple[int, ...], ...] = (
    (),
    (),
    (7,),  # Tue night 7th
    (),
    (),
    (),
    (),
)

# 1-based Ashwini(1)..Revati(27) offsets out of 60 parts (duration = 4/60)
THYAJYAM_OFFSETS: Tuple[int, ...] = (
    50, 24, 30, 40, 14, 21, 30, 20, 32,
    30, 20, 18, 21, 20, 14, 14, 10, 14,
    56, 24, 20, 10, 10, 18, 16, 24, 30,
)

# Indexed by Tamil solar month 0=Chithirai .. 11=Panguni (34 days total)
KARI_NAAL_DAYS_BY_MONTH: Tuple[frozenset[int], ...] = (
    frozenset({6, 15}),
    frozenset({7, 16, 17}),
    frozenset({1, 6}),
    frozenset({2, 10, 20}),
    frozenset({2, 9, 28}),
    frozenset({16, 29}),
    frozenset({6, 20}),
    frozenset({1, 10, 17}),
    frozenset({6, 9, 11}),
    frozenset({1, 2, 3, 11, 17}),
    frozenset({15, 16, 17}),
    frozenset({6, 15, 19}),
)

ADVISORY_FAITH_DISCLAIMER_TA = (
    "இவை பாரம்பரிய நம்பிக்கை அடிப்படையிலான குறிப்புகள் மட்டுமே. "
    "அவசியமான மருத்துவ, சட்ட அல்லது நிதி சார்ந்த நடவடிக்கைகளை ஒருபோதும் தாமதப்படுத்த வேண்டாம்."
)


def _js_round(value: float) -> int:
    return math.floor(value + 0.5)


EDGE_UNAVAILABLE_TA = (
    "ஆதரவு தேதி எல்லையில் முழு நட்சத்திர மாற்று நேரம் கிடைக்காததால் தியாஜ்யம் கணிக்க இயலாது."
)


def compute_brahma_muhurtham(prev_set: Optional[int], rise: int) -> Dict[str, Any]:
    if prev_set is None:
        return {
            "available": False,
            "start": None,
            "end": None,
            "fixedStart": rise - 96 * 60_000,
            "fixedEnd": rise - 48 * 60_000,
            "nightDurationMinutes": None,
            "noteTa": "முந்தைய நாள் சூரிய மறைவு ஆதரவு எல்லையைத் தாண்டியுள்ளதால் 14/15 பகுதி கணிக்க இயலாது.",
            "sourceUrl": BRAHMA_SOURCE_URL,
        }
    night_ms = rise - prev_set
    return {
        "available": True,
        "start": rise - (2 * night_ms) / 15.0,
        "end": rise - night_ms / 15.0,
        "fixedStart": rise - 96 * 60_000,
        "fixedEnd": rise - 48 * 60_000,
        "nightDurationMinutes": _js_round(night_ms / 60_000.0),
        "noteTa": None,
        "sourceUrl": BRAHMA_SOURCE_URL,
    }


def compute_abhijit_muhurtham(
    weekday0: int,
    rise: int,
    set_ms: int,
    rahu: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    day_ms = set_ms - rise
    start = rise + (7 * day_ms) / 15.0
    end = rise + (8 * day_ms) / 15.0
    if weekday0 == 3:
        return {
            "available": False,
            "start": start,
            "end": end,
            "overlapsRahu": False,
            "rahuOverlapStart": None,
            "rahuOverlapEnd": None,
            "noteTa": "புதன்கிழமை அபிஜித் முகூர்த்தம் பாரம்பரியமாக விலக்கப்படுகிறது.",
            "sourceUrl": ABHIJIT_SOURCE_URL,
        }
    overlaps = False
    ov_s = None
    ov_e = None
    note_ta = None
    if rahu is not None:
        s = max(start, rahu["start"])
        e = min(end, rahu["end"])
        if e > s:
            overlaps = True
            ov_s = s
            ov_e = e
            note_ta = (
                "வெள்ளிக்கிழமை ராகு காலத்துடன் மோதுகிறது (பாரம்பரிய எச்சரிக்கை)."
                if weekday0 == 5
                else "ராகு காலத்துடன் பகுதி மோதல் உள்ளது."
            )
    return {
        "available": True,
        "start": start,
        "end": end,
        "overlapsRahu": overlaps,
        "rahuOverlapStart": ov_s,
        "rahuOverlapEnd": ov_e,
        "noteTa": note_ta,
        "sourceUrl": ABHIJIT_SOURCE_URL,
    }


def compute_durmuhurtham(weekday0: int, rise: int, set_ms: int, next_rise: int) -> List[Dict[str, Any]]:
    wd = weekday0 % 7
    day_ms = set_ms - rise
    night_ms = next_rise - set_ms
    slots: List[Dict[str, Any]] = []
    for idx1 in DURMUHURTHAM_DAY_INDICES[wd]:
        slots.append({
            "period": "day",
            "index1": idx1,
            "start": rise + ((idx1 - 1) * day_ms) / 15.0,
            "end": rise + (idx1 * day_ms) / 15.0,
        })
    for idx1 in DURMUHURTHAM_NIGHT_INDICES[wd]:
        slots.append({
            "period": "night",
            "index1": idx1,
            "start": set_ms + ((idx1 - 1) * night_ms) / 15.0,
            "end": set_ms + (idx1 * night_ms) / 15.0,
        })
    return slots


def build_full_nakshatra_spans(
    rise: int,
    next_rise: int,
    earliest_initial: int,
    seen_events: List[Tuple[int, int]],
) -> List[Dict[str, Any]]:
    """Build full nakshatra spans strictly from real transitions without fabricating +/-2d edges."""
    spans: List[Dict[str, Any]] = []
    cur_start: Optional[int] = None
    cur_idx = earliest_initial
    for at_ms, idx_val in sorted(seen_events, key=lambda pair: pair[0]):
        if cur_start is None:
            if at_ms > rise:
                spans.append({
                    "nakshatraIndex0": cur_idx,
                    "start": None,
                    "end": at_ms,
                    "unavailableReasonTa": EDGE_UNAVAILABLE_TA,
                })
            cur_start = at_ms
        elif at_ms > cur_start:
            if at_ms > rise and cur_start < next_rise:
                spans.append({
                    "nakshatraIndex0": cur_idx,
                    "start": cur_start,
                    "end": at_ms,
                })
            cur_start = at_ms
        cur_idx = idx_val

    if cur_start is None:
        spans.append({
            "nakshatraIndex0": cur_idx,
            "start": None,
            "end": None,
            "unavailableReasonTa": EDGE_UNAVAILABLE_TA,
        })
    elif cur_start < next_rise:
        spans.append({
            "nakshatraIndex0": cur_idx,
            "start": cur_start,
            "end": None,
            "unavailableReasonTa": EDGE_UNAVAILABLE_TA,
        })
    return spans


def compute_thyajyam_windows(
    rise: int,
    next_rise: int,
    full_spans: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    for span in full_spans:
        # Never fabricate a nakshatra duration when start or end transition is outside supported range.
        if span.get("start") is None or span.get("end") is None:
            continue
        dur = span["end"] - span["start"]
        if dur <= 0:
            continue
        nak0 = span["nakshatraIndex0"] % 27
        nak1 = nak0 + 1
        offset = THYAJYAM_OFFSETS[nak0]
        raw_start = span["start"] + (dur * offset) / 60.0
        raw_end = span["start"] + (dur * (offset + 4)) / 60.0
        if raw_end > rise and raw_start < next_rise:
            note_ta = None
            if nak1 == 19:
                note_ta = "மூலம் = 56 (நவ பஞ்சாங்கத் தேர்வு; 1917 காலப்பிரகாசிகா 20 எனவும் அச்சிடுகிறது)."
            elif nak1 == 25:
                note_ta = "பூரட்டாதி = 16 (மூல அட்டவணை வேறுபாடு குறிப்பு)."
            out.append({
                "nakshatraIndex0": nak0,
                "nakshatra1": nak1,
                "nakshatraTamil": NAKSHATRAS[nak0],
                "offsetGhatis": offset,
                "rawStart": raw_start,
                "rawEnd": raw_end,
                "displayStart": max(raw_start, rise),
                "displayEnd": min(raw_end, next_rise),
                "clipped": raw_start < rise or raw_end > next_rise,
                "noteTa": note_ta,
            })
    out.sort(key=lambda w: w["rawStart"])
    return out


def evaluate_kari_naal(month_index: int, day: int) -> Dict[str, Any]:
    m = month_index % 12
    is_kari = day in KARI_NAAL_DAYS_BY_MONTH[m]
    is_aippasi_20 = (m == 6 and day == 20)
    return {
        "isKariNaal": is_kari,
        "monthIndex": m,
        "day": day,
        "hasVariantNote": is_aippasi_20,
        "variantNoteTa": (
            "வருஷாதி மரபு மாறுபாடு: சில பஞ்சாங்கங்களில் ஐப்பசி 20 வேறுபடலாம்."
            if is_aippasi_20
            else None
        ),
        "sourceUrl": KARI_NAAL_SOURCE_URL,
    }
