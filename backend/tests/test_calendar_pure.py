"""Pure-stdlib Python unit tests for backend/tamil_calendar (zero external deps).

Runs directly in Python 3.11+ without FastAPI/Skyfield to verify:
 - Ancient Vākyakaraṇa tables (248 Candravākyas, row 100/148 printed exception)
 - 1962 worked examples verbatim (Saka 1869 ahargana, Bhupadi Sun, raw Moon)
 - Dec 25 2026 canonical UTC transitions, nazhigai:vinadi, 6°/12° crossings, Pambu clocks
 - Dec 16 2026 Chennai & Jan 1 2027 Coimbatore Vakya fixtures
 - Midnight / +1 / +2 day / negative Pambu rollovers & cross-timezone 0 ms UTC equality
 - Gowri, Horai, Rahu/Yama/Gulika, Chandrashtamam, Soolam, Nokku, Ayanam
 - Dharmasindhu ritual-vs-astro observance rules using synthetic timeline fixtures
 - Shared golden fixture integrity (tests/fixtures/calendar_golden.json)
"""

from __future__ import annotations

import json
import sys
import unittest
from datetime import date, datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.tamil_calendar.constants import (
    DRIK_METHOD_INFO,
    MAX_ISO,
    MIN_ISO,
    PLACES,
    VAKYA_METHOD_INFO,
    VAKYA_PAMBU_SOURCE_URL,
    resolve_place,
)
from backend.tamil_calendar.extras import (
    ayanam_for_month,
    build_day_windows,
    chandrashtamam_windows,
    evaluate_day_observances_with,
    format_clock_rounded,
    gowri_schedule,
    make_ritual_state,
    nokku_for_star,
    order_distinct_ritual_badges,
    planetary_horai,
    soolam_for_weekday,
)
from backend.tamil_calendar.vakya_engine import (
    format_nazhigai_vinadi,
    format_pambu_printed_clock,
    get_canonical_kali_day_transitions,
    kali_day_from_iso,
    mesha_ahargana_exact,
    nazhigai_vinadi_to_pambu_clock,
    plain_date_from_kali_day,
    vakya_anchor_ms_for_kali_day,
    vakya_events_in_window,
    vakya_sun_moon_at_ms,
    vakya_true_moon_raw_details,
    vakya_true_sun_from_mesha_elapsed,
)
from backend.tamil_calendar.vakya_tables import (
    BHUPADI_MINUTES,
    CANDRAVAKYA_RDM,
    MANYADI_INGRESS_ARCMIN,
)

GOLDEN_PATH = ROOT / "tests" / "fixtures" / "calendar_golden.json"


def _fmt_hhmm(ms: int, zone: str) -> str:
    rounded = round(ms / 60000) * 60000
    return datetime.fromtimestamp(rounded / 1000.0, tz=ZoneInfo(zone)).strftime("%H:%M")


