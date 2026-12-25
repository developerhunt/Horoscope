"""Independent end-to-end checks for the second calendar feature batch."""
import unittest
from fastapi.testclient import TestClient
from backend.main import app


class TestCalendarBatch2Api(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def get(self, path):
        response = self.client.get(path)
        self.assertEqual(response.status_code, 200, response.text[:500])
        return response.json()

    def test_official_reference_dates_scope_and_unavailable_year(self):
        reference = self.get("/api/calendar/reference?year=2027")
        holidays = reference["tnHolidays"]
        self.assertTrue(holidays["available"])
        self.assertEqual(len(holidays["holidays"]), 24)
        same_day = {h["id"] for h in holidays["holidays"] if h["date"] == "2027-08-15"}
        self.assertEqual(same_day, {"independence_day", "milad_un_nabi"})
        closing = [h for h in holidays["holidays"] if h["date"] == "2027-04-01"]
        self.assertEqual([h["scope"] for h in closing], ["bank_only"])
        self.assertFalse(self.get("/api/calendar/reference?year=2028")["tnHolidays"]["available"])
        self.assertTrue(reference["festivalReferences"]["available"])

    def test_muhurtham_yoga_and_republic_day_both_methods(self):
        for method in ("drik", "vakya"):
            with self.subTest(method=method):
                positive = self.get(f"/api/calendar/day?date=2027-01-20&location=Chennai&method={method}")
                self.assertTrue(positive["vivaha"]["eligible"])
                self.assertTrue(positive["vivaha"]["windows"])
                for window in positive["vivaha"]["windows"]:
                    self.assertGreaterEqual(window["end"] - window["start"], 48 * 60 * 1000)
                    self.assertGreaterEqual(window["start"], positive["solarLunar"]["rise"])
                    self.assertLessEqual(window["end"], positive["solarLunar"]["set"])
                segments = positive["amirthadi"]["segments"]
                self.assertEqual(segments[0]["start"], positive["solarLunar"]["rise"])
                self.assertEqual(segments[-1]["end"], positive["solarLunar"]["nextRise"])
                for prev, current in zip(segments, segments[1:]):
                    self.assertEqual(prev["end"], current["start"])
                negative = self.get(f"/api/calendar/day?date=2027-01-26&location=Chennai&method={method}")
                self.assertFalse(negative["vivaha"]["eligible"])
                self.assertIn("republic_day", [h["id"] for h in negative["tnHolidays"]])

    def test_pongal_festival_and_civil_holiday_in_month(self):
        month = self.get("/api/calendar/month?start=2027-01-14&end=2027-01-17&location=0&method=drik")
        self.assertIn(("2027-01-15", "pongal"), {(h["date"], h["id"]) for h in month["tnHolidays"]})
        self.assertIn(("2027-01-14", "bhogi"), {(f["date"], f["id"]) for f in month["festivalReferences"]})
        self.assertIn(("2027-01-15", "pongal"), {(f["date"], f["id"]) for f in month["festivalReferences"]})


if __name__ == "__main__":
    unittest.main()
