"""Skyfield DE421 + Lahiri Drik engine and Vakya rise/set adapter.

Uses the exact Lahiri ayanamsha formula from backend/main.py:get_lahiri_ayanamsa
and reuses the lazily loaded DE421 kernel via an injected provider callback so
the ephemeris is loaded at most once across the FastAPI process.
"""

from __future__ import annotations

import math
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from typing import Any, Callable, Dict, List, Optional, Tuple
from zoneinfo import ZoneInfo

from .constants import (
    CYCLE_YEARS,
    DRIK_METHOD_INFO,
    LIMB_NAMES,
    MAX_ISO,
    MIN_ISO,
    VAKYA_METHOD_INFO,
    limb_label,
)
from .extras import (
    ayanam_for_month,
    build_day_windows,
    build_month_event_list,
    chandrashtamam_for_timeline,
    evaluate_day_observances_with,
    format_clock_rounded,
    gowri_schedule,
    make_ritual_state,
    nokku_for_star,
    order_distinct_ritual_badges,
    planetary_horai,
    soolam_for_weekday,
    sunday_zero_weekday,
    utc_midnight_ms,
)
from .advisory_windows import (
    ADVISORY_FAITH_DISCLAIMER_TA,
    compute_abhijit_muhurtham,
    compute_brahma_muhurtham,
    compute_durmuhurtham,
    compute_thyajyam_windows,
    evaluate_kari_naal,
)
from .muhurtham import (
    AMIRTHADI_SOURCE_URL,
    VIVAHA_REGIONAL_SOURCE_URL,
    VIVAHA_SOURCE_URL,
    build_amirthadi_segments,
    evaluate_vivaha_candidates,
    find_solar_sign_transitions,
    get_festival_references_for_date,
    get_festival_references_for_range,
    get_festival_references_for_year,
    get_tn_holidays_for_date,
    get_tn_holidays_for_range,
    get_tn_holidays_for_year,
)
from .vakya_engine import (
    DAY_MS,
    crossing,
    format_nazhigai_vinadi,
    format_pambu_printed_clock,
    kali_day_from_date,
    plain_date_from_kali_day,
    vakya_anchor_ms_for_kali_day,
    vakya_events_in_window,
    vakya_limb_indices_at_ms,
    vakya_sun_moon_at_ms,
    vakya_tamil_month,
)

def _timeline_value_at(t: int, tl: Dict[str, Any]) -> int:
    val = tl["initial"]
    for ev in tl["events"]:
        if ev["at"] <= t:
            val = ev["index"]
        else:
            break
    return val

SkyfieldProvider = Callable[[], Tuple[Any, Any]]


class EphemerisUnavailableError(RuntimeError):
    """Raised when Skyfield or the DE421 kernel is not available in this runtime."""


def _wrap_deg(x: float) -> float:
    return x % 360.0


def lahiri_ayanamsa_jd(jd: float) -> float:
    """Exact match to backend/main.py:get_lahiri_ayanamsa."""
    t = (jd - 2451545.0) / 36525.0
    return 23.857092 + (1.396971 * t) + (0.000308 * t * t)


def _date_at_ms(ms: int, zone: str) -> date:
    return datetime.fromtimestamp(ms / 1000.0, tz=ZoneInfo(zone)).date()


def _require_skyfield(provider: SkyfieldProvider) -> Tuple[Any, Any]:
    kernel, ts = provider()
    if kernel is None or ts is None:
        raise EphemerisUnavailableError("Skyfield DE421 ephemeris is unavailable in this runtime")
    return kernel, ts


