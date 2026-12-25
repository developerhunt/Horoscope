"""Pure-stdlib Tamil Calendar extras, windows, and Dharmasindhu ritual rules.

Clean-room Python parity port of src/calendar/observances.ts and the pure
rule helpers in src/calendar/solarLunar.ts (zero external dependencies).
"""

from __future__ import annotations

import math
from datetime import date, datetime, timedelta, timezone
from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple
from zoneinfo import ZoneInfo

from .constants import (
    CHALDEAN_ORDER,
    GOWRI_DAY_SEQUENCES,
    GOWRI_META,
    GOWRI_NIGHT_SEQUENCES,
    GRID_SYMBOL_PRIORITY,
    KEEL_NOKKU_STARS,
    MEL_NOKKU_STARS,
    PRADOSHA_WEEKDAY_NAMES,
    RASI_NAMES_TAMIL,
    SOOLAM_TABLE,
    WEEKDAY_HORA_START_INDEX,
)


def sunday_zero_weekday(d: date) -> int:
    """Convert Python Monday=0..Sunday=6 weekday to JS/Temporal Sunday=0..Saturday=6."""
    return (d.weekday() + 1) % 7


def format_short_clock(ms: int, zone: str) -> str:
    """Format UTC epoch ms as HH:MM in IANA zone."""
    dt = datetime.fromtimestamp(ms / 1000.0, tz=ZoneInfo(zone))
    return dt.strftime("%H:%M")


def format_clock_rounded(ms: int, base_date: date, zone: str) -> str:
    """Format UTC epoch ms rounded half-up to nearest minute with (+1 நாள்) rollover."""
    rounded_ms = math.floor(ms / 60000.0 + 0.5) * 60000
    dt = datetime.fromtimestamp(rounded_ms / 1000.0, tz=ZoneInfo(zone))
    t = dt.strftime("%H:%M")
    return t if dt.date() == base_date else f"{t} (+1 நாள்)"


def ayanam_for_month(tamil_month_index: int) -> Dict[str, str]:
    is_uttar = tamil_month_index >= 9 or tamil_month_index <= 2
    if is_uttar:
        return {"key": "uttarayana", "labelTamil": "உத்தராயணம்", "labelEnglish": "Uttarayana"}
    return {"key": "dakshinayana", "labelTamil": "தக்ஷிணாயணம்", "labelEnglish": "Dakshinayana"}


def soolam_for_weekday(sun_zero_wd: int) -> Dict[str, str]:
    return dict(SOOLAM_TABLE[sun_zero_wd % 7])


def nokku_for_star(star_index: int) -> Dict[str, str]:
    s = star_index % 27
    if s in MEL_NOKKU_STARS:
        return {
            "key": "mel",
            "labelTamil": "மேல் நோக்கு நாள்",
            "summaryTamil": "மேல்நோக்கிய பணிகள், கட்டுமானம், மரக்கன்று நடுதல் (பாரம்பரியக் குறிப்பு)",
        }
    if s in KEEL_NOKKU_STARS:
        return {
            "key": "keel",
            "labelTamil": "கீழ் நோக்கு நாள்",
            "summaryTamil": "கிணறு/ஆழ்துளை, பூமி தோண்டுதல், கிழங்கு பயிர் (பாரம்பரியக் குறிப்பு)",
        }
    return {
        "key": "sama",
        "labelTamil": "சம நோக்கு நாள்",
        "summaryTamil": "வாகனம் வாங்குதல், சமதளப் பணி, உழவு (பாரம்பரியக் குறிப்பு)",
    }


def build_day_windows(sun_zero_wd: int, rise: int, set_ms: int) -> List[Dict[str, Any]]:
    wd = sun_zero_wd % 7
    specs = (
        ("ராகு காலம்", (8, 2, 7, 5, 6, 4, 3)[wd]),
        ("எமகண்டம்", (5, 4, 3, 2, 1, 7, 6)[wd]),
        ("குளிகை", (7, 6, 5, 4, 3, 2, 1)[wd]),
    )
    day_len = set_ms - rise
    return [
        {
            "name": name,
            "start": rise + (day_len * (part - 1)) / 8.0,
            "end": rise + (day_len * part) / 8.0,
        }
        for name, part in specs
    ]


