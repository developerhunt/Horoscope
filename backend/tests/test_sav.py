import unittest

from backend import main


class SavTests(unittest.TestCase):
    def test_raw_sav_by_sign(self):
        for dob, tob in [("1995-05-15", "10:30"), ("2024-06-17", "01:30")]:
            with self.subTest(tob=tob):
                chart = main.generate_horoscope_endpoint(main.HoroscopeInput(
                    name="Synthetic SAV fixture", gender="ஆண்", dob=dob, tob=tob,
                    pob="Chennai, Tamil Nadu", lat="13° 05' N", lon="80° 16' E",
                    timezone="Asia/Kolkata", nodeCalculation="mean"
                )).model_dump()
                detail = chart["ashtakavarga"]
                scores = detail["sarvashtakavarga"]
                self.assertEqual(len(detail["planetScores"]), 7)
                self.assertEqual(scores, [sum(row["bindus"][i] for row in detail["planetScores"])
                                          for i in range(12)])
                self.assertEqual(sum(scores), 337)
                for boxes in (chart["rasiChart"], chart["divisionalCharts"]["D1"]["boxes"]):
                    self.assertEqual(len(boxes), 12)
                    self.assertEqual({b["id"]: b.get("ashtakavargaBindu") for b in boxes},
                                     dict(enumerate(scores)))
