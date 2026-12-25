"""Pure-stdlib Python unit tests for Panchapakshi engine (Agastya 1879)."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.tamil_panchapakshi import (
    ACTIVITIES,
    BIRDS,
    bird_for_star_index,
    derive_phase_from_tithi,
    get_meta,
    get_schedule,
)

RISE = 1_797_728_400_000
SET = RISE + 11 * 3_600_000 + 30 * 60_000
NEXT_RISE = SET + 12 * 3_600_000 + 31 * 60_000


class TestPanchapakshiPure(unittest.TestCase):
    def test_all_700_slots_are_permutations_and_gap_free(self) -> None:
        expected = sorted(ACTIVITIES)
        slots = 0
        for phase in ("waxing", "waning"):
            for wd in range(7):
                sched = get_schedule(phase, wd, RISE, SET, NEXT_RISE)
                self.assertEqual(len(sched["dayJamams"]), 5)
                self.assertEqual(len(sched["nightJamams"]), 5)

                self.assertEqual(sched["dayJamams"][0]["startMs"], RISE)
                self.assertEqual(sched["dayJamams"][4]["endMs"], SET)
                self.assertEqual(sched["nightJamams"][0]["startMs"], SET)
                self.assertEqual(sched["nightJamams"][4]["endMs"], NEXT_RISE)
                for i in range(4):
                    self.assertEqual(sched["dayJamams"][i]["endMs"], sched["dayJamams"][i + 1]["startMs"])
                    self.assertEqual(sched["nightJamams"][i]["endMs"], sched["nightJamams"][i + 1]["startMs"])

                for half in (sched["dayJamams"], sched["nightJamams"]):
                    for j in half:
                        self.assertEqual(sorted(j["activities"][b] for b in BIRDS), expected)
                        slots += len(BIRDS)
                    for b in BIRDS:
                        self.assertEqual(sorted(j["activities"][b] for j in half), expected)

        self.assertEqual(slots, 700)

    def test_benchmarks_and_meta(self) -> None:
        sun_wax = get_schedule("waxing", 0, RISE, SET, NEXT_RISE, bird="crow")
        self.assertEqual(
            sun_wax["dayJamams"][0]["activities"],
            {"vulture": "eat", "owl": "walk", "crow": "rule", "cock": "sleep", "peacock": "die"},
        )
        self.assertEqual(sun_wax["dayJamams"][0]["selectedActivity"], "rule")
        self.assertEqual(sun_wax["paduBird"], "owl")

        mon_wan = get_schedule("waning", 1, RISE, SET, NEXT_RISE, star_index1=27)
        self.assertEqual(mon_wan["selectedBird"], "peacock")
        self.assertEqual(
            mon_wan["dayJamams"][0]["activities"],
            {"peacock": "eat", "owl": "walk", "cock": "rule", "vulture": "sleep", "crow": "die"},
        )
        self.assertEqual(mon_wan["paduBird"], "owl")

        meta = get_meta()
        self.assertEqual(meta["validation"]["combinations"], 700)
        self.assertFalse(meta["validation"]["physicalScanIndependentlyVerified"])

    def test_star_groups_and_phase_validation(self) -> None:
        self.assertEqual(bird_for_star_index(1), "vulture")
        self.assertEqual(bird_for_star_index(5), "vulture")
        self.assertEqual(bird_for_star_index(6), "owl")
        self.assertEqual(bird_for_star_index(11), "owl")
        self.assertEqual(bird_for_star_index(12), "crow")
        self.assertEqual(bird_for_star_index(16), "crow")
        self.assertEqual(bird_for_star_index(17), "cock")
        self.assertEqual(bird_for_star_index(21), "cock")
        self.assertEqual(bird_for_star_index(22), "peacock")
        self.assertEqual(bird_for_star_index(27), "peacock")

        self.assertEqual(derive_phase_from_tithi(0), "waxing")
        self.assertEqual(derive_phase_from_tithi(14), "waxing")
        self.assertEqual(derive_phase_from_tithi(15), "waning")
        self.assertEqual(derive_phase_from_tithi(29), "waning")

        with self.assertRaises(ValueError):
            bird_for_star_index(0)
        with self.assertRaises(ValueError):
            derive_phase_from_tithi(30)
        with self.assertRaises(ValueError):
            get_schedule("waxing", 0, SET, RISE, NEXT_RISE)


if __name__ == "__main__":
    unittest.main()
