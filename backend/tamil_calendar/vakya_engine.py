"""Clean-room pure-stdlib Python port of the Vākyakaraṇa (1962) + Mānyādi engine.

Matches src/calendar/vakya.ts verbatim:
 - Rational Meṣa ahargaṇa + 37-point Bhūpādi linear correction
 - 12,372 / 3,031 / 248-day cycle reduction + 248 Vararuci Candravākyas
 - Truncated-toward-zero vināḍi correction + 12-month Mānyādi correction
 - Within-day linear interpolation anchored at Ujjain mean sunrise (06:26:52 IST)
 - Canonical UTC limb-transition events cached per integer Kali day (0 ms drift)
 - Traditional nāḻigai:vināḍi formatting & secondary Pambu printed-clock helper
"""

from __future__ import annotations

import math
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from typing import Any, Callable, Dict, List, Tuple

from .vakya_tables import (
    BHUPADI_MINUTES,
    CANDRAVAKYA_RDM,
    MANYADI_INGRESS_ARCMIN,
    MOON_CYCLE_1_ARCSEC,
    MOON_CYCLE_1_DAYS,
    MOON_CYCLE_2_ARCSEC,
    MOON_CYCLE_2_DAYS,
    MOON_CYCLE_2_VINADIS,
    MOON_CYCLE_3_ARCSEC,
    MOON_CYCLE_3_DAYS,
    MOON_CYCLE_3_VINADIS,
    MOON_DAILY_MOTION_BASE_ARCSEC,
    MOON_DHRUVA_ARCSEC,
    MOON_SODHYA_KALI_DAY,
    SOLAR_AHARGANA_DEN,
    SOLAR_AHARGANA_NUM,
    SOLAR_AHARGANA_SUB,
    UJJAIN_MEAN_SUNRISE_UTC_MS,
    VAKYA_KALI_REF_DAY,
    VAKYA_KALI_REF_UTC_DAY,
)

DAY_MS = 86_400_000
FULL_CIRCLE_ARCSEC = 360 * 3600
FULL_CIRCLE_DEG = 360.0


def _round_half_up(x: float) -> int:
    """Match JS Math.round for non-negative and negative values."""
    return math.floor(x + 0.5)


def _wrap_arcsec(x: float) -> float:
    return x % FULL_CIRCLE_ARCSEC


def _wrap_deg(x: float) -> float:
    return x % FULL_CIRCLE_DEG


def _divmod_floor(n: int, d: int) -> Tuple[int, int]:
    return divmod(n, d)


