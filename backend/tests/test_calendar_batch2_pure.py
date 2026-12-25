"""Pure-stdlib Python tests for Amirthadi Yogam, Vivaha screening, TN holidays, and festival references."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.tamil_calendar.muhurtham import (
    AMIRTHADI_AMRITHA_SETS,
    AMIRTHADI_MARANA_SETS,
    VIVAHA_MIN_DURATION_MS,
    build_amirthadi_segments,
    classify_amirthadi,
    evaluate_vivaha_candidates,
    get_festival_references_for_date,
    get_festival_references_for_year,
    get_tn_holidays_for_date,
    get_tn_holidays_for_year,
    is_vishti_karana,
)


class TestCalendarBatch2Pure(unittest.TestCase):
    def test_amirthadi_all_189_pairs_no_overlap(self) -> None:
        total = 0
        for wd in range(7):
            self.assertEqual(len(AMIRTHADI_AMRITHA_SETS[wd] & AMIRTHADI_MARANA_SETS[wd]), 0)
            for nak1 in range(1, 28):
                got = classify_amirthadi(wd, nak1)
                if nak1 in AMIRTHADI_AMRITHA_SETS[wd]:
                    self.assertEqual(got, "amirtha")
                elif nak1 in AMIRTHADI_MARANA_SETS[wd]:
                    self.assertEqual(got, "marana")
                else:
                    self.assertEqual(got, "siddha")
                total += 1
        self.assertEqual(total, 189)

    def test_amirthadi_segmentation_boundaries(self) -> None:
        rise = 1_800_000_000_000
        mid = rise + 10 * 3_600_000
        next_rise = rise + 24 * 3_600_000
        segs = build_amirthadi_segments(
            3, rise, next_rise, 0, [{"at": rise - 1000, "index": 0}, {"at": mid, "index": 2}]
        )
        self.assertEqual(len(segs), 2)
        self.assertEqual(segs[0]["yogaKey"], "marana")
        self.assertEqual(segs[1]["yogaKey"], "amirtha")
        self.assertEqual(segs[0]["end"], mid)
        self.assertEqual(segs[1]["start"], mid)

    def test_vivaha_exclusion_rules_and_48m_threshold(self) -> None:
        for i in range(60):
            self.assertEqual(is_vishti_karana(i), i in {7, 14, 21, 28, 35, 42, 49, 56})

        rise = 1_800_000_000_000
        set_ms = rise + 11 * 3_600_000
        rahu = {"start": rise + 4 * 3_600_000, "end": rise + int(5.5 * 3_600_000)}
        yama = {"start": rise + 7 * 3_600_000, "end": rise + int(8.5 * 3_600_000)}

        tue = evaluate_vivaha_candidates(
            "2027-01-26", 2, rise, set_ms, rahu, yama, 1, [], 3, [], 1, [], 9, []
        )
        self.assertFalse(tue["eligible"])
        self.assertIn("tuesday", tue["excludedReasons"])

        for t0 in (3, 8, 13, 14, 18, 23, 28, 29):
            res = evaluate_vivaha_candidates(
                "2027-01-20", 3, rise, set_ms, rahu, yama, t0, [], 3, [], 1, [], 9, []
            )
            self.assertFalse(res["eligible"])
            self.assertIn("tithi", res["excludedReasons"])

        short_win = evaluate_vivaha_candidates(
            "2027-01-20", 3, rise, set_ms, rahu, yama,
            1, [], 3, [{"at": rise + 47 * 60_000, "index": 5}], 1, [], 9, []
        )
        self.assertFalse(short_win["eligible"])
        self.assertIn("duration_under_48m", short_win["excludedReasons"])

        exact_48 = evaluate_vivaha_candidates(
            "2027-01-20", 3, rise, set_ms, rahu, yama,
            1, [], 3, [{"at": rise + VIVAHA_MIN_DURATION_MS, "index": 5}], 1, [], 9, []
        )
        self.assertTrue(exact_48["eligible"])
        self.assertEqual(exact_48["windows"][0]["durationMinutes"], 48)

    def test_shared_tn_holidays_and_festivals(self) -> None:
        y26 = get_tn_holidays_for_year(2026)
        y27 = get_tn_holidays_for_year(2027)
        y28 = get_tn_holidays_for_year(2028)
        self.assertTrue(y26["available"])
        self.assertEqual(len(y26["holidays"]), 24)
        self.assertEqual(len(y26["amendments"]), 1)
        self.assertEqual(y26["amendments"][0]["date"], "2026-11-09")
        self.assertEqual(y26["amendments"][0]["compensatingWorkingDay"], "2026-11-28")

        self.assertTrue(y27["available"])
        self.assertEqual(len(y27["holidays"]), 24)
        self.assertEqual(get_tn_holidays_for_date("2027-04-01")[0]["scope"], "bank_only")
        aug15 = get_tn_holidays_for_date("2027-08-15")
        self.assertEqual(sorted(h["id"] for h in aug15), ["independence_day", "milad_un_nabi"])

        self.assertFalse(y28["available"])
        self.assertTrue(bool(y28["messageTa"]))

        f26 = get_festival_references_for_year(2026)
        f27 = get_festival_references_for_year(2027)
        self.assertEqual(len(f26["festivals"]), 27)
        self.assertEqual(len(f27["festivals"]), 28)
        self.assertEqual(get_festival_references_for_date("2027-01-14")[0]["id"], "bhogi")
        self.assertEqual(get_festival_references_for_date("2027-01-15")[0]["id"], "pongal")
        self.assertIn("2026-09-04", get_festival_references_for_date("2026-09-03")[0]["civilDateNoteTa"])
        self.assertIn("2027-08-25", get_festival_references_for_date("2027-08-24")[0]["civilDateNoteTa"])
        self.assertFalse(get_festival_references_for_year(2028)["available"])


if __name__ == "__main__":
    unittest.main()
