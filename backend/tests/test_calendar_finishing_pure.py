"""Pure-stdlib Python tests for the TN Gazette holiday importer (offline fixtures)
and advisory windows parity (Brahma, Abhijit, Durmuhurtham, Thyajyam, Kari Naal).
"""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
if str(ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(ROOT / "scripts"))

import import_tn_holidays as importer
from backend.tamil_calendar.advisory_windows import (
    DURMUHURTHAM_DAY_INDICES,
    DURMUHURTHAM_NIGHT_INDICES,
    KARI_NAAL_DAYS_BY_MONTH,
    THYAJYAM_OFFSETS,
    build_full_nakshatra_spans,
    compute_abhijit_muhurtham,
    compute_brahma_muhurtham,
    compute_durmuhurtham,
    compute_thyajyam_windows,
    evaluate_kari_naal,
)

FIX_DIR = ROOT / "backend" / "tests" / "fixtures" / "tn_gazette"
DATASET_PATH = ROOT / "backend" / "tamil_calendar" / "data" / "tn_holidays_2026_2027.json"


class TestTnHolidayImporterOffline(unittest.TestCase):
    def test_url_allowlist_and_index_discovery_filter(self) -> None:
        self.assertEqual(
            importer.validate_official_url(
                "https://www.stationeryprinting.tn.gov.in/extraordinary/2026/437_Ex_II_1_2026.pdf"
            ),
            "https://www.stationeryprinting.tn.gov.in/extraordinary/2026/437_Ex_II_1_2026.pdf",
        )
        self.assertEqual(
            importer.validate_official_url("https://cms.tn.gov.in/sites/default/files/go/sample.pdf"),
            "https://cms.tn.gov.in/sites/default/files/go/sample.pdf",
        )
        for bad in (
            "http://www.stationeryprinting.tn.gov.in/a.pdf",
            "https://evil.example.com/a.pdf",
            "https://stationeryprinting.tn.gov.in.evil.com/a.pdf",
            "https://user:pass@www.stationeryprinting.tn.gov.in/a.pdf",
            "https://www.stationeryprinting.tn.gov.in:8443/a.pdf",
        ):
            with self.assertRaises(ValueError):
                importer.validate_official_url(bad)

        html_sample = """
        <table>
          <tr><td>Public Department (Misc) - Annual Public Holidays for Commercial &amp; Co-op Banks 2027</td><td><a href="/extraordinary/2026/437_Ex_II_1_2026.pdf">PDF</a></td></tr>
          <tr><td>Public Department (Elections) - By-Election Holiday 2027</td><td><a href="/extraordinary/2026/999_Ex.pdf">PDF</a></td></tr>
          <tr><td>District Collector Local Holiday 2027</td><td><a href="/extraordinary/2026/888_Ex.pdf">PDF</a></td></tr>
          <tr><td>Public Department - Amendment notice 2027</td><td><a href="/extraordinary/2026/777_Ex.pdf">PDF</a></td></tr>
        </table>
        """
        found = importer.parse_gazette_index_html(
            html_sample,
            "https://www.stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=MjAyNg==",
            2027,
        )
        self.assertEqual(len(found), 1)
        self.assertTrue(found[0][1].endswith("/extraordinary/2026/437_Ex_II_1_2026.pdf"))

    def test_2026_and_2027_fixtures_match_verified_dataset(self) -> None:
        verified = json.loads(DATASET_PATH.read_text(encoding="utf-8"))

        for year, fname in ((2026, "gazette_2026_sample.txt"), (2027, "gazette_2027_sample.txt")):
            text = (FIX_DIR / fname).read_text(encoding="utf-8")
            parsed = importer.parse_gazette_table_text(text, year)
            self.assertEqual(parsed["errors"], [], f"{year} errors: {parsed['errors']}")
            self.assertEqual(parsed["reviewRequired"], [])
            self.assertEqual(len(parsed["entries"]), 24)

            got = sorted((e["date"], e["id"], e["scope"]) for e in parsed["entries"])
            exp = sorted((e["date"], e["id"], e["scope"]) for e in verified["years"][str(year)])
            self.assertEqual(got, exp, f"Mismatch for {year}")

        # Verify 2027-08-15 split into 2 distinct rows and Apr 1 bank_only
        parsed27 = importer.parse_gazette_table_text(
            (FIX_DIR / "gazette_2027_sample.txt").read_text(encoding="utf-8"), 2027
        )
        aug15 = [e for e in parsed27["entries"] if e["date"] == "2027-08-15"]
        self.assertEqual(sorted(e["id"] for e in aug15), ["independence_day", "milad_un_nabi"])
        apr1 = [e for e in parsed27["entries"] if e["date"] == "2027-04-01"]
        self.assertEqual(apr1[0]["scope"], "bank_only")

    def test_malformed_fixture_fails_validation_and_flags_unknown_names(self) -> None:
        text = (FIX_DIR / "gazette_malformed.txt").read_text(encoding="utf-8")
        parsed = importer.parse_gazette_table_text(text, 2027)
        self.assertGreaterEqual(len(parsed["errors"]), 4)
        self.assertTrue(any("not consecutive" in e for e in parsed["errors"]))
        self.assertTrue(any("weekday mismatch" in e for e in parsed["errors"]))
        self.assertTrue(any("target year" in e for e in parsed["errors"]))
        self.assertTrue(any("missing valid ISO date" in e for e in parsed["errors"]))
        self.assertEqual(len(parsed["reviewRequired"]), 1)
        self.assertEqual(parsed["reviewRequired"][0]["nameEn"], "Mystery Special Day")
        unknown_entry = next(e for e in parsed["entries"] if e["nameEn"] == "Mystery Special Day")
        self.assertIsNone(unknown_entry["nameTa"])
        self.assertTrue(unknown_entry["reviewRequired"])

    def test_candidate_builder_preserves_amendments(self) -> None:
        verified = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
        parsed26 = importer.parse_gazette_table_text(
            (FIX_DIR / "gazette_2026_sample.txt").read_text(encoding="utf-8"), 2026
        )
        cand = importer.build_candidate_dataset(
            verified, 2026, parsed26, "fixture://2026", "abc123"
        )
        self.assertEqual(len(cand["amendments"]["2026"]), 1)
        self.assertEqual(cand["amendments"]["2026"][0]["date"], "2026-11-09")
        self.assertEqual(cand["amendments"]["2026"][0]["compensatingWorkingDay"], "2026-11-28")
        self.assertEqual(cand["sources"]["2026"]["sha256"], "abc123")

    def test_hardened_importer_rejects_partial_missing_weekday_title_trick_ambiguous_and_fixture_apply(self) -> None:
        # 1. Partial sequential table + missing GO + missing header year + missing weekday
        partial = (
            "S.No.  Holiday          Date         Day of Week\n"
            "1      New Year's Day   01-01-2027\n"
            "2      Pongal           15-01-2027   Friday\n"
        )
        p_res = importer.parse_gazette_table_text(partial, 2027)
        self.assertTrue(any("Missing G.O. reference" in e for e in p_res["errors"]))
        self.assertTrue(any("target year statement" in e for e in p_res["errors"]))
        self.assertTrue(any("Incomplete annual holiday table" in e for e in p_res["errors"]))
        self.assertTrue(any("missing printed weekday" in e for e in p_res["errors"]))
        self.assertTrue(any("Missing required statutory holiday IDs" in e for e in p_res["errors"]))

        # 2. Title word 'Friday' in 'Good Friday' must NOT mask wrong printed weekday 'Saturday'
        gf_text = (FIX_DIR / "gazette_2026_sample.txt").read_text(encoding="utf-8")
        gf_bad = gf_text.replace("03-04-2026    Friday", "03-04-2026    Saturday")
        gf_res = importer.parse_gazette_table_text(gf_bad, 2026)
        self.assertTrue(
            any("weekday mismatch for 2026-04-03" in e and "Saturday" in e for e in gf_res["errors"]),
            f"Expected Good Friday mismatch error, got {gf_res['errors']}",
        )

        # 3. Missing weekday on Good Friday must NOT fall back to title word 'Friday'
        gf_missing = gf_text.replace("03-04-2026    Friday", "03-04-2026")
        gf_miss_res = importer.parse_gazette_table_text(gf_missing, 2026)
        self.assertTrue(
            any("missing printed weekday" in e and "2026-04-03" in e for e in gf_miss_res["errors"]),
            f"Expected Good Friday missing weekday error, got {gf_miss_res['errors']}",
        )

        # 4. --apply with --fixture-text must refuse (exit code 2)
        rc = importer.main([
            "--year", "2027",
            "--fixture-text", str(FIX_DIR / "gazette_2027_sample.txt"),
            "--apply",
        ])
        self.assertEqual(rc, 2)

        # 5. Ambiguous discovery candidates (tied top score) must fail closed
        tied_html = """
        <table>
          <tr><td>Public Department Annual Public Holidays for Commercial Banks 2028</td><td><a href="/extraordinary/2027/a.pdf">A</a></td></tr>
          <tr><td>Public Department Annual Public Holidays for Commercial Banks 2028</td><td><a href="/extraordinary/2027/b.pdf">B</a></td></tr>
        </table>
        """
        orig_fetch = importer.fetch_official_bytes
        try:
            importer.fetch_official_bytes = lambda *a, **kw: tied_html.encode("utf-8")
            with self.assertRaises(RuntimeError) as ctx:
                importer.discover_annual_gazette_pdf(2027, 2028)
            self.assertIn("Ambiguous", str(ctx.exception))
        finally:
            importer.fetch_official_bytes = orig_fetch

    def test_bilingual_2027_fixture_and_go_variants(self) -> None:
        # 1. Realistic 2027 bilingual layout: thin-space G.O.Ms. No.613, mid-page running header/footer
        # after row 7, 3-line wrapped bank closing, wrapped Tamil New Year + Ambedkar,
        # separate serials 16/17 for 2027-08-15, closing footnote, and Tamil duplicate annexure.
        bilingual_text = (FIX_DIR / "gazette_2027_bilingual_sample.txt").read_text(encoding="utf-8")
        parsed27 = importer.parse_gazette_table_text(bilingual_text, 2027)
        self.assertEqual(parsed27["errors"], [], f"Bilingual 2027 errors: {parsed27['errors']}")
        self.assertEqual(parsed27["reviewRequired"], [])
        self.assertEqual(parsed27["goRef"], "GO (Ms) No. 613")
        self.assertEqual(len(parsed27["entries"]), 24)

        # Verify Tamil duplicate annexure rows were ignored
        self.assertFalse(any("பொங்கல்" in e["nameEn"] or "ஆங்கிலப்" in e["nameEn"] for e in parsed27["entries"]))

        # Verify 3-line wrapped bank closing, wrapped Tamil New Year + Ambedkar, and split Aug 15
        by_id = {e["id"]: e for e in parsed27["entries"]}
        self.assertEqual(by_id["bank_closing"]["date"], "2027-04-01")
        self.assertEqual(by_id["bank_closing"]["scope"], "bank_only")
        self.assertEqual(by_id["tamil_new_year_ambedkar"]["date"], "2027-04-14")
        aug15 = [e for e in parsed27["entries"] if e["date"] == "2027-08-15"]
        self.assertEqual(sorted(e["id"] for e in aug15), ["independence_day", "milad_un_nabi"])

        verified = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
        got = sorted((e["date"], e["id"], e["scope"]) for e in parsed27["entries"])
        exp = sorted((e["date"], e["id"], e["scope"]) for e in verified["years"]["2027"])
        self.assertEqual(got, exp)

        # 2. Unparenthesized 2026 variant: "G.O. Ms. No. 708"
        text26 = (FIX_DIR / "gazette_2026_sample.txt").read_text(encoding="utf-8")
        text26_variant = text26.replace("G.O. (Ms) No. 708", "G.O. Ms. No. 708")
        self.assertNotEqual(text26, text26_variant)
        parsed26 = importer.parse_gazette_table_text(text26_variant, 2026)
        self.assertEqual(parsed26["errors"], [], f"2026 G.O. Ms. No. 708 errors: {parsed26['errors']}")
        self.assertEqual(parsed26["goRef"], "GO (Ms) No. 708")
        self.assertEqual(len(parsed26["entries"]), 24)


