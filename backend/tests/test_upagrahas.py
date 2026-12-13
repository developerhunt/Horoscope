import json
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

import pytz

from backend import main

CASES = json.loads((Path(__file__).parents[2] / "tests/upagrahas.json").read_text())


class UpagrahaTests(unittest.TestCase):
    def test_weekdays(self):
        for day, units, indices in [
            (True, [26, 22, 18, 14, 10, 6, 2], [7, 6, 5, 4, 3, 2, 1]),
            (False, [10, 6, 2, 26, 22, 18, 14], [3, 2, 1, 7, 6, 5, 4])
        ]:
            for weekday in range(7):
                self.assertEqual(main.portions(weekday, day), (units[weekday]/30, indices[weekday]))

    def test_swiss_reference_and_boxes(self):
        for case in CASES:
            with self.subTest(case=case["dob"]):
                fields = {k: case[k] for k in ("dob", "tob", "pob", "lat", "lon", "timezone")}
                chart = main.generate_horoscope_endpoint(main.HoroscopeInput(name="Synthetic", **fields))
                self.assertEqual([p["signIndex"] for p in chart.upagrahas], case["signs"])
                for p, expected in zip(chart.upagrahas, case["expected"]):
                    self.assertLessEqual(abs(p["rawLongitude"] - expected), 0.1)
                    instant = datetime.fromisoformat(p["eventLocal"])
                    self.assertLessEqual(datetime.fromisoformat(case["start"]), instant)
                    self.assertLess(instant, datetime.fromisoformat(case["end"]))
                data = chart.model_dump()
                for boxes in [data["rasiChart"], data["divisionalCharts"]["D1"]["boxes"]]:
                    self.assertEqual([b["id"] for b in boxes for label in b["planets"] if label == "மாந்தி"],
                                     [case["signs"][0]])

    def test_horizon_boundaries(self):
        lat, lon = 13.0827, 80.2707
        start = datetime.fromisoformat(CASES[0]["start"]).timestamp()*1000
        events = main.solar_crossings(int(start), lat, lon)
        for text in ("start", "end"):
            expected = datetime.fromisoformat(CASES[0][text]).timestamp()*1000
            event = next(ms for ms, _ in events if abs(ms - expected) < 10000)
            def point(delta):
                utc = datetime.fromtimestamp((event + delta)/1000, pytz.utc)
                return main.solar_birth_details(utc, lat, lon, "Asia/Kolkata")[2][0]["eventLocal"]
            self.assertNotEqual(point(-1), point(0))
            self.assertEqual(point(0), point(1))

    def test_unavailable(self):
        utc = datetime(2024, 6, 16, tzinfo=pytz.utc)
        self.assertEqual(main.solar_birth_details(utc, 78, 15, "Arctic/Longyearbyen")[2], [])
        with patch.object(main, "get_skyfield_data", return_value=(None, None)):
            self.assertEqual(main.solar_birth_details(utc, 13, 80, "Asia/Kolkata")[2], [])

    def test_unrounded_sign(self):
        for point, sign in zip(main.format_upagrahas(29.999999, 359.999999), (0, 11)):
            self.assertEqual(point["signIndex"], sign)
            self.assertLess(point["rawLongitude"], (sign+1)*30)
            self.assertTrue(point["degreeFormatted"].startswith("29°"))