class CalendarService:
    """Stateful cached Tamil Calendar service backed by Skyfield DE421 + pure Vakya."""

    def __init__(self, skyfield_provider: SkyfieldProvider):
        self._provider = skyfield_provider
        self._drik_cal_cache: Dict[Tuple[str, str], Dict[str, Any]] = {}
        self._sl_cache: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
        self._vakya_rs_cache: Dict[Tuple[str, str], Dict[str, Any]] = {}
        self._vakya_cal_cache: Dict[Tuple[str, str], Dict[str, Any]] = {}
        self._month_cache: Dict[Tuple[str, str, str, str], Dict[str, Any]] = {}

    # ------------------------------------------------------------------
    # Skyfield DE421 astronomy helpers
    # ------------------------------------------------------------------
    def _sun_moon_sidereal(self, ms: float) -> Tuple[float, float]:
        from skyfield.framelib import ecliptic_frame

        kernel, ts = _require_skyfield(self._provider)
        t = ts.from_datetime(datetime.fromtimestamp(ms / 1000.0, tz=timezone.utc))
        earth = kernel["earth"]
        sun_app = earth.at(t).observe(kernel["sun"]).apparent()
        moon_app = earth.at(t).observe(kernel["moon"]).apparent()
        _, sun_lon, _ = sun_app.frame_latlon(ecliptic_frame)
        _, moon_lon, _ = moon_app.frame_latlon(ecliptic_frame)
        aya = lahiri_ayanamsa_jd(ms / DAY_MS + 2440587.5)
        return _wrap_deg(sun_lon.degrees - aya), _wrap_deg(moon_lon.degrees - aya)

    def _solar_sign(self, ms: float) -> int:
        s, _ = self._sun_moon_sidereal(ms)
        return int(math.floor(s / 30.0)) % 12

    def _drik_indices(self, ms: float) -> List[int]:
        s, m = self._sun_moon_sidereal(ms)
        phase = _wrap_deg(m - s)
        return [
            int(math.floor(phase / 12.0)) % 30,
            int(math.floor((m * 27.0) / 360.0)) % 27,
            int(math.floor((m * 108.0) / 360.0)) % 108,
            int(math.floor((_wrap_deg(m + s) * 27.0) / 360.0)) % 27,
            int(math.floor(phase / 6.0)) % 60,
        ]

    def _find_body_rise_set(
        self,
        body_name: str,
        start_ms: int,
        end_ms: int,
        lat: float,
        lon: float,
        horizon_deg: float,
    ) -> List[Tuple[int, bool]]:
        from skyfield import almanac
        from skyfield.api import wgs84

        kernel, ts = _require_skyfield(self._provider)
        topos = wgs84.latlon(lat, lon)
        t0 = ts.from_datetime(datetime.fromtimestamp(start_ms / 1000.0, tz=timezone.utc))
        t1 = ts.from_datetime(datetime.fromtimestamp(end_ms / 1000.0, tz=timezone.utc))
        fn = almanac.risings_and_settings(
            kernel,
            kernel[body_name],
            topos,
            horizon_degrees=horizon_deg,
        )
        times, events = almanac.find_discrete(t0, t1, fn)
        out: List[Tuple[int, bool]] = []
        for t, ev in zip(times, events):
            out.append((int(round(t.utc_datetime().timestamp() * 1000)), bool(ev)))
        return out

    def _solar_interval_center(self, d: date, place: Dict[str, Any]) -> Tuple[int, int]:
        """True geometric Sun-center horizon (0°, no refraction) matching Mandi/DE421."""
        zone = place["zone"]
        day_start = utc_midnight_ms(d, zone) - 6 * 3600 * 1000
        day_end = utc_midnight_ms(d + timedelta(days=1), zone) + 6 * 3600 * 1000
        events = self._find_body_rise_set("sun", day_start, day_end, place["lat"], place["lon"], 0.0)
        rise = next((t for t, is_up in events if is_up and _date_at_ms(t, zone) == d), None)
        set_ms = next((t for t, is_up in events if not is_up and _date_at_ms(t, zone) == d), None)
        if rise is None or set_ms is None or set_ms <= rise:
            raise ValueError("சூரிய உதயம் கிடைக்கவில்லை")
        return rise, set_ms

    def _solar_lunar_times(self, iso: str, place: Dict[str, Any], mode: str = "apparent") -> Dict[str, Any]:
        key = (iso, place["name"], mode)
        cached = self._sl_cache.get(key)
        if cached is not None:
            return cached

        d = date.fromisoformat(iso)
        zone = place["zone"]
        midnight = utc_midnight_ms(d, zone)
        next_midnight = utc_midnight_ms(d + timedelta(days=1), zone)
        scan_end = utc_midnight_ms(d + timedelta(days=2), zone) + 6 * 3600 * 1000

        # Apparent upper-limb Moon rise/set (-50 arcmin standard horizon)
        moon_events = self._find_body_rise_set(
            "moon", midnight, scan_end, place["lat"], place["lon"], -50.0 / 60.0
        )
        moonrises = [t for t, is_up in moon_events if is_up]
        moonsets = [t for t, is_up in moon_events if not is_up]
        civil_mr = next((t for t in moonrises if midnight <= t < next_midnight), None)
        civil_ms = next((t for t in moonsets if midnight <= t < next_midnight), None)

        if mode == "center":
            rise, set_ms = self._solar_interval_center(d, place)
            next_rise, _ = self._solar_interval_center(d + timedelta(days=1), place)
            day_mr = next((t for t in moonrises if rise <= t < next_rise), None)
            result = {
                "mode": "center",
                "rise": rise,
                "set": set_ms,
                "nextRise": next_rise,
                "moonrise": civil_mr,
                "moonset": civil_ms,
                "dayMoonrise": day_mr,
            }
            self._sl_cache[key] = result
            return result

        # Apparent upper-limb sunrise/sunset (-50 arcmin refraction + semidiameter)
        sun_events = self._find_body_rise_set(
            "sun", midnight, scan_end, place["lat"], place["lon"], -50.0 / 60.0
        )
        rise = next((t for t, is_up in sun_events if is_up and midnight <= t < next_midnight), None)
        set_ms = next((t for t, is_up in sun_events if not is_up and midnight <= t < next_midnight), None)
        next_rise = next((t for t, is_up in sun_events if is_up and t >= next_midnight), None)

        if rise is None or set_ms is None or next_rise is None or set_ms <= rise or next_rise <= set_ms:
            result = self._solar_lunar_times(iso, place, "center")
            self._sl_cache[key] = result
            return result

        day_mr = next((t for t in moonrises if rise <= t < next_rise), None)
        result = {
            "mode": "apparent",
            "rise": rise,
            "set": set_ms,
            "nextRise": next_rise,
            "moonrise": civil_mr,
            "moonset": civil_ms,
            "dayMoonrise": day_mr,
        }
        self._sl_cache[key] = result
        return result

    # ------------------------------------------------------------------
    # Drik Tamil month & daily calendar
    # ------------------------------------------------------------------
    def _drik_tamil_month(self, d: date, place: Dict[str, Any]) -> Dict[str, Any]:
        zone = place["zone"]
        _, sunset = self._solar_interval_center(d, place)
        index = self._solar_sign(sunset)
        lo = sunset
        hi = sunset
        while self._solar_sign(lo) == index:
            lo -= DAY_MS
        while self._solar_sign(hi) == index:
            hi += DAY_MS

        def ingress_date(ms: int) -> date:
            civil = _date_at_ms(ms, zone)
            _, civil_set = self._solar_interval_center(civil, place)
            return civil if ms <= civil_set else civil + timedelta(days=1)

        start = ingress_date(crossing(lo, lo + DAY_MS, self._solar_sign))
        next_start = ingress_date(crossing(hi - DAY_MS, hi, self._solar_sign))
        year = d.year - (1 if (d.month <= 4 and index >= 8) else 0)
        return {
            "index": index,
            "start": start.isoformat(),
            "next": next_start.isoformat(),
            "day": (d - start).days + 1,
            "cycleStartYear": year,
            "year": CYCLE_YEARS[(year - 1987) % 60],
        }

    def _drik_daily_core(self, iso: str, place: Dict[str, Any]) -> Dict[str, Any]:
        key = (iso, place["name"])
        cached = self._drik_cal_cache.get(key)
        if cached is not None:
            return cached
        d = date.fromisoformat(iso)
        rise, set_ms = self._solar_interval_center(d, place)
        next_rise, _ = self._solar_interval_center(d + timedelta(days=1), place)
        initial = self._drik_indices(rise)
        events: List[List[Dict[str, int]]] = [[] for _ in range(5)]
        before = initial
        left = rise
        while left < next_rise - 1:
            right = min(left + 7_200_000, next_rise - 1)
            after = self._drik_indices(right)
            for k, val in enumerate(after):
                if val != before[k]:
                    at = crossing(left, right, lambda ms, limb=k: self._drik_indices(ms)[limb])
                    events[k].append({"at": at, "index": val})
            before = after
            left = right
        tamil = self._drik_tamil_month(d, place)
        result = {
            "iso": iso,
            "rise": rise,
            "set": set_ms,
            "next": next_rise,
            "initial": initial,
            "events": events,
            "windows": build_day_windows(sunday_zero_weekday(d), rise, set_ms),
            "tamil": tamil,
        }
        self._drik_cal_cache[key] = result
        return result

    def _drik_timeline(self, iso: str, place: Dict[str, Any], limb_idx: int) -> Dict[str, Any]:
        d = date.fromisoformat(iso)
        prev_iso = (d - timedelta(days=1)).isoformat()
        next_iso = (d + timedelta(days=1)).isoformat()
        cur = self._drik_daily_core(iso, place)
        prev = self._drik_daily_core(prev_iso, place) if prev_iso >= MIN_ISO else cur
        nxt = self._drik_daily_core(next_iso, place) if next_iso <= MAX_ISO else cur
        evs = sorted(
            [*prev["events"][limb_idx], *cur["events"][limb_idx], *nxt["events"][limb_idx]],
            key=lambda e: e["at"],
        )
        return {"initial": prev["initial"][limb_idx], "events": evs}

    def _drik_ritual_state(self, iso: str, place: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if iso < MIN_ISO or iso > MAX_ISO:
            return None
        cur = self._drik_daily_core(iso, place)
        sl = self._solar_lunar_times(iso, place, "apparent")
        t_tl = self._drik_timeline(iso, place, 0)
        s_tl = self._drik_timeline(iso, place, 1)
        return make_ritual_state(
            iso,
            cur["tamil"]["index"],
            cur["tamil"]["day"],
            sl["rise"],
            sl["set"],
            sl["nextRise"],
            sl["dayMoonrise"],
            t_tl,
            s_tl,
        )

    # ------------------------------------------------------------------
    # Vakya daily core (pure arithmetic + Skyfield true-horizon rise/set)
    # ------------------------------------------------------------------
    def _vakya_rise_set(self, iso: str, place: Dict[str, Any]) -> Dict[str, Any]:
        key = (iso, place["name"])
        cached = self._vakya_rs_cache.get(key)
        if cached is not None:
            return cached
        sl = self._solar_lunar_times(iso, place, "center")
        result = {
            **sl,
            "sunRiseIsHybrid": False,
            "moonriseIsHybrid": True,
        }
        self._vakya_rs_cache[key] = result
        return result

    def _vakya_daily_core(self, iso: str, place: Dict[str, Any]) -> Dict[str, Any]:
        key = (iso, place["name"])
        cached = self._vakya_cal_cache.get(key)
        if cached is not None:
            return cached
        d = date.fromisoformat(iso)
        zone = place["zone"]
        sl = self._vakya_rise_set(iso, place)
        rise, set_ms, next_rise = sl["rise"], sl["set"], sl["nextRise"]
        initial = vakya_limb_indices_at_ms(rise)
        events = vakya_events_in_window(rise, next_rise)
        kali_day = kali_day_from_date(d)
        anchor_ms = vakya_anchor_ms_for_kali_day(kali_day)
        rise_pos = vakya_sun_moon_at_ms(rise)
        tamil = vakya_tamil_month(
            d,
            set_ms,
            lambda ms: _date_at_ms(ms, zone),
            lambda dt: self._solar_interval_center(dt, place)[1],
        )
        result = {
            "iso": iso,
            "rise": rise,
            "set": set_ms,
            "next": next_rise,
            "initial": initial,
            "events": events,
            "windows": build_day_windows(sunday_zero_weekday(d), rise, set_ms),
            "tamil": tamil,
            "kaliDay": kali_day,
            "anchorMs": anchor_ms,
            "sunDegAtRise": rise_pos["sunDeg"],
            "moonDegAtRise": rise_pos["moonDeg"],
            "moonRawDegAtRise": rise_pos["moonRawDeg"],
            "manyadiArcmin": rise_pos["manyadiArcmin"],
            "sunRiseIsHybrid": sl["sunRiseIsHybrid"],
            "moonrise": sl["moonrise"],
            "moonset": sl["moonset"],
            "dayMoonrise": sl["dayMoonrise"],
            "moonriseIsHybrid": True,
        }
        self._vakya_cal_cache[key] = result
        return result

    def _vakya_timeline(self, iso: str, place: Dict[str, Any], limb_idx: int) -> Dict[str, Any]:
        d = date.fromisoformat(iso)
        prev_iso = (d - timedelta(days=1)).isoformat()
        next_iso = (d + timedelta(days=1)).isoformat()
        cur = self._vakya_daily_core(iso, place)
        prev = self._vakya_daily_core(prev_iso, place) if prev_iso >= MIN_ISO else cur
        nxt = self._vakya_daily_core(next_iso, place) if next_iso <= MAX_ISO else cur
        evs = sorted(
            [*prev["events"][limb_idx], *cur["events"][limb_idx], *nxt["events"][limb_idx]],
            key=lambda e: e["at"],
        )
        return {"initial": prev["initial"][limb_idx], "events": evs}

    def _vakya_ritual_state(self, iso: str, place: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if iso < MIN_ISO or iso > MAX_ISO:
            return None
        cur = self._vakya_daily_core(iso, place)
        t_tl = self._vakya_timeline(iso, place, 0)
        s_tl = self._vakya_timeline(iso, place, 1)
        return make_ritual_state(
            iso,
            cur["tamil"]["index"],
            cur["tamil"]["day"],
            cur["rise"],
            cur["set"],
            cur["next"],
            cur["dayMoonrise"],
            t_tl,
            s_tl,
        )

    # ------------------------------------------------------------------
    # Public API payload builders
    # ------------------------------------------------------------------
    def get_day(
        self,
        iso: str,
        place: Dict[str, Any],
        method: str = "drik",
        horizon: str = "apparent",
    ) -> Dict[str, Any]:
        d = date.fromisoformat(iso)
        zone = place["zone"]
        wd = sunday_zero_weekday(d)
        is_vakya = method == "vakya"

        if is_vakya:
            cal = self._vakya_daily_core(iso, place)
            sl = {
                "mode": "center",
                "rise": cal["rise"],
                "set": cal["set"],
                "nextRise": cal["next"],
                "moonrise": cal["moonrise"],
                "moonset": cal["moonset"],
                "dayMoonrise": cal["dayMoonrise"],
            }
            pada_tl = self._vakya_timeline(iso, place, 2)
            observances = evaluate_day_observances_with(
                iso, zone, lambda s: self._vakya_ritual_state(s, place)
            )
            method_info = VAKYA_METHOD_INFO
        else:
            cal = self._drik_daily_core(iso, place)
            sl = self._solar_lunar_times(iso, place, horizon)
            pada_tl = self._drik_timeline(iso, place, 2)
            observances = evaluate_day_observances_with(
                iso, zone, lambda s: self._drik_ritual_state(s, place)
            )
            method_info = DRIK_METHOD_INFO

        windows = build_day_windows(wd, sl["rise"], sl["set"])
        ayanam = ayanam_for_month(cal["tamil"]["index"])
        soolam = soolam_for_weekday(wd)
        nokku = nokku_for_star(cal["initial"][1])
        chandra = chandrashtamam_for_timeline(pada_tl, sl["rise"], sl["nextRise"])
        gowri = gowri_schedule(wd, sl["rise"], sl["set"], sl["nextRise"], windows[:2])
        horai = planetary_horai(wd, sl["rise"], sl["set"], sl["nextRise"])

        if is_vakya:
            tithi_tl = self._vakya_timeline(iso, place, 0)
            nak_tl = self._vakya_timeline(iso, place, 1)
            karana_tl = self._vakya_timeline(iso, place, 4)
            solar_sign_fn = lambda ms: int(math.floor(vakya_sun_moon_at_ms(ms)["sunDeg"] / 30.0)) % 12
        else:
            tithi_tl = self._drik_timeline(iso, place, 0)
            nak_tl = self._drik_timeline(iso, place, 1)
            karana_tl = self._drik_timeline(iso, place, 4)
            solar_sign_fn = self._solar_sign

        amirthadi = build_amirthadi_segments(
            wd,
            sl["rise"],
            sl["nextRise"],
            _timeline_value_at(sl["rise"], nak_tl),
            nak_tl["events"],
        )
        init_solar_sign, solar_events = find_solar_sign_transitions(solar_sign_fn, sl["rise"], sl["set"])
        vivaha = evaluate_vivaha_candidates(
            iso=iso,
            weekday0=wd,
            rise=sl["rise"],
            set_ms=sl["set"],
            rahu=windows[0],
            yama=windows[1],
            initial_tithi0=_timeline_value_at(sl["rise"], tithi_tl),
            tithi_events=tithi_tl["events"],
            initial_nakshatra0=_timeline_value_at(sl["rise"], nak_tl),
            nakshatra_events=nak_tl["events"],
            initial_karana0=_timeline_value_at(sl["rise"], karana_tl),
            karana_events=karana_tl["events"],
            initial_solar_sign0=init_solar_sign,
            solar_sign_events=solar_events,
        )
        tn_holidays = get_tn_holidays_for_date(iso)
        festival_refs = get_festival_references_for_date(iso)

        # Previous local sunset & true full nakshatra spans [d-2, d+2]
        prev_iso = (d - timedelta(days=1)).isoformat()
        if prev_iso >= MIN_ISO:
            prev_set = (
                self._vakya_rise_set(prev_iso, place)["set"]
                if is_vakya
                else self._solar_lunar_times(prev_iso, place, horizon)["set"]
            )
        else:
            prev_set = sl["set"] - DAY_MS

        seen_nak: Dict[int, int] = {}
        earliest_nak: Optional[int] = None
        for delta in range(-2, 3):
            d_iso = (d + timedelta(days=delta)).isoformat()
            if MIN_ISO <= d_iso <= MAX_ISO:
                tl = self._vakya_timeline(d_iso, place, 1) if is_vakya else self._drik_timeline(d_iso, place, 1)
                if earliest_nak is None:
                    earliest_nak = tl["initial"]
                for ev in tl["events"]:
                    seen_nak[ev["at"]] = ev["index"]
        full_spans: List[Dict[str, Any]] = []
        cur_start = sl["rise"] - 2 * DAY_MS
        cur_idx = earliest_nak if earliest_nak is not None else cal["initial"][1]
        for at_ms, idx_val in sorted(seen_nak.items()):
            if at_ms > cur_start:
                if at_ms > sl["rise"] and cur_start < sl["nextRise"]:
                    full_spans.append({"nakshatraIndex0": cur_idx, "start": cur_start, "end": at_ms})
                cur_start = at_ms
            cur_idx = idx_val
        if (sl["nextRise"] + 2 * DAY_MS) > sl["rise"] and cur_start < sl["nextRise"]:
            full_spans.append({"nakshatraIndex0": cur_idx, "start": cur_start, "end": sl["nextRise"] + 2 * DAY_MS})

        advisory_windows = {
            "brahma": compute_brahma_muhurtham(prev_set, sl["rise"]),
            "abhijit": compute_abhijit_muhurtham(wd, sl["rise"], sl["set"], windows[0]),
            "durmuhurtham": compute_durmuhurtham(wd, sl["rise"], sl["set"], sl["nextRise"]),
            "thyajyam": compute_thyajyam_windows(sl["rise"], sl["nextRise"], full_spans),
            "kariNaal": evaluate_kari_naal(cal["tamil"]["index"], cal["tamil"]["day"]),
            "disclaimerTa": ADVISORY_FAITH_DISCLAIMER_TA,
        }

        formatted_events: List[List[Dict[str, Any]]] = []
        for k in range(5):
            limb_list: List[Dict[str, Any]] = []
            for ev in cal["events"][k]:
                entry: Dict[str, Any] = {
                    "at": ev["at"],
                    "index": ev["index"],
                    "label": limb_label(k, ev["index"]),
                    "localClock": format_clock_rounded(ev["at"], d, zone),
                }
                if is_vakya:
                    src_kd = ev["sourceKaliDay"]
                    src_anchor = vakya_anchor_ms_for_kali_day(src_kd)
                    pambu = format_pambu_printed_clock(ev["at"], src_anchor)
                    entry["sourceKaliDay"] = src_kd
                    entry["sourceDate"] = plain_date_from_kali_day(src_kd).isoformat()
                    entry["sourceNazhigaiVinadi"] = format_nazhigai_vinadi(ev["at"], src_anchor)
                    entry["localNazhigaiVinadi"] = format_nazhigai_vinadi(ev["at"], cal["rise"])
                    entry["pambuClock"] = pambu
                limb_list.append(entry)
            formatted_events.append(limb_list)

        payload: Dict[str, Any] = {
            "date": iso,
            "method": method,
            "methodInfo": method_info,
            "engineSource": method_info["engine"],
            "location": place,
            "rise": cal["rise"],
            "set": cal["set"],
            "next": cal["next"],
            "horizonMode": sl["mode"],
            "solarLunar": sl,
            "initial": cal["initial"],
            "limbNames": list(LIMB_NAMES),
            "initialLabels": [limb_label(k, cal["initial"][k]) for k in range(5)],
            "events": formatted_events,
            "windows": windows,
            "tamil": cal["tamil"],
            "ayanam": ayanam,
            "soolam": soolam,
            "nokku": nokku,
            "chandrashtamam": chandra,
            "observances": observances,
            "gowri": gowri,
            "horai": horai,
            "amirthadi": {
                "sourceUrl": AMIRTHADI_SOURCE_URL,
                "segments": amirthadi,
            },
            "vivaha": {
                "sourceUrl": VIVAHA_SOURCE_URL,
                "regionalSourceUrl": VIVAHA_REGIONAL_SOURCE_URL,
                **vivaha,
            },
            "tnHolidays": tn_holidays,
            "festivalReferences": festival_refs,
            "advisoryWindows": advisory_windows,
        }
        if is_vakya:
            payload.update({
                "kaliDay": cal["kaliDay"],
                "anchorMs": cal["anchorMs"],
                "anchorClockIst": "06:26:52 IST",
                "sunDegAtRise": cal["sunDegAtRise"],
                "moonDegAtRise": cal["moonDegAtRise"],
                "moonRawDegAtRise": cal["moonRawDegAtRise"],
                "manyadiArcmin": cal["manyadiArcmin"],
                "moonriseIsHybrid": True,
            })
        return payload

    def get_month(
        self,
        start_iso: str,
        end_iso: str,
        place: Dict[str, Any],
        method: str = "drik",
    ) -> Dict[str, Any]:
        key = (method, place["name"], start_iso, end_iso)
        cached = self._month_cache.get(key)
        if cached is not None:
            return cached

        start = date.fromisoformat(start_iso)
        end = date.fromisoformat(end_iso)
        is_vakya = method == "vakya"
        summaries: Dict[str, Dict[str, Any]] = {}
        cur_date = start
        while cur_date < end:
            iso = cur_date.isoformat()
            if MIN_ISO <= iso <= MAX_ISO:
                if is_vakya:
                    cal = self._vakya_daily_core(iso, place)
                    badges = evaluate_day_observances_with(
                        iso, place["zone"], lambda s: self._vakya_ritual_state(s, place)
                    )
                else:
                    cal = self._drik_daily_core(iso, place)
                    badges = evaluate_day_observances_with(
                        iso, place["zone"], lambda s: self._drik_ritual_state(s, place)
                    )
                ritual = order_distinct_ritual_badges(badges)
                summaries[iso] = {
                    "iso": iso,
                    "tamilDay": cal["tamil"]["day"],
                    "tamilMonthIndex": cal["tamil"]["index"],
                    "badges": badges,
                    "ritualBadges": ritual,
                    "primaryBadge": ritual[0] if ritual else None,
                }
            cur_date += timedelta(days=1)

        events = build_month_event_list(summaries)
        vivaha_candidates: List[Dict[str, Any]] = []
        cur_date = start
        solar_sign_fn = (
            (lambda ms: int(math.floor(vakya_sun_moon_at_ms(ms)["sunDeg"] / 30.0)) % 12)
            if is_vakya
            else self._solar_sign
        )
        while cur_date < end:
            iso = cur_date.isoformat()
            if MIN_ISO <= iso <= MAX_ISO:
                wd = sunday_zero_weekday(cur_date)
                if wd != 2:
                    if is_vakya:
                        cal = self._vakya_daily_core(iso, place)
                        rise, set_ms = cal["rise"], cal["set"]
                        t_tl = self._vakya_timeline(iso, place, 0)
                        n_tl = self._vakya_timeline(iso, place, 1)
                        k_tl = self._vakya_timeline(iso, place, 4)
                    else:
                        cal = self._drik_daily_core(iso, place)
                        sl = self._solar_lunar_times(iso, place, "apparent")
                        rise, set_ms = sl["rise"], sl["set"]
                        t_tl = self._drik_timeline(iso, place, 0)
                        n_tl = self._drik_timeline(iso, place, 1)
                        k_tl = self._drik_timeline(iso, place, 4)
                    day_wins = build_day_windows(wd, rise, set_ms)
                    init_s, s_evs = find_solar_sign_transitions(solar_sign_fn, rise, set_ms)
                    ev = evaluate_vivaha_candidates(
                        iso=iso,
                        weekday0=wd,
                        rise=rise,
                        set_ms=set_ms,
                        rahu=day_wins[0],
                        yama=day_wins[1],
                        initial_tithi0=_timeline_value_at(rise, t_tl),
                        tithi_events=t_tl["events"],
                        initial_nakshatra0=_timeline_value_at(rise, n_tl),
                        nakshatra_events=n_tl["events"],
                        initial_karana0=_timeline_value_at(rise, k_tl),
                        karana_events=k_tl["events"],
                        initial_solar_sign0=init_s,
                        solar_sign_events=s_evs,
                    )
                    if ev["eligible"]:
                        vivaha_candidates.append(ev)
            cur_date += timedelta(days=1)

        result = {
            "method": method,
            "methodInfo": VAKYA_METHOD_INFO if is_vakya else DRIK_METHOD_INFO,
            "engineSource": (VAKYA_METHOD_INFO if is_vakya else DRIK_METHOD_INFO)["engine"],
            "location": place,
            "start": start_iso,
            "end": end_iso,
            "summaries": summaries,
            "events": events,
            "vivahaCandidates": vivaha_candidates,
            "tnHolidays": get_tn_holidays_for_range(start_iso, end_iso),
            "festivalReferences": get_festival_references_for_range(start_iso, end_iso),
        }
        self._month_cache[key] = result
        return result

    def get_reference(self, year: int) -> Dict[str, Any]:
        return {
            "year": year,
            "tnHolidays": get_tn_holidays_for_year(year),
            "festivalReferences": get_festival_references_for_year(year),
        }

    def year_jump(
        self,
        iso: str,
        place: Dict[str, Any],
        target_year: int,
        method: str = "drik",
    ) -> Dict[str, Any]:
        d = date.fromisoformat(iso)
        is_vakya = method == "vakya"

        def month_of(dt: date) -> Dict[str, Any]:
            if is_vakya:
                _, sunset = self._solar_interval_center(dt, place)
                return vakya_tamil_month(
                    dt,
                    sunset,
                    lambda ms: _date_at_ms(ms, place["zone"]),
                    lambda x: self._solar_interval_center(x, place)[1],
                )
            return self._drik_tamil_month(dt, place)

        month = month_of(d)
        start = date.fromisoformat(month["start"])
        anchor_base = start + timedelta(days=15)
        try:
            anchor = anchor_base.replace(year=anchor_base.year + (target_year - month["cycleStartYear"]))
        except ValueError:
            anchor = date(anchor_base.year + (target_year - month["cycleStartYear"]), 2, 28)
        dest = month_of(anchor)
        dest_start = date.fromisoformat(dest["start"])
        dest_next = date.fromisoformat(dest["next"])
        dest_days = (dest_next - dest_start).days
        target = dest_start + timedelta(days=min(month["day"], dest_days) - 1)
        clamped = max(MIN_ISO, min(MAX_ISO, target.isoformat()))
        return {
            "method": method,
            "location": place,
            "targetYear": target_year,
            "date": clamped,
            "tamil": dest,
        }
