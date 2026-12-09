import json
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from backend import main

CASES = json.loads(Path(__file__).with_name("reference_charts.json").read_text())


class BirthChartTests(unittest.TestCase):
    def chart(self, data):
        return main.generate_horoscope_endpoint(main.HoroscopeInput(**data))

    def test_mandi_in_chart_boxes_only(self):
        for case in CASES:
            chart = self.chart(case["input"]).model_dump()
            point = next(p for p in chart["upagrahas"] if p["nameEnglish"] == "Mandi")
            lon = point["rawLongitude"]
            for div, boxes in [(1, chart["rasiChart"]), (9, chart["navamsamChart"])] + [
                (d["division"], d["boxes"]) for d in chart["divisionalCharts"].values()
            ]:
                self.assertEqual([b["id"] for b in boxes if "மாந்தி" in b["planets"]],
                                 [main.calculate_divisional_sign(lon, div)])
            self.assertFalse(any(p["planet"] == "மாந்தி" for p in chart["planetaryDegrees"]))

    def test_reference_charts(self):
        for case in CASES:
            with self.subTest(case=case["input"]):
                chart = self.chart(case["input"])
                self.assertTrue(chart.model_dump_json())
                self.assertIn(case["utc"], chart.basicDetails.tob)
                ordered = chart.planetaryDegrees[1:] + chart.planetaryDegrees[:1]
                self.assertEqual(len(ordered), 10)
                for planet, expected in zip(ordered, case["degrees"]):
                    error = abs((planet.rawLongitude - expected + 180) % 360 - 180)
                    self.assertLess(error * 60, 0.5)
                    self.assertEqual(planet.rasi_index, int(expected / 30))
                    quarter = int(expected * 108 / 360)
                    self.assertEqual(planet.pada, quarter % 4 + 1)
                    self.assertEqual(planet.star, main.NAKSHATRAS[quarter // 4])
                    self.assertEqual(main.get_navamsam_sign(planet.rawLongitude), quarter % 12)
                moon = case["degrees"][1]
                star = int(moon * 27 / 360)
                years = (7, 20, 6, 10, 7, 18, 16, 19, 17)[star % 9]
                expected_days = years * (1 - (moon * 27 / 360 % 1)) * 360
                info = main.get_nakshatra_info(ordered[1].rawLongitude)
                days = info["balanceYears"] * 360 + info["balanceMonths"] * 30 + info["balanceDays"]
                self.assertLessEqual(abs(days - expected_days), 3)
                true = self.chart(dict(case["input"], nodeCalculation="true"))
                node = next(p for p in true.planetaryDegrees if p.planet == "ராகு")
                self.assertLess(abs((node.rawLongitude-case["trueNode"]+180)%360-180)*60, 1)

    def test_invalid_inputs(self):
        for changes in (dict(lat="91"), dict(lon="bad"), dict(dob="2000-02-30"),
                        dict(timezone="unknown"), dict(tob="24:00"),
                        dict(timezone="Europe/London", dob="2020-03-29", tob="01:30"),
                        dict(timezone="Europe/London", dob="2020-10-25", tob="01:30"),
                        dict(dob="1800-01-01")):
            with self.subTest(changes=changes), self.assertRaises(HTTPException) as error:
                self.chart(dict(CASES[0]["input"], **changes))
            self.assertEqual(error.exception.status_code, 422)

    def test_unavailable_ephemeris(self):
        with patch.object(main, "get_skyfield_data", return_value=(None, None)):
            with self.assertRaises(HTTPException) as error:
                self.chart(CASES[0]["input"])
            self.assertEqual(error.exception.status_code, 503)