def kali_day_from_date(d: date) -> int:
    utc_day = int(datetime(d.year, d.month, d.day, tzinfo=timezone.utc).timestamp() // 86400)
    return VAKYA_KALI_REF_DAY + (utc_day - VAKYA_KALI_REF_UTC_DAY)


def kali_day_from_iso(iso: str) -> int:
    return kali_day_from_date(date.fromisoformat(iso))


def plain_date_from_kali_day(kali_day_int: int) -> date:
    utc_day = VAKYA_KALI_REF_UTC_DAY + (kali_day_int - VAKYA_KALI_REF_DAY)
    return datetime.fromtimestamp(utc_day * 86400, tz=timezone.utc).date()


def utc_ms_to_kali_day_frac(ms: float) -> float:
    ref_ms = VAKYA_KALI_REF_UTC_DAY * DAY_MS + UJJAIN_MEAN_SUNRISE_UTC_MS
    return VAKYA_KALI_REF_DAY + (ms - ref_ms) / DAY_MS


def kali_day_frac_to_utc_ms(kali_frac: float) -> float:
    ref_ms = VAKYA_KALI_REF_UTC_DAY * DAY_MS + UJJAIN_MEAN_SUNRISE_UTC_MS
    return ref_ms + (kali_frac - VAKYA_KALI_REF_DAY) * DAY_MS


def vakya_anchor_ms_for_kali_day(kali_day_int: int) -> int:
    return int(round(kali_day_frac_to_utc_ms(kali_day_int)))


def format_nazhigai_vinadi(event_ms: float, anchor_ms: float) -> str:
    raw_sec = (event_ms - anchor_ms) / 1000.0
    sign = "-" if raw_sec < 0 else ""
    total_vinadis = _round_half_up(abs(raw_sec) / 24.0)
    nazhigai, vinadi = divmod(total_vinadis, 60)
    return f"{sign}{nazhigai:02d}:{vinadi:02d}"


def nazhigai_vinadi_to_pambu_clock(nazhigai: int, vinadi: int) -> Dict[str, Any]:
    """Secondary Pambu printed-clock convention: 06:00 + N×24m + V×24s with day rollover."""
    total_vinadis = nazhigai * 60 + vinadi
    total_minutes_from_midnight = _round_half_up(6 * 60 + (total_vinadis * 24) / 60.0)
    day_offset, min_of_day = _divmod_floor(total_minutes_from_midnight, 1440)
    hh, mm = divmod(min_of_day, 60)
    t = f"{hh:02d}:{mm:02d}"
    if day_offset == 0:
        suffix = ""
    elif day_offset > 0:
        suffix = f" (+{day_offset} நாள்)"
    else:
        suffix = f" ({day_offset} நாள்)"
    return {"time": t, "dayOffset": day_offset, "label": t + suffix}


def format_pambu_printed_clock(event_ms: float, source_anchor_ms: float) -> Dict[str, Any]:
    total_vinadis = _round_half_up((event_ms - source_anchor_ms) / 24_000.0)
    nazhigai, vinadi = _divmod_floor(total_vinadis, 60)
    nv = f"{nazhigai:02d}:{vinadi:02d}"
    pambu = nazhigai_vinadi_to_pambu_clock(nazhigai, vinadi)
    return {"nazhigaiVinadi": nv, **pambu}


def mesha_ahargana_exact(kali_year: int) -> Dict[str, Any]:
    den = SOLAR_AHARGANA_DEN
    total_num = (
        365 * kali_year * den
        + kali_year * (den // 4)
        + (SOLAR_AHARGANA_NUM * kali_year - SOLAR_AHARGANA_SUB)
    )
    int_day, rem_num = _divmod_floor(total_num, den)
    total_vinadis = (rem_num * 3600 + den // 2) // den
    nadi, vinadi = _divmod_floor(total_vinadis, 60)
    return {
        "intDay": int_day,
        "remNum": rem_num,
        "den": den,
        "nadi": nadi,
        "vinadi": vinadi,
        "value": int_day + rem_num / den,
    }


def _mesha_ahargana_value(kali_year: int) -> float:
    return (
        365 * kali_year
        + kali_year / 4.0
        + (SOLAR_AHARGANA_NUM * kali_year - SOLAR_AHARGANA_SUB) / SOLAR_AHARGANA_DEN
    )


def vakya_true_sun_from_mesha_elapsed(days: int, nadis: int, vinadis: int) -> Dict[str, int]:
    approx_arcsec = days * 3600 + nadis * 60 + vinadis
    elapsed_days = days + (nadis * 60 + vinadis) / 3600.0
    seg = elapsed_days / 10.0
    i0 = min(37, max(0, math.floor(seg)))
    frac = 0.0 if i0 >= 37 else seg - i0
    c0 = BHUPADI_MINUTES[i0] * 60
    c1 = c0 if i0 >= 37 else BHUPADI_MINUTES[i0 + 1] * 60
    correction_arcsec = _round_half_up(c0 + (c1 - c0) * frac)
    return {
        "approxArcsec": approx_arcsec,
        "correctionArcsec": correction_arcsec,
        "trueArcsec": int(_wrap_arcsec(approx_arcsec - correction_arcsec)),
    }


def vakya_true_sun_arcsec(kali_day_frac: float) -> float:
    ky = math.floor(kali_day_frac / 365.2586805556) + 1
    while _mesha_ahargana_value(ky) > kali_day_frac:
        ky -= 1
    while _mesha_ahargana_value(ky + 1) <= kali_day_frac:
        ky += 1
    elapsed = kali_day_frac - _mesha_ahargana_value(ky)
    seg = elapsed / 10.0
    i0 = min(37, max(0, math.floor(seg)))
    frac = 0.0 if i0 >= 37 else seg - i0
    corr_min = (
        BHUPADI_MINUTES[37]
        if i0 >= 37
        else BHUPADI_MINUTES[i0] + (BHUPADI_MINUTES[i0 + 1] - BHUPADI_MINUTES[i0]) * frac
    )
    return _wrap_arcsec((elapsed - corr_min / 60.0) * 3600.0)


def _moon_uncorrected(kali_day_int: int) -> Tuple[int, int, int, int, int]:
    e = kali_day_int - MOON_SODHYA_KALI_DAY
    if e < 0:
        raise ValueError(f"Kali day {kali_day_int} precedes supported Vakya epoch {MOON_SODHYA_KALI_DAY}")
    q1, r1 = _divmod_floor(e, MOON_CYCLE_1_DAYS)
    q2, r2 = _divmod_floor(r1, MOON_CYCLE_2_DAYS)
    q3, r3 = _divmod_floor(r2, MOON_CYCLE_3_DAYS)
    row = MOON_CYCLE_3_DAYS if r3 == 0 else r3
    q3_eff = q3 - 1 if r3 == 0 else q3
    rr, dd, mm = CANDRAVAKYA_RDM[row - 1]
    tbl_arcsec = (rr * 30 + dd) * 3600 + mm * 60
    raw = (
        q1 * MOON_CYCLE_1_ARCSEC
        + q2 * MOON_CYCLE_2_ARCSEC
        + q3_eff * MOON_CYCLE_3_ARCSEC
        + MOON_DHRUVA_ARCSEC
        + tbl_arcsec
    )
    return int(_wrap_arcsec(raw)), q1, q2, q3, row


def vakya_true_moon_raw_details(kali_day_int: int) -> Dict[str, int]:
    cur_arcsec, q1, q2, q3, row = _moon_uncorrected(kali_day_int)
    prev_arcsec, *_ = _moon_uncorrected(kali_day_int - 1)
    daily_motion_arcsec = int(_wrap_arcsec(cur_arcsec - prev_arcsec))
    vinadi_adjustment = MOON_CYCLE_3_VINADIS * q3 - MOON_CYCLE_2_VINADIS * q2
    # Truncate toward zero to match JS Math.trunc identically
    correction_arcsec = int(
        ((daily_motion_arcsec - MOON_DAILY_MOTION_BASE_ARCSEC) * vinadi_adjustment) / 3600
    )
    return {
        "kaliDay": kali_day_int,
        "q1": q1,
        "q2": q2,
        "q3": q3,
        "row": row,
        "uncorrectedArcsec": cur_arcsec,
        "dailyMotionArcsec": daily_motion_arcsec,
        "vinadiAdjustment": vinadi_adjustment,
        "correctionArcsec": correction_arcsec,
        "trueArcsec": int(_wrap_arcsec(cur_arcsec + correction_arcsec)),
    }


def vakya_manyadi_arcsec(sun_deg: float) -> float:
    s = _wrap_deg(sun_deg)
    idx = int(math.floor(s / 30.0)) % 12
    next_idx = (idx + 1) % 12
    frac = (s - idx * 30.0) / 30.0
    arcmin = (
        MANYADI_INGRESS_ARCMIN[idx]
        + (MANYADI_INGRESS_ARCMIN[next_idx] - MANYADI_INGRESS_ARCMIN[idx]) * frac
    )
    return arcmin * 60.0


@lru_cache(maxsize=4096)
def _get_integer_day_positions(kali_day_int: int) -> Tuple[float, int, float, float]:
    sun_arcsec = vakya_true_sun_arcsec(float(kali_day_int))
    moon_raw = vakya_true_moon_raw_details(kali_day_int)["trueArcsec"]
    manyadi = vakya_manyadi_arcsec(sun_arcsec / 3600.0)
    moon_manyadi = _wrap_arcsec(moon_raw + manyadi)
    return sun_arcsec, moon_raw, moon_manyadi, manyadi


def vakya_sun_moon_at_ms(ms: float) -> Dict[str, float]:
    kali_frac = utc_ms_to_kali_day_frac(ms)
    kd = math.floor(kali_frac)
    frac = kali_frac - kd
    p0 = _get_integer_day_positions(kd)
    p1 = _get_integer_day_positions(kd + 1)
    d_sun = _wrap_arcsec(p1[0] - p0[0])
    d_moon_raw = _wrap_arcsec(p1[1] - p0[1])
    d_moon = _wrap_arcsec(p1[2] - p0[2])
    sun_arcsec = _wrap_arcsec(p0[0] + d_sun * frac)
    moon_raw_arcsec = _wrap_arcsec(p0[1] + d_moon_raw * frac)
    moon_arcsec = _wrap_arcsec(p0[2] + d_moon * frac)
    return {
        "sunDeg": sun_arcsec / 3600.0,
        "moonDeg": moon_arcsec / 3600.0,
        "moonRawDeg": moon_raw_arcsec / 3600.0,
        "manyadiArcmin": (p0[3] + (p1[3] - p0[3]) * frac) / 60.0,
        "kaliFrac": kali_frac,
    }


def vakya_solar_sign_at_ms(ms: float) -> int:
    return int(math.floor(vakya_sun_moon_at_ms(ms)["sunDeg"] / 30.0)) % 12


def vakya_limb_indices_at_ms(ms: float) -> List[int]:
    pos = vakya_sun_moon_at_ms(ms)
    s = pos["sunDeg"]
    m = pos["moonDeg"]
    phase = _wrap_deg(m - s)
    return [
        int(math.floor(phase / 12.0)) % 30,
        int(math.floor((m * 27.0) / 360.0)) % 27,
        int(math.floor((m * 108.0) / 360.0)) % 108,
        int(math.floor((_wrap_deg(m + s) * 27.0) / 360.0)) % 27,
        int(math.floor(phase / 6.0)) % 60,
    ]


@lru_cache(maxsize=2048)
def get_canonical_kali_day_transitions(kali_day_int: int) -> Tuple[Tuple[Dict[str, int], ...], ...]:
    """Canonical UTC transitions on integer Kali day [K, K+1), 0 ms cross-city delta."""
    t0 = vakya_anchor_ms_for_kali_day(kali_day_int)
    p0 = _get_integer_day_positions(kali_day_int)
    p1 = _get_integer_day_positions(kali_day_int + 1)

    s0 = p0[0] / 3600.0
    ds = _wrap_arcsec(p1[0] - p0[0]) / 3600.0
    m0 = p0[2] / 3600.0
    dm = _wrap_arcsec(p1[2] - p0[2]) / 3600.0

    configs = (
        (_wrap_deg(m0 - s0), dm - ds, 12.0, 30),
        (_wrap_deg(m0), dm, 360.0 / 27.0, 27),
        (_wrap_deg(m0), dm, 360.0 / 108.0, 108),
        (_wrap_deg(m0 + s0), dm + ds, 360.0 / 27.0, 27),
        (_wrap_deg(m0 - s0), dm - ds, 6.0, 60),
    )

    per_limb: List[Tuple[Dict[str, int], ...]] = []
    for start, delta, step, mod in configs:
        if delta <= 0:
            per_limb.append(())
            continue
        end_val = start + delta
        first_k = math.floor(start / step) + 1
        last_k = math.floor(end_val / step)
        events: List[Dict[str, int]] = []
        for kk in range(first_k, last_k + 1):
            frac = (kk * step - start) / delta
            if frac <= 0.0 or frac > 1.0:
                continue
            at = _round_half_up((t0 + frac * DAY_MS) / 1000.0) * 1000
            events.append({
                "at": at,
                "index": kk % mod,
                "sourceKaliDay": kali_day_int,
            })
        per_limb.append(tuple(events))
    return tuple(per_limb)


def crossing(lo: int, hi: int, index_fn: Callable[[int], int]) -> int:
    before = index_fn(lo)
    while hi - lo > 1000:
        mid = (lo + hi) // 2
        if index_fn(mid) == before:
            lo = mid
        else:
            hi = mid
    return hi


def vakya_events_in_window(rise: int, next_rise: int) -> List[List[Dict[str, int]]]:
    k_start = math.floor(utc_ms_to_kali_day_frac(rise)) - 1
    k_end = math.floor(utc_ms_to_kali_day_frac(next_rise)) + 1
    events: List[List[Dict[str, int]]] = [[] for _ in range(5)]
    for kd in range(k_start, k_end + 1):
        if kd <= MOON_SODHYA_KALI_DAY:
            continue
        day_tx = get_canonical_kali_day_transitions(kd)
        for k in range(5):
            for ev in day_tx[k]:
                if rise < ev["at"] < next_rise:
                    events[k].append(dict(ev))
    for k in range(5):
        events[k].sort(key=lambda e: e["at"])
    return events


def vakya_tamil_month(
    d: date,
    sunset_ms: int,
    date_at_ms: Callable[[int], date],
    sunset_of_date: Callable[[date], int],
) -> Dict[str, Any]:
    index = vakya_solar_sign_at_ms(sunset_ms)
    lo = sunset_ms
    hi = sunset_ms
    while vakya_solar_sign_at_ms(lo) == index:
        lo -= DAY_MS
    while vakya_solar_sign_at_ms(hi) == index:
        hi += DAY_MS

    def ingress_date(ms: int) -> date:
        civil = date_at_ms(ms)
        return civil if ms <= sunset_of_date(civil) else civil + timedelta(days=1)

    start = ingress_date(crossing(lo, lo + DAY_MS, vakya_solar_sign_at_ms))
    next_start = ingress_date(crossing(hi - DAY_MS, hi, vakya_solar_sign_at_ms))
    year = d.year - (1 if (d.month <= 4 and index >= 8) else 0)
    from .constants import CYCLE_YEARS

    return {
        "index": index,
        "start": start.isoformat(),
        "next": next_start.isoformat(),
        "day": (d - start).days + 1,
        "cycleStartYear": year,
        "year": CYCLE_YEARS[(year - 1987) % 60],
    }