class TestTamilCalendarPure(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.golden = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))

    def test_constants_and_place_allowlist(self) -> None:
        self.assertEqual(len(PLACES), 6)
        self.assertEqual(MIN_ISO, self.golden["supportedRange"]["min"])
        self.assertEqual(MAX_ISO, self.golden["supportedRange"]["max"])
        self.assertEqual(DRIK_METHOD_INFO["id"], self.golden["methodSeparation"]["drikId"])
        self.assertEqual(VAKYA_METHOD_INFO["id"], self.golden["methodSeparation"]["vakyaId"])
        self.assertEqual(VAKYA_PAMBU_SOURCE_URL, self.golden["methodSeparation"]["pambuSourceUrl"])
        self.assertEqual(resolve_place(0)["english"], "Coimbatore")
        self.assertEqual(resolve_place("சென்னை")["index"], 1)
        self.assertEqual(resolve_place("london")["zone"], "Europe/London")
        self.assertIsNone(resolve_place(99))
        self.assertIsNone(resolve_place("UnknownCity"))

    def test_vakya_tables_and_printed_row_148_exception(self) -> None:
        self.assertEqual(len(BHUPADI_MINUTES), 38)
        self.assertEqual(len(MANYADI_INGRESS_ARCMIN), 12)
        self.assertEqual(len(CANDRAVAKYA_RDM), 248)
        # Preserve printed historical row 100 & 148 exception (10' short of 27°44' mod 12r)
        self.assertEqual(CANDRAVAKYA_RDM[99], (8, 1, 17))
        self.assertEqual(CANDRAVAKYA_RDM[147], (4, 26, 17))
        circle_arcmin = 12 * 30 * 60
        expected_sum_arcmin = 27 * 60 + 44  # 1664'
        for row in range(1, 248):
            r1, d1, m1 = CANDRAVAKYA_RDM[row - 1]
            r2, d2, m2 = CANDRAVAKYA_RDM[248 - row - 1]
            s = ((r1 * 30 + d1 + r2 * 30 + d2) * 60 + m1 + m2) % circle_arcmin
            if row in (100, 148):
                self.assertEqual(s, expected_sum_arcmin - 10)
            else:
                self.assertEqual(s, expected_sum_arcmin, f"Complementary mismatch at row {row}")

    def test_1962_worked_examples_match_verbatim(self) -> None:
        w = self.golden["vakyaFixtures"]["workedExamples1962"]
        ah = mesha_ahargana_exact(w["saka1869KaliYear"])
        self.assertEqual(ah["intDay"], w["meshaAhargana"]["intDay"])
        self.assertEqual(ah["nadi"], w["meshaAhargana"]["nadi"])
        self.assertEqual(ah["vinadi"], w["meshaAhargana"]["vinadi"])

        bs = w["bhupadiSun"]
        sun = vakya_true_sun_from_mesha_elapsed(bs["days"], bs["nadis"], bs["vinadis"])
        self.assertEqual(sun["correctionArcsec"], bs["correctionArcsec"])
        self.assertEqual(sun["trueArcsec"], bs["trueArcsec"])

        rm = w["rawMoonKd1844004"]
        moon = vakya_true_moon_raw_details(rm["kaliDay"])
        self.assertEqual(moon["q1"], rm["q1"])
        self.assertEqual(moon["q2"], rm["q2"])
        self.assertEqual(moon["q3"], rm["q3"])
        self.assertEqual(moon["row"], rm["row"])
        self.assertEqual(moon["correctionArcsec"], rm["correctionArcsec"])
        self.assertEqual(moon["trueArcsec"], rm["trueArcsec"])

    def test_dec25_2026_vakya_nazhigai_pambu_and_crossings(self) -> None:
        fx = self.golden["vakyaFixtures"]["dec25Coimbatore"]
        kd = kali_day_from_iso(fx["iso"])
        self.assertEqual(kd, fx["kaliDay"])
        anchor_ms = vakya_anchor_ms_for_kali_day(kd)
        ist_time = datetime.fromtimestamp(anchor_ms / 1000.0, tz=ZoneInfo("Asia/Kolkata")).strftime("%H:%M:%S")
        self.assertEqual(ist_time, fx["anchorClockIst"])

        tx = get_canonical_kali_day_transitions(kd)
        checks = (
            ("dwitiyaiEnd", fx["dwitiyaiEnd"]),
            ("punarvasuEnd", fx["punarvasuEnd"]),
            ("brahmaEnd", fx["brahmaEnd"]),
            ("taitilaEnd", fx["taitilaEnd"]),
        )
        for name, spec in checks:
            ev = next((e for e in tx[spec["limb"]] if e["index"] == spec["index"]), None)
            self.assertIsNotNone(ev, f"Missing event {name}")
            self.assertEqual(_fmt_hhmm(ev["at"], "Asia/Kolkata"), spec["localClockIst"], name)
            self.assertEqual(format_nazhigai_vinadi(ev["at"], anchor_ms), spec["sourceNazhigai"], name)
            self.assertEqual(format_pambu_printed_clock(ev["at"], anchor_ms)["label"], spec["pambuClock"], name)
            if "elongationDeg" in spec:
                pos = vakya_sun_moon_at_ms(ev["at"])
                el = (pos["moonDeg"] - pos["sunDeg"]) % 360.0
                self.assertLess(abs(el - spec["elongationDeg"]) * 3600.0, 1.0, name)

    def test_utc_equality_across_timezones_and_rollovers(self) -> None:
        fx = self.golden["vakyaFixtures"]["utcEqualityDec25Dwitiyai"]
        kd = kali_day_from_iso(fx["iso"])
        anchor_ms = vakya_anchor_ms_for_kali_day(kd)
        # Simulated sunrise windows around 06:41 IST, 08:12 GMT, 07:19 EST
        windows = (
            ("Asia/Kolkata", datetime(2026, 12, 25, 6, 41, tzinfo=ZoneInfo("Asia/Kolkata"))),
            ("Europe/London", datetime(2026, 12, 25, 8, 12, tzinfo=ZoneInfo("Europe/London"))),
            ("America/New_York", datetime(2026, 12, 25, 7, 19, tzinfo=ZoneInfo("America/New_York"))),
        )
        instants = []
        for zone, rise_dt in windows:
            rise_ms = int(rise_dt.timestamp() * 1000)
            next_ms = rise_ms + 86_400_000
            evs = vakya_events_in_window(rise_ms, next_ms)
            dw = next(e for e in evs[fx["limb"]] if e["index"] == fx["index"])
            instants.append(dw["at"])
            self.assertEqual(format_nazhigai_vinadi(dw["at"], anchor_ms), "52:35")
            self.assertEqual(format_pambu_printed_clock(dw["at"], anchor_ms)["label"], "03:02 (+1 நாள்)")
        self.assertEqual(len(set(instants)), 1)

        utc_at = instants[0]
        rounded_at = round(utc_at / 60000) * 60000
        self.assertEqual(
            datetime.fromtimestamp(rounded_at / 1000.0, tz=ZoneInfo("Asia/Kolkata")).strftime("%Y-%m-%d %H:%M"),
            f"{fx['istDate']} {fx['istClock']}",
        )
        self.assertEqual(
            datetime.fromtimestamp(rounded_at / 1000.0, tz=ZoneInfo("Europe/London")).strftime("%Y-%m-%d %H:%M"),
            f"{fx['londonDate']} {fx['londonClock']}",
        )
        self.assertEqual(
            datetime.fromtimestamp(rounded_at / 1000.0, tz=ZoneInfo("America/New_York")).strftime("%Y-%m-%d %H:%M"),
            f"{fx['newYorkDate']} {fx['newYorkClock']}",
        )

    def test_pambu_rollovers_and_plain_date_roundtrip(self) -> None:
        for case in self.golden["vakyaFixtures"]["pambuRollovers"]:
            got = nazhigai_vinadi_to_pambu_clock(case["nazhigai"], case["vinadi"])
            self.assertEqual(got["time"], case["time"])
            self.assertEqual(got["dayOffset"], case["dayOffset"])
            self.assertEqual(got["label"], case["label"])

        for iso in ("2000-01-01", "2026-12-25", "2027-01-01", "2049-12-31"):
            self.assertEqual(plain_date_from_kali_day(kali_day_from_iso(iso)).isoformat(), iso)

    def test_dec16_2026_and_jan01_2027_vakya_fixtures(self) -> None:
        d16 = self.golden["vakyaFixtures"]["dec16Chennai"]
        tx16 = get_canonical_kali_day_transitions(kali_day_from_iso(d16["iso"]))
        sap = next(e for e in tx16[0] if e["index"] == 7)
        sat = next(e for e in tx16[1] if e["index"] == 24)
        self.assertEqual(_fmt_hhmm(sap["at"], "Asia/Kolkata"), d16["saptamiEndClock"])
        self.assertEqual(_fmt_hhmm(sat["at"], "Asia/Kolkata"), d16["sathayamEndClock"])

        j01 = self.golden["vakyaFixtures"]["jan01_2027Coimbatore"]
        tx01 = get_canonical_kali_day_transitions(kali_day_from_iso(j01["iso"]))
        nav = next(e for e in tx01[0] if e["index"] == 24)
        chi = next(e for e in tx01[1] if e["index"] == 14)
        self.assertEqual(_fmt_hhmm(nav["at"], "Asia/Kolkata"), j01["navamiEndClock"])
        self.assertEqual(_fmt_hhmm(chi["at"], "Asia/Kolkata"), j01["chitraEndClock"])

    def test_extras_gowri_horai_chandrashtamam_soolam_nokku_ayanam(self) -> None:
        self.assertEqual(ayanam_for_month(8)["key"], "dakshinayana")
        self.assertEqual(ayanam_for_month(9)["key"], "uttarayana")
        self.assertEqual(soolam_for_weekday(5)["direction"], "மேற்கு")
        self.assertEqual(nokku_for_star(6)["key"], "sama")
        self.assertEqual(nokku_for_star(3)["key"], "mel")
        self.assertEqual(nokku_for_star(1)["key"], "keel")

        rise = int(datetime(2026, 12, 25, 6, 41, tzinfo=ZoneInfo("Asia/Kolkata")).timestamp() * 1000)
        set_ms = int(datetime(2026, 12, 25, 18, 3, tzinfo=ZoneInfo("Asia/Kolkata")).timestamp() * 1000)
        next_rise = int(datetime(2026, 12, 26, 6, 42, tzinfo=ZoneInfo("Asia/Kolkata")).timestamp() * 1000)
        win = build_day_windows(5, rise, set_ms)
        self.assertEqual([w["name"] for w in win], ["ராகு காலம்", "எமகண்டம்", "குளிகை"])
        g = gowri_schedule(5, rise, set_ms, next_rise, win[:2])
        self.assertEqual(len(g["day"]), 8)
        self.assertEqual(len(g["night"]), 8)
        self.assertTrue(all(s["auspicious"] and not s["overlapsRahuOrYama"] for s in g["nallaNeram"]))
        h = planetary_horai(5, rise, set_ms, next_rise)
        self.assertEqual(len(h), 24)
        self.assertEqual(h[0]["lord"], "சுக்கிரன்")
        ch = chandrashtamam_windows(rise, next_rise, 24, [{"at": rise + 3600000, "index": 27}])
        self.assertEqual(len(ch), 2)
        self.assertEqual(ch[0]["affectedRasiIndex"], 7)

    def test_ritual_vs_astro_separation_synthetic(self) -> None:
        # Krishna Sashti (tithi=20) at sunrise MUST emit astro note only, never skanda_sashti
        rise = int(datetime(2026, 12, 29, 6, 40, tzinfo=ZoneInfo("Asia/Kolkata")).timestamp() * 1000)
        set_ms = rise + 11 * 3600 * 1000
        next_rise = rise + 24 * 3600 * 1000

        def loader(iso: str):
            if iso != "2026-12-29":
                return None
            return make_ritual_state(
                iso, 8, 14, rise, set_ms, next_rise, None,
                {"initial": 20, "events": []},
                {"initial": 10, "events": []},
            )

        badges = evaluate_day_observances_with("2026-12-29", "Asia/Kolkata", loader)
        keys = [b["key"] for b in badges]
        self.assertIn("krishna_sashti_astro", keys)
        self.assertNotIn("skanda_sashti", keys)
        ritual = order_distinct_ritual_badges(badges)
        self.assertEqual(ritual, [])

    def test_clock_rollover_formatting(self) -> None:
        d = date(2026, 12, 25)
        at_next = int(datetime(2026, 12, 26, 3, 28, 46, tzinfo=ZoneInfo("Asia/Kolkata")).timestamp() * 1000)
        self.assertEqual(format_clock_rounded(at_next, d, "Asia/Kolkata"), "03:29 (+1 நாள்)")


if __name__ == "__main__":
    unittest.main()
