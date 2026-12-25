"""Full FastAPI + Skyfield DE421 integration tests for /api/calendar/...

Executes automatically when backend/requirements.txt is installed (local
scripts/serve.py .venv or CI). Gracefully skips with an explicit message in
runtimes without FastAPI / Skyfield (such as Vite-only sandbox previews).
"""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

try:
    from fastapi.testclient import TestClient
    import skyfield  # noqa: F401
    from backend.main import app

    DEPS_AVAILABLE = True
    SKIP_REASON = ""
except Exception as exc:  # pragma: no cover
    DEPS_AVAILABLE = False
    SKIP_REASON = f"FastAPI/Skyfield runtime unavailable: {exc}"

GOLDEN_PATH = ROOT / "tests" / "fixtures" / "calendar_golden.json"


def _clock_diff_minutes(actual_hhmm: str, expected_hhmm: str) -> int:
    ah, am = map(int, actual_hhmm.split(" ")[0].split(":"))
    eh, em = map(int, expected_hhmm.split(" ")[0].split(":"))
    diff = abs((ah * 60 + am) - (eh * 60 + em))
    return min(diff, 1440 - diff)


@unittest.skipUnless(DEPS_AVAILABLE, SKIP_REASON)
class TestCalendarApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)
        cls.golden = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))

    def test_meta_and_validation_bounds(self) -> None:
        r = self.client.get("/api/calendar/meta")
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertEqual(len(body["locations"]), 6)
        self.assertFalse(body["acceptsBirthData"])
        self.assertIn("drik", body["methods"])
        self.assertIn("vakya", body["methods"])

        # Strict validation rejects bad dates, out-of-range, bad location, bad method
        self.assertEqual(self.client.get("/api/calendar/day?date=1999-12-31&location=0").status_code, 400)
        self.assertEqual(self.client.get("/api/calendar/day?date=2050-01-01&location=0").status_code, 400)
        self.assertEqual(self.client.get("/api/calendar/day?date=not-a-date&location=0").status_code, 400)
        self.assertEqual(self.client.get("/api/calendar/day?date=2026-12-25&location=99").status_code, 400)
        self.assertEqual(self.client.get("/api/calendar/day?date=2026-12-25&location=Mars").status_code, 400)
        self.assertEqual(self.client.get("/api/calendar/day?date=2026-12-25&method=invalid").status_code, 422)
        self.assertEqual(
            self.client.get("/api/calendar/month?start=2026-01-01&end=2026-04-01&location=0").status_code,
            400,
        )

    def test_drik_and_vakya_dec25_golden_parity(self) -> None:
        tol = self.golden["methodSeparation"]["drikToleranceMinutes"]
        rd = self.client.get("/api/calendar/day?date=2026-12-25&location=0&method=drik")
        self.assertEqual(rd.status_code, 200)
        drik = rd.json()
        self.assertEqual(drik["tamil"]["index"], 8)
        self.assertEqual(drik["tamil"]["day"], 10)
        dw_drik = next(e for e in drik["events"][0] if e["index"] == 17)
        pu_drik = next(e for e in drik["events"][1] if e["index"] == 7)
        self.assertLessEqual(_clock_diff_minutes(dw_drik["localClock"], "23:26"), tol)
        self.assertLessEqual(_clock_diff_minutes(pu_drik["localClock"], "22:50"), tol)

        rv = self.client.get("/api/calendar/day?date=2026-12-25&location=0&method=vakya")
        self.assertEqual(rv.status_code, 200)
        vakya = rv.json()
        dw_v = next(e for e in vakya["events"][0] if e["index"] == 17)
        pu_v = next(e for e in vakya["events"][1] if e["index"] == 7)
        self.assertEqual(dw_v["localClock"], "03:29 (+1 நாள்)")
        self.assertEqual(dw_v["sourceNazhigaiVinadi"], "52:35")
        self.assertEqual(dw_v["pambuClock"]["label"], "03:02 (+1 நாள்)")
        self.assertEqual(pu_v["localClock"], "02:56 (+1 நாள்)")
        self.assertEqual(pu_v["sourceNazhigaiVinadi"], "51:12")
        self.assertEqual(pu_v["pambuClock"]["label"], "02:29 (+1 நாள்)")

        # Exact 0 ms UTC equality across London & New York
        rl = self.client.get("/api/calendar/day?date=2026-12-25&location=4&method=vakya").json()
        rn = self.client.get("/api/calendar/day?date=2026-12-25&location=5&method=vakya").json()
        dw_l = next(e for e in rl["events"][0] if e["index"] == 17)
        dw_n = next(e for e in rn["events"][0] if e["index"] == 17)
        self.assertEqual(dw_l["at"], dw_v["at"])
        self.assertEqual(dw_n["at"], dw_v["at"])
        self.assertEqual(dw_l["localClock"], "21:59")
        self.assertEqual(dw_n["localClock"], "16:59")

    def test_month_observances_and_dst_dates(self) -> None:
        rm = self.client.get("/api/calendar/month?start=2026-12-01&end=2027-01-01&location=0&method=drik")
        self.assertEqual(rm.status_code, 200)
        sums = rm.json()["summaries"]
        self.assertEqual([b["key"] for b in sums["2026-12-13"]["ritualBadges"]].count("vinayaka_chaturthi"), 1)
        self.assertEqual([b["key"] for b in sums["2026-12-13"]["ritualBadges"]].count("thiruvonam"), 1)
        self.assertEqual([b["key"] for b in sums["2026-12-21"]["ritualBadges"]].count("pradosham"), 1)
        self.assertEqual([b["key"] for b in sums["2026-12-21"]["ritualBadges"]].count("karthigai"), 1)
        self.assertNotIn("skanda_sashti", [b["key"] for b in sums["2026-12-29"]["ritualBadges"]])

        for dst_case in self.golden["dstCheckDates"]:
            loc_idx = 5 if dst_case["zone"] == "America/New_York" else 4
            r = self.client.get(f"/api/calendar/day?date={dst_case['iso']}&location={loc_idx}&method=drik")
            self.assertEqual(r.status_code, 200, dst_case)
            self.assertGreater(r.json()["set"], r.json()["rise"])

    def test_existing_horoscope_route_preserved(self) -> None:
        routes = set(app.openapi()['paths'])  # Includes lazy/nested FastAPI router paths
        self.assertIn("/api/v1/generate-horoscope", routes)
        self.assertIn("/api/calendar/day", routes)
        self.assertIn("/api/calendar/month", routes)
        self.assertIn("/api/calendar/meta", routes)
        self.assertIn("/api/calendar/year-jump", routes)


if __name__ == "__main__":
    unittest.main()