def _overlaps(a_start: float, a_end: float, b_start: float, b_end: float) -> bool:
    return min(a_end, b_end) - max(a_start, b_start) > 1000.0


def gowri_schedule(
    sun_zero_wd: int,
    rise: float,
    set_ms: float,
    next_rise: float,
    avoid_windows: Sequence[Dict[str, Any]],
) -> Dict[str, List[Dict[str, Any]]]:
    wd = sun_zero_wd % 7

    def build(seq: Tuple[str, ...], start_ms: float, end_ms: float, check_avoid: bool) -> List[Dict[str, Any]]:
        slots: List[Dict[str, Any]] = []
        span = end_ms - start_ms
        for idx, key in enumerate(seq):
            s = start_ms + (span * idx) / 8.0
            e = start_ms + (span * (idx + 1)) / 8.0
            meta = GOWRI_META[key]
            conflict = None
            if check_avoid:
                for w in avoid_windows:
                    if _overlaps(s, e, w["start"], w["end"]):
                        conflict = w["name"]
                        break
            slots.append({
                "part": idx + 1,
                "key": key,
                "labelTamil": meta["labelTamil"],
                "noteTamil": meta["noteTamil"],
                "auspicious": meta["auspicious"],
                "start": s,
                "end": e,
                "overlapsRahuOrYama": conflict is not None,
                "conflictName": conflict,
            })
        return slots

    day = build(GOWRI_DAY_SEQUENCES[wd], rise, set_ms, True)
    night = build(GOWRI_NIGHT_SEQUENCES[wd], set_ms, next_rise, False)
    nalla_neram = [s for s in day if s["auspicious"] and not s["overlapsRahuOrYama"]]
    return {"day": day, "night": night, "nallaNeram": nalla_neram}


def planetary_horai(
    sun_zero_wd: int,
    rise: float,
    set_ms: float,
    next_rise: float,
) -> List[Dict[str, Any]]:
    wd = sun_zero_wd % 7
    start_idx = WEEKDAY_HORA_START_INDEX[wd]
    slots: List[Dict[str, Any]] = []
    day_len = set_ms - rise
    night_len = next_rise - set_ms
    for i in range(12):
        slots.append({
            "hour": i + 1,
            "period": "day",
            "lord": CHALDEAN_ORDER[(start_idx + i) % 7],
            "start": rise + (day_len * i) / 12.0,
            "end": rise + (day_len * (i + 1)) / 12.0,
        })
    for i in range(12):
        slots.append({
            "hour": i + 13,
            "period": "night",
            "lord": CHALDEAN_ORDER[(start_idx + 12 + i) % 7],
            "start": set_ms + (night_len * i) / 12.0,
            "end": set_ms + (night_len * (i + 1)) / 12.0,
        })
    return slots


def affected_rasi_for_moon_sign(moon_sign_index: int) -> int:
    return (moon_sign_index - 7) % 12


