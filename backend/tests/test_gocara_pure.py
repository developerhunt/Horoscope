"""Pure-stdlib Python unit tests for Brihat Samhita 104.4 gocara classifier and holiday JSON preservation."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.tamil_gocara import (
    classify_transit,
    get_meta,
    get_saturn_moon_labels,
    house_from_moon,
    load_dataset,
)


class TestGocaraPure(unittest.TestCase):
    def test_bs_104_4_testcases_and_full_matrix(self) -> None:
        ds = load_dataset()
        for tc in ds["testCases"]:
            self.assertEqual(house_from_moon(tc["transitSign0"], tc["natalMoonSign0"]), tc["house"])
            res = classify_transit(tc["planet"], tc["transitSign0"], tc["natalMoonSign0"])
            self.assertEqual(res["house"], tc["house"])
            self.assertTrue(res["coveredBySource"])
            self.assertEqual(res["favourable"], tc["favourable"])

        fav_map = ds["traditionallyFavourableHouses"]
        for planet, fav_houses in fav_map.items():
            for moon in range(12):
                for transit in range(12):
                    res = classify_transit(planet, transit, moon)
                    expected_house = ((transit - moon + 12) % 12) + 1
                    self.assertEqual(res["house"], expected_house)
                    self.assertEqual(res["favourable"], expected_house in fav_houses)
                    self.assertTrue(res["coveredBySource"])

        for node in ("Rahu", "Ketu"):
            res = classify_transit(node, 2, 0)
            self.assertFalse(res["coveredBySource"])
            self.assertIsNone(res["favourable"])

    def test_sade_sati_ashtama_and_validation(self) -> None:
        self.assertTrue(get_saturn_moon_labels(11, 0)["isSadeSati"])
        self.assertTrue(get_saturn_moon_labels(0, 0)["isSadeSati"])
        self.assertTrue(get_saturn_moon_labels(1, 0)["isSadeSati"])
        self.assertFalse(get_saturn_moon_labels(2, 0)["isSadeSati"])
        self.assertTrue(get_saturn_moon_labels(7, 0)["isAshtamaSaturn"])
        self.assertFalse(get_saturn_moon_labels(7, 0)["isSadeSati"])

        meta = get_meta()
        self.assertEqual(meta["source"]["chapter"], 104)
        self.assertEqual(meta["source"]["verse"], 4)

        with self.assertRaises(ValueError):
            house_from_moon(12, 0)
        with self.assertRaises(ValueError):
            classify_transit("Pluto", 0, 0)

    def test_verified_tn_holidays_json_preserved(self) -> None:
        path = ROOT / "backend" / "tamil_calendar" / "data" / "tn_holidays_2026_2027.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        self.assertEqual(len(data["years"]["2026"]), 24)
        self.assertEqual(len(data["years"]["2027"]), 24)
        self.assertEqual(len(data["amendments"]["2026"]), 1)
        aug15 = [e for e in data["years"]["2027"] if e["date"] == "2027-08-15"]
        self.assertEqual(sorted(e["id"] for e in aug15), ["independence_day", "milad_un_nabi"])


if __name__ == "__main__":
    unittest.main()