class TestAdvisoryWindowsPure(unittest.TestCase):
    def test_brahma_abhijit_and_durmuhurtham_all_weekdays(self) -> None:
        prev_set = 1_800_000_000_000
        rise = prev_set + 12 * 3_600_000 + 38 * 60_000
        set_ms = rise + 11 * 3_600_000 + 22 * 60_000
        next_rise = set_ms + 12 * 3_600_000 + 38 * 60_000

        brahma = compute_brahma_muhurtham(prev_set, rise)
        self.assertEqual(brahma["fixedEnd"] - brahma["fixedStart"], 48 * 60_000)
        self.assertAlmostEqual(brahma["end"] - brahma["start"], (rise - prev_set) / 15.0)

        self.assertFalse(compute_abhijit_muhurtham(3, rise, set_ms)["available"])
        fri_rahu = {"start": rise + (set_ms - rise) * 3 / 8, "end": rise + (set_ms - rise) * 4 / 8}
        fri_abh = compute_abhijit_muhurtham(5, rise, set_ms, fri_rahu)
        self.assertTrue(fri_abh["available"])
        self.assertTrue(fri_abh["overlapsRahu"])

        expected_day = ((14,), (9, 12), (4,), (8,), (6, 12), (4, 9), (1, 2))
        self.assertEqual(DURMUHURTHAM_DAY_INDICES, expected_day)
        for wd in range(7):
            slots = compute_durmuhurtham(wd, rise, set_ms, next_rise)
            night = [s for s in slots if s["period"] == "night"]
            if wd == 2:
                self.assertEqual(DURMUHURTHAM_NIGHT_INDICES[wd], (7,))
                self.assertEqual(len(night), 1)
                self.assertEqual(night[0]["index1"], 7)
            else:
                self.assertEqual(night, [])

    def test_thyajyam_all_27_offsets_and_kari_naal_34_days(self) -> None:
        self.assertEqual(len(THYAJYAM_OFFSETS), 27)
        self.assertEqual(THYAJYAM_OFFSETS[18], 56)  # Moola
        self.assertEqual(THYAJYAM_OFFSETS[24], 16)  # Purva Bhadrapada

        rise = 1_800_000_000_000
        next_rise = rise + 24 * 3_600_000
        moola = compute_thyajyam_windows(
            rise, next_rise, [{"nakshatraIndex0": 18, "start": rise - 20 * 3_600_000, "end": rise + 5 * 3_600_000}]
        )
        self.assertEqual(len(moola), 1)
        self.assertEqual(moola[0]["offsetGhatis"], 56)
        self.assertIn("20", moola[0]["noteTa"])

        self.assertEqual(sum(len(s) for s in KARI_NAAL_DAYS_BY_MONTH), 34)
        self.assertTrue(evaluate_kari_naal(8, 6)["isKariNaal"])
        self.assertTrue(evaluate_kari_naal(8, 11)["isKariNaal"])
        self.assertFalse(evaluate_kari_naal(8, 10)["isKariNaal"])
        aip20 = evaluate_kari_naal(6, 20)
        self.assertTrue(aip20["isKariNaal"])
        self.assertTrue(aip20["hasVariantNote"])

    def test_advisory_edge_dates_do_not_fabricate_boundaries(self) -> None:
        rise = 1_800_000_000_000
        next_rise = rise + 24 * 3_600_000

        brahma_edge = compute_brahma_muhurtham(None, rise)
        self.assertFalse(brahma_edge["available"])
        self.assertIsNone(brahma_edge["start"])
        self.assertIsNone(brahma_edge["end"])

        # Only one event inside [rise, next_rise]: neither before nor after has a verified full span
        spans = build_full_nakshatra_spans(rise, next_rise, 0, [(rise + 10 * 3_600_000, 1)])
        self.assertEqual(len(spans), 2)
        self.assertIsNone(spans[0]["start"])
        self.assertIsNone(spans[1]["end"])
        self.assertTrue(all(s.get("unavailableReasonTa") for s in spans))
        self.assertEqual(compute_thyajyam_windows(rise, next_rise, spans), [])


if __name__ == "__main__":
    unittest.main()
