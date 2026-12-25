"""Pure-stdlib Panchapakshi calculation engine backed by the pinned Agastya 1879 dataset.

Implements the 5 main jamam spans for daylight (sunrise -> sunset) and night
(sunset -> next sunrise) without inventing sub-period formulas or predictions.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

DATA_PATH = Path(__file__).resolve().parent / "data" / "panchapakshi-agastya-1879.json"

BIRDS = ("vulture", "owl", "crow", "cock", "peacock")
ACTIVITIES = ("eat", "walk", "rule", "sleep", "die")
VALID_PHASES = ("waxing", "waning")
PHASE_LABELS_TA = {
    "waxing": "வளர்பிறை (சுக்ல பக்ஷம்)",
    "waning": "தேய்பிறை (கிருஷ்ண பக்ஷம்)",
}
WEEKDAY_LABELS_TA = (
    "ஞாயிறு",
    "திங்கள்",
    "செவ்வாய்",
    "புதன்",
    "வியாழன்",
    "வெள்ளி",
    "சனி",
)


@lru_cache(maxsize=1)
def load_dataset() -> Dict[str, Any]:
    with DATA_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def derive_phase_from_tithi(tithi_index0: int) -> str:
    """Map 0-based tithi index (0..29) at sunrise to 'waxing' or 'waning'."""
    if not isinstance(tithi_index0, int) or isinstance(tithi_index0, bool):
        raise ValueError("tithi_index0 must be an integer between 0 and 29.")
    if tithi_index0 < 0 or tithi_index0 > 29:
        raise ValueError("tithi_index0 must be between 0 and 29.")
    return "waxing" if tithi_index0 < 15 else "waning"


def bird_for_star_index(star_index1: int) -> str:
    """Map 1-based birth star index (1..27, Ashwini..Revati) using Agastya 1879 ch. 8."""
    if not isinstance(star_index1, int) or isinstance(star_index1, bool):
        raise ValueError("star_index1 must be an integer between 1 and 27.")
    if star_index1 < 1 or star_index1 > 27:
        raise ValueError("star_index1 must be between 1 and 27.")
    data = load_dataset()
    for group in data["birthStarGroups"]:
        if group["from"] <= star_index1 <= group["to"]:
            return str(group["bird"])
    raise ValueError(f"No birth-star group found for star index {star_index1}.")


def get_padu_bird(phase: str, weekday: int) -> str:
    """Return the padu (death/inactive) bird for (phase, weekday 0=Sun..6=Sat)."""
    if phase not in VALID_PHASES:
        raise ValueError("phase must be 'waxing' or 'waning'.")
    if not isinstance(weekday, int) or isinstance(weekday, bool) or weekday < 0 or weekday > 6:
        raise ValueError("weekday must be an integer between 0 (Sun) and 6 (Sat).")
    data = load_dataset()
    return str(data["paduBirdByWeekday"][phase][weekday])


def compute_equal_spans(start_ms: int, end_ms: int, count: int = 5) -> List[Dict[str, int]]:
    """Split [start_ms, end_ms] into contiguous integer-ms spans with zero gaps."""
    s = int(start_ms)
    e = int(end_ms)
    if e <= s:
        raise ValueError("Span endMs must be strictly greater than startMs.")
    dur = e - s
    bounds = [s + (dur * i) // count for i in range(count + 1)]
    bounds[-1] = e
    return [{"index": i + 1, "startMs": bounds[i], "endMs": bounds[i + 1]} for i in range(count)]


def _build_half_jamams(
    rows: List[Dict[str, str]],
    start_ms: int,
    end_ms: int,
    selected_bird: str,
) -> List[Dict[str, Any]]:
    spans = compute_equal_spans(start_ms, end_ms, 5)
    result: List[Dict[str, Any]] = []
    for i, span in enumerate(spans):
        activities = {bird: str(rows[i][bird]) for bird in BIRDS}
        result.append(
            {
                "index": i + 1,
                "startMs": span["startMs"],
                "endMs": span["endMs"],
                "activities": activities,
                "selectedActivity": activities[selected_bird],
            }
        )
    return result


def get_meta() -> Dict[str, Any]:
    data = load_dataset()
    return {
        "schemaVersion": data["schemaVersion"],
        "id": data["id"],
        "source": data["source"],
        "scope": data["scope"],
        "birdOrder": list(BIRDS),
        "activityOrder": list(ACTIVITIES),
        "birdLabels": data["birdLabels"],
        "activityLabels": data["activityLabels"],
        "birthStarGroups": data["birthStarGroups"],
        "nameVowelWaxing": data["nameVowelWaxing"],
        "paduBirdByWeekday": data["paduBirdByWeekday"],
        "weekdayConvention": data["weekdayConvention"],
        "timeConvention": data["timeConvention"],
        "validation": data["validation"],
    }


def get_schedule(
    phase: str,
    weekday: int,
    rise_ms: int,
    set_ms: int,
    next_rise_ms: int,
    bird: Optional[str] = None,
    star_index1: Optional[int] = None,
) -> Dict[str, Any]:
    """Compute the 5-bird day and night main jamam schedule."""
    if phase not in VALID_PHASES:
        raise ValueError("phase must be 'waxing' or 'waning'.")
    if not isinstance(weekday, int) or isinstance(weekday, bool) or weekday < 0 or weekday > 6:
        raise ValueError("weekday must be an integer between 0 (Sun) and 6 (Sat).")
    r_ms = int(rise_ms)
    s_ms = int(set_ms)
    n_ms = int(next_rise_ms)
    if not (r_ms < s_ms < n_ms):
        raise ValueError("Expected strictly increasing riseMs < setMs < nextRiseMs.")

    resolved_star: Optional[int] = None
    if star_index1 is not None:
        selected_bird = bird_for_star_index(star_index1)
        resolved_star = star_index1
    elif bird is not None:
        if bird not in BIRDS:
            raise ValueError(f"bird must be one of {', '.join(BIRDS)}.")
        selected_bird = bird
    else:
        selected_bird = "vulture"

    data = load_dataset()
    day_key = "waxingDay" if phase == "waxing" else "waningDay"
    night_key = "waxingNight" if phase == "waxing" else "waningNight"

    day_entry = next(row for row in data["schedule"][day_key] if row["weekday"] == weekday)
    night_entry = next(row for row in data["schedule"][night_key] if row["weekday"] == weekday)
    padu_bird = get_padu_bird(phase, weekday)

    return {
        "schemaVersion": data["schemaVersion"],
        "id": data["id"],
        "phase": phase,
        "phaseLabelTa": PHASE_LABELS_TA[phase],
        "weekday": weekday,
        "weekdayLabelTa": WEEKDAY_LABELS_TA[weekday],
        "riseMs": r_ms,
        "setMs": s_ms,
        "nextRiseMs": n_ms,
        "selectedBird": selected_bird,
        "selectedBirdLabelTa": data["birdLabels"][selected_bird],
        "selectedStarIndex1": resolved_star,
        "paduBird": padu_bird,
        "paduBirdLabelTa": data["birdLabels"][padu_bird],
        "birdOrder": list(BIRDS),
        "birdLabels": data["birdLabels"],
        "activityLabels": data["activityLabels"],
        "dayJamams": _build_half_jamams(day_entry["jamam"], r_ms, s_ms, selected_bird),
        "nightJamams": _build_half_jamams(night_entry["jamam"], s_ms, n_ms, selected_bird),
        "source": data["source"],
        "scope": data["scope"],
        "validation": data["validation"],
    }