def chandrashtamam_windows(
    rise: float,
    next_rise: float,
    initial_pada: int,
    pada_events: Sequence[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    segments: List[Dict[str, Any]] = []
    current_sign = (initial_pada // 9) % 12
    seg_start = rise
    for ev in pada_events:
        sign = (ev["index"] // 9) % 12
        if sign != current_sign:
            affected = affected_rasi_for_moon_sign(current_sign)
            segments.append({
                "moonSignIndex": current_sign,
                "moonSignTamil": RASI_NAMES_TAMIL[current_sign],
                "affectedRasiIndex": affected,
                "affectedRasiTamil": RASI_NAMES_TAMIL[affected],
                "start": seg_start,
                "end": ev["at"],
            })
            current_sign = sign
            seg_start = ev["at"]
    affected = affected_rasi_for_moon_sign(current_sign)
    segments.append({
        "moonSignIndex": current_sign,
        "moonSignTamil": RASI_NAMES_TAMIL[current_sign],
        "affectedRasiIndex": affected,
        "affectedRasiTamil": RASI_NAMES_TAMIL[affected],
        "start": seg_start,
        "end": next_rise,
    })
    return segments


def limb_at(timeline: Dict[str, Any], at_ms: float) -> int:
    val = timeline["initial"]
    for ev in timeline["events"]:
        if ev["at"] <= at_ms:
            val = ev["index"]
        else:
            break
    return val


def chandrashtamam_for_timeline(
    timeline: Dict[str, Any],
    rise: float,
    next_rise: float,
) -> List[Dict[str, Any]]:
    initial_pada = limb_at(timeline, rise)
    in_window = [ev for ev in timeline["events"] if rise < ev["at"] < next_rise]
    return chandrashtamam_windows(rise, next_rise, initial_pada, in_window)


def limb_overlaps(timeline: Dict[str, Any], target_index: int, win_start: float, win_end: float) -> bool:
    if limb_at(timeline, win_start) == target_index:
        return True
    return any(
        ev["index"] == target_index and win_start < ev["at"] < win_end
        for ev in timeline["events"]
    )


def limb_starts_in(timeline: Dict[str, Any], target_index: int, win_start: float, win_end: float) -> bool:
    return any(
        ev["index"] == target_index and win_start <= ev["at"] <= win_end
        for ev in timeline["events"]
    )


def limb_end_time_in(
    timeline: Dict[str, Any],
    target_index: int,
    win_start: float,
    win_end: float,
) -> Optional[int]:
    events = timeline["events"]
    for i, ev in enumerate(events):
        if ev["at"] <= win_start or ev["at"] > win_end:
            continue
        prev_val = timeline["initial"] if i == 0 else events[i - 1]["index"]
        if prev_val == target_index:
            return ev["at"]
    return None


def make_ritual_state(
    iso: str,
    tamil_index: int,
    tamil_day: int,
    rise: float,
    set_ms: float,
    next_rise: float,
    day_moonrise: Optional[float],
    tithi_tl: Dict[str, Any],
    star_tl: Dict[str, Any],
) -> Dict[str, Any]:
    day_len = set_ms - rise
    madhyahna = rise + day_len * 0.5
    madhyahna_start = rise + day_len * 0.4
    madhyahna_end = rise + day_len * 0.6
    aparahna = rise + day_len * 0.65
    pradosha_end = set_ms + 144 * 60000
    nishita_mid = (set_ms + next_rise) / 2.0
    return {
        "iso": iso,
        "sr": rise,
        "ss": set_ms,
        "nsr": next_rise,
        "madhyahna": madhyahna,
        "madhyahnaStart": madhyahna_start,
        "madhyahnaEnd": madhyahna_end,
        "aparahna": aparahna,
        "pradoshaEnd": pradosha_end,
        "nishitaMid": nishita_mid,
        "dayMoonrise": day_moonrise,
        "tithiTL": tithi_tl,
        "starTL": star_tl,
        "tSR": limb_at(tithi_tl, rise),
        "tMadhya": limb_at(tithi_tl, madhyahna),
        "tApara": limb_at(tithi_tl, aparahna),
        "tSS": limb_at(tithi_tl, set_ms),
        "tNishita": limb_at(tithi_tl, nishita_mid),
        "sSR": limb_at(star_tl, rise),
        "sMadhya": limb_at(star_tl, madhyahna),
        "sSS": limb_at(star_tl, set_ms),
        "tamilIndex": tamil_index,
        "tamilDay": tamil_day,
    }


def _is_skanda_sashti_day(state: Dict[str, Any], prev_state: Optional[Dict[str, Any]]) -> Tuple[bool, str]:
    if limb_starts_in(state["tithiTL"], 5, state["sr"], state["ss"]):
        return True, "தர்மசிந்து விதி: பகல் நேரத்தில் வளர்பிறை பஞ்சமி–சஷ்டி சேர்க்கை"
    if state["tSR"] == 5:
        prev_had = prev_state is not None and limb_starts_in(
            prev_state["tithiTL"], 5, prev_state["sr"], prev_state["ss"]
        )
        if not prev_had:
            return True, "வளர்பிறை சஷ்டி சூரிய உதய வியாபினி"
    return False, ""


def _is_pradosham_day(state: Dict[str, Any], prev_state: Optional[Dict[str, Any]]) -> Tuple[Optional[str], str]:
    def check(s: Dict[str, Any], t: int) -> bool:
        return limb_overlaps(s["tithiTL"], t, s["ss"], s["pradoshaEnd"])

    for idx, paksha in ((12, "shukla"), (27, "krishna")):
        if check(state, idx):
            if prev_state and check(prev_state, idx):
                continue
            return paksha, "சூரிய மறைவு முதல் 2 மணி 24 நிமிடம் (பிரதோஷ காலம்) திரயோதசி வியாபினி"
    return None, ""


def _is_pournami_vrat_day(
    state: Dict[str, Any],
    prev_state: Optional[Dict[str, Any]],
    next_state: Optional[Dict[str, Any]],
) -> bool:
    if state["tSS"] == 14:
        if next_state and next_state["tSS"] == 14 and next_state["tSR"] == 14:
            return False
        return True
    if state["tMadhya"] == 14:
        return not (prev_state and prev_state["tSS"] == 14)
    return False


def _is_ekadashi_day(
    state: Dict[str, Any],
    prev_state: Optional[Dict[str, Any]],
    next_state: Optional[Dict[str, Any]],
) -> Tuple[Optional[int], str, bool]:
    for idx in (10, 25):
        dashami = idx - 1
        arunodaya = state["sr"] - 96 * 60000
        is_dashami_viddha = limb_at(state["tithiTL"], arunodaya) == dashami
        if state["tSR"] == idx:
            today_end = limb_end_time_in(state["tithiTL"], idx, state["sr"], state["nsr"])
            prev_picked = (
                prev_state is not None
                and prev_state["tMadhya"] == idx
                and today_end is not None
                and (today_end - state["sr"]) < 3 * 3600000
            )
            if not prev_picked:
                return idx, "உதய வியாபினி ஏகாதசி (ஸ்மார்த்த முறை)", is_dashami_viddha
        elif state["tMadhya"] == idx and next_state is not None:
            if next_state["tSR"] != idx:
                return idx, "க்ஷய ஏகாதசி (இரு உதயங்களுக்கு இடையில் முழுமையாக அமைவது)", False
            next_end = limb_end_time_in(next_state["tithiTL"], idx, next_state["sr"], next_state["nsr"])
            if next_end is not None and (next_end - next_state["sr"]) < 3 * 3600000:
                return idx, "ஸ்மார்த்த முறை: பெரும்பகுதி ஏகாதசி இன்று (வைணவ முறை மறுநாள் பார்க்கவும்)", True
    return None, "", False


def evaluate_day_observances_with(
    iso: str,
    zone: str,
    load_state: Callable[[str], Optional[Dict[str, Any]]],
) -> List[Dict[str, str]]:
    """Evaluate all 14 Dharmasindhu ritual-vs-astro observance rules cleanly."""
    state = load_state(iso)
    if state is None:
        return []
    d = date.fromisoformat(iso)
    prev_state = load_state((d - timedelta(days=1)).isoformat())
    next_state = load_state((d + timedelta(days=1)).isoformat())

    out: List[Dict[str, str]] = []
    t_idx = state["tamilIndex"]
    t_day = state["tamilDay"]

    # 1. Solar & civil markers
    if t_idx == 0 and t_day == 1:
        out.append({
            "key": "tamil_new_year",
            "labelTamil": "தமிழ் புத்தாண்டு",
            "symbol": "✦",
            "kind": "festival",
            "category": "solar",
            "ruleNoteTamil": "சித்திரை 1 (சூரியப் பெயர்ச்சி)",
        })
    elif t_idx == 9 and t_day == 1:
        out.append({
            "key": "tamil_month_start",
            "labelTamil": "தைப்பொங்கல் · தை 1",
            "symbol": "★",
            "kind": "festival",
            "category": "solar",
            "ruleNoteTamil": "மகர சங்கராந்தி / தை மாதப் பிறப்பு",
        })
    elif t_day == 1:
        out.append({
            "key": "tamil_month_start",
            "labelTamil": "மாதப் பிறப்பு",
            "symbol": "★",
            "kind": "solar",
            "category": "solar",
            "ruleNoteTamil": "தமிழ் மாத முதல் நாள் (சூரியப் பெயர்ச்சி)",
        })

    if d.month == 1 and d.day == 1:
        out.append({
            "key": "gregorian_new_year",
            "labelTamil": "ஆங்கிலப் புத்தாண்டு",
            "symbol": "◆",
            "kind": "civil",
            "category": "civil",
            "ruleNoteTamil": "ஜனவரி 1",
        })

    # 2. Amavasai
    if state["tApara"] == 29:
        out.append({
            "key": "amavasai",
            "labelTamil": "அமாவாசை",
            "symbol": "●",
            "kind": "vrat",
            "category": "lunar",
            "ruleNoteTamil": "அபராஹ்ண (பிற்பகல்) வியாபினி அமாவாசை",
        })

    # 3. Pournami Vratam vs astro note
    if _is_pournami_vrat_day(state, prev_state, next_state):
        out.append({
            "key": "pournami_vrat",
            "labelTamil": "பௌர்ணமி விரதம்",
            "symbol": "○",
            "kind": "vrat",
            "category": "lunar",
            "ruleNoteTamil": "மாலை / மத்யாஹ்ன வியாபினி பௌர்ணமி விரத நாள்",
        })
    elif state["tSR"] == 14:
        end_ms = limb_end_time_in(state["tithiTL"], 14, state["sr"], state["nsr"])
        end_str = f" ({format_short_clock(end_ms, zone)} வரை)" if end_ms is not None else ""
        out.append({
            "key": "pournami_astro",
            "labelTamil": f"பௌர்ணமி திதி{end_str}",
            "symbol": "○",
            "kind": "astro",
            "category": "lunar",
            "ruleNoteTamil": "உதயத்தில் உள்ள வானியல் பௌர்ணமி திதி (விரத நாள் முந்தைய தினம்)",
        })

    # 4. Pradosham
    paksha, prad_rule = _is_pradosham_day(state, prev_state)
    if paksha is not None:
        wd_name = PRADOSHA_WEEKDAY_NAMES[sunday_zero_weekday(d)]
        paksha_ta = "வளர்பிறை" if paksha == "shukla" else "தேய்பிறை"
        out.append({
            "key": "pradosham",
            "labelTamil": f"{wd_name} ({paksha_ta})",
            "symbol": "◈",
            "kind": "vrat",
            "category": "lunar",
            "ruleNoteTamil": prad_rule,
        })

    # 5. Ekadashi
    ek_idx, ek_rule, v_note = _is_ekadashi_day(state, prev_state, next_state)
    if ek_idx is not None:
        is_shukla = ek_idx == 10
        is_vaikunta = is_shukla and t_idx == 8
        suffix = " · அருணோதய தசமி குறிப்பு (வைணவ முறை மாறுபடலாம்)" if v_note else ""
        out.append({
            "key": "vaikunta_ekadashi" if is_vaikunta else "ekadashi",
            "labelTamil": (
                "வைகுண்ட ஏகாதசி"
                if is_vaikunta
                else ("ஏகாதசி (வளர்பிறை)" if is_shukla else "ஏகாதசி (தேய்பிறை)")
            ),
            "symbol": "✧",
            "kind": "festival" if is_vaikunta else "vrat",
            "category": "lunar",
            "ruleNoteTamil": ek_rule + suffix,
        })

    # 6. Skanda Sashti (Shukla only)
    sk_match, sk_rule = _is_skanda_sashti_day(state, prev_state)
    if sk_match:
        out.append({
            "key": "skanda_sashti",
            "labelTamil": "கந்த சஷ்டி விரதம்",
            "symbol": "△",
            "kind": "vrat",
            "category": "lunar",
            "ruleNoteTamil": sk_rule,
        })
    elif state["tSR"] == 20:
        out.append({
            "key": "krishna_sashti_astro",
            "labelTamil": "தேய்பிறை சஷ்டி",
            "symbol": "△",
            "kind": "astro",
            "category": "lunar",
            "ruleNoteTamil": "வானியல் திதி குறிப்பு மட்டும் (மாத கந்த சஷ்டி வளர்பிறைக்கு மட்டுமே)",
        })

    # 7. Vinayaka Chaturthi
    if limb_overlaps(state["tithiTL"], 3, state["madhyahnaStart"], state["madhyahnaEnd"]):
        prev_had = prev_state is not None and limb_overlaps(
            prev_state["tithiTL"], 3, prev_state["madhyahnaStart"], prev_state["madhyahnaEnd"]
        )
        if not prev_had:
            out.append({
                "key": "vinayaka_chaturthi",
                "labelTamil": "விநாயகர் சதுர்த்தி",
                "symbol": "◇",
                "kind": "vrat",
                "category": "lunar",
                "ruleNoteTamil": "மத்யாஹ்ன காலம் (பகல் 2/5–3/5 பகுதி) வளர்பிறை சதுர்த்தி வியாபினி",
            })

    # 8. Sankatahara Chaturthi (actual local moonrise)
    if state["dayMoonrise"] is not None and limb_at(state["tithiTL"], state["dayMoonrise"]) == 18:
        mr_str = format_short_clock(int(state["dayMoonrise"]), zone)
        out.append({
            "key": "sankatahara_chaturthi",
            "labelTamil": "சங்கடஹர சதுர்த்தி",
            "symbol": "◇",
            "kind": "vrat",
            "category": "lunar",
            "ruleNoteTamil": f"சந்திரோதய நேரம் ({mr_str}) தேய்பிறை சதுர்த்தி",
        })

    # 9. Masa Shivaratri
    if state["tNishita"] == 28:
        out.append({
            "key": "sivarathiri",
            "labelTamil": "மாத சிவராத்திரி",
            "symbol": "☽",
            "kind": "vrat",
            "category": "lunar",
            "ruleNoteTamil": "நிஷீத காலம் (நள்ளிரவு) தேய்பிறை சதுர்தசி",
        })

    # 10. Masik Karthigai
    if limb_overlaps(state["starTL"], 2, state["ss"], state["pradoshaEnd"]):
        prev_had = prev_state is not None and limb_overlaps(
            prev_state["starTL"], 2, prev_state["ss"], prev_state["pradoshaEnd"]
        )
        if not prev_had:
            out.append({
                "key": "karthigai",
                "labelTamil": "கார்த்திகை தீபம்" if t_idx == 7 else "மாதக் கார்த்திகை விரதம்",
                "symbol": "✶",
                "kind": "festival" if t_idx == 7 else "vrat",
                "category": "star",
                "ruleNoteTamil": "மாலை / பிரதோஷ காலத்தில் கார்த்திகை நட்சத்திரம் வியாபினி",
            })
    elif state["sSR"] == 2:
        end_ms = limb_end_time_in(state["starTL"], 2, state["sr"], state["nsr"])
        end_str = f" ({format_short_clock(end_ms, zone)} வரை)" if end_ms is not None else ""
        out.append({
            "key": "karthigai_astro",
            "labelTamil": f"கார்த்திகை நட்சத்திரம்{end_str}",
            "symbol": "✶",
            "kind": "astro",
            "category": "star",
            "ruleNoteTamil": "உதயத்தில் உள்ள கார்த்திகை நட்சத்திரம் (மாலை விரதம் முந்தைய தினம்)",
        })

    # 11. Thiruvonam Vratam
    is_thiruvonam_vrat = state["sMadhya"] == 21 and not (
        next_state is not None and next_state["sSR"] == 21 and next_state["sMadhya"] == 21
    )
    if is_thiruvonam_vrat:
        out.append({
            "key": "thiruvonam",
            "labelTamil": "திருவோணம் விரதம்",
            "symbol": "✹",
            "kind": "vrat",
            "category": "star",
            "ruleNoteTamil": "மத்யாஹ்ன (நண்பகல்) வியாபினி திருவோணம் நட்சத்திரம்",
        })
    elif state["sSR"] == 21:
        end_ms = limb_end_time_in(state["starTL"], 21, state["sr"], state["nsr"])
        end_str = f" ({format_short_clock(end_ms, zone)} வரை)" if end_ms is not None else ""
        out.append({
            "key": "thiruvonam_astro",
            "labelTamil": f"திருவோணம் நட்சத்திரம்{end_str}",
            "symbol": "✹",
            "kind": "astro",
            "category": "star",
            "ruleNoteTamil": "உதயத்தில் உள்ள திருவோணம் நட்சத்திரம் (நண்பகல் விரதம் முந்தைய தினம்)",
        })

    # 12. Arudra Darisanam
    if t_idx == 8 and state["sSR"] == 5:
        out.append({
            "key": "arudra",
            "labelTamil": "ஆருத்ரா தரிசனம்",
            "symbol": "✺",
            "kind": "festival",
            "category": "star",
            "ruleNoteTamil": "மார்கழி மாத உதய திருவாதிரை நட்சத்திரம்",
        })

    # 13. Thai Poosam
    if t_idx == 9 and (state["sMadhya"] == 7 or state["sSS"] == 7):
        prev_had = (
            prev_state is not None
            and prev_state["tamilIndex"] == 9
            and (prev_state["sMadhya"] == 7 or prev_state["sSS"] == 7)
        )
        if not prev_had:
            out.append({
                "key": "thai_poosam",
                "labelTamil": "தைப்பூசம்",
                "symbol": "✺",
                "kind": "festival",
                "category": "star",
                "ruleNoteTamil": "தை மாத பூச நட்சத்திரம் (நண்பகல் / மாலை வியாபினி)",
            })

    # 14. Astro Ashtami / Navami notes
    if state["tSR"] in (7, 22):
        out.append({
            "key": "ashtami_astro",
            "labelTamil": "அஷ்டமி",
            "symbol": "⑧",
            "kind": "astro",
            "category": "lunar",
            "ruleNoteTamil": "உதய வியாபினி அஷ்டமி திதி",
        })
    if state["tSR"] in (8, 23):
        out.append({
            "key": "navami_astro",
            "labelTamil": "நவமி",
            "symbol": "⑨",
            "kind": "astro",
            "category": "lunar",
            "ruleNoteTamil": "உதய வியாபினி நவமி திதி",
        })

    return out


_PRIORITY_MAP = {k: i for i, k in enumerate(GRID_SYMBOL_PRIORITY)}


def order_distinct_ritual_badges(badges: Sequence[Dict[str, str]]) -> List[Dict[str, str]]:
    seen = set()
    ritual: List[Dict[str, str]] = []
    for b in badges:
        if b["kind"] == "astro" or b["key"] in seen:
            continue
        seen.add(b["key"])
        ritual.append(b)
    ritual.sort(key=lambda b: _PRIORITY_MAP.get(b["key"], len(GRID_SYMBOL_PRIORITY)))
    return ritual


def format_day_grid_aria_label(iso: str, ritual_badges: Sequence[Dict[str, str]]) -> str:
    if not ritual_badges:
        return iso
    return f"{iso} {', '.join(b['labelTamil'] for b in ritual_badges)}"


def format_day_grid_title(ritual_badges: Sequence[Dict[str, str]]) -> Optional[str]:
    if not ritual_badges:
        return None
    return " · ".join(b["labelTamil"] for b in ritual_badges)


def build_month_event_list(month_summaries: Dict[str, Dict[str, Any]]) -> List[Dict[str, Any]]:
    entries: List[Dict[str, Any]] = []
    for iso in sorted(month_summaries.keys()):
        day = month_summaries[iso]
        ritual = day.get("ritualBadges") or order_distinct_ritual_badges(day["badges"])
        for badge in ritual:
            entries.append({"iso": iso, "badge": badge})
    return entries


def utc_midnight_ms(d: date, zone: str) -> int:
    dt = datetime(d.year, d.month, d.day, 0, 0, 0, tzinfo=ZoneInfo(zone))
    return int(dt.astimezone(timezone.utc).timestamp() * 1000)
