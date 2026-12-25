"""FastAPI route tests for Panchapakshi, Thirukkural, and Gocara additive routers.

Skips cleanly in sandbox environments where fastapi/TestClient are not installed.
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

try:
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from backend.tamil_panchapakshi.router import build_panchapakshi_router
    from backend.tamil_library.router import build_library_router
    from backend.tamil_gocara.router import build_gocara_router

    HAS_FASTAPI = True
except ImportError:
    HAS_FASTAPI = False


@unittest.skipUnless(HAS_FASTAPI, "fastapi not installed in this environment")
class TestPanchapakshiLibraryAndGocaraApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        app = FastAPI()
        app.include_router(build_panchapakshi_router())
        app.include_router(build_library_router())
        app.include_router(build_gocara_router())
        cls.app = app
        cls.client = TestClient(app)

    def test_openapi_routes_registered_without_aathichudi(self) -> None:
        routes = set(self.app.openapi()["paths"])
        expected = {
            "/api/panchapakshi/meta",
            "/api/panchapakshi/schedule",
            "/api/library/meta",
            "/api/library/daily-kural",
            "/api/library/thirukkural",
            "/api/library/search",
            "/api/gocara/meta",
            "/api/gocara/classify",
            "/api/gocara/daily",
            "/api/gocara/ingresses",
        }
        self.assertTrue(expected.issubset(routes))
        self.assertNotIn("/api/library/aathichudi", routes)

    def test_panchapakshi_endpoints(self) -> None:
        r_meta = self.client.get("/api/panchapakshi/meta")
        self.assertEqual(r_meta.status_code, 200)
        self.assertEqual(r_meta.json()["validation"]["combinations"], 700)

        rise = 1_797_728_400_000
        set_ms = rise + 40_000_000
        next_rise = set_ms + 46_000_000
        r_sched = self.client.get(
            "/api/panchapakshi/schedule",
            params={"phase": "waxing", "weekday": 0, "riseMs": rise, "setMs": set_ms, "nextRiseMs": next_rise, "bird": "crow"},
        )
        self.assertEqual(r_sched.status_code, 200)
        self.assertEqual(r_sched.json()["dayJamams"][0]["selectedActivity"], "rule")

    def test_library_endpoints(self) -> None:
        r_meta = self.client.get("/api/library/meta")
        self.assertEqual(r_meta.status_code, 200)
        self.assertNotIn("aathichudi", r_meta.json())
        self.assertEqual(r_meta.json()["thirukkural"]["validation"]["total"], 1330)

        r_daily = self.client.get("/api/library/daily-kural", params={"date": "1970-01-01"})
        self.assertEqual(r_daily.status_code, 200)
        self.assertEqual(r_daily.json()["verse"]["number"], 1)

        r_search = self.client.get("/api/library/search", params={"q": "அகர முதல"})
        self.assertEqual(r_search.status_code, 200)
        self.assertTrue(any(h["verse"]["number"] == 1 for h in r_search.json()["thirukkural"]))

    def test_gocara_meta_and_classify(self) -> None:
        r_meta = self.client.get("/api/gocara/meta")
        self.assertEqual(r_meta.status_code, 200)
        self.assertEqual(r_meta.json()["source"]["chapter"], 104)

        r_cls = self.client.get(
            "/api/gocara/classify",
            params={"planet": "Sun", "transitSign0": 0, "natalMoonSign0": 10},
        )
        self.assertEqual(r_cls.status_code, 200)
        self.assertEqual(r_cls.json()["house"], 3)
        self.assertTrue(r_cls.json()["favourable"])

        r_rahu = self.client.get(
            "/api/gocara/classify",
            params={"planet": "Rahu", "transitSign0": 10, "natalMoonSign0": 10},
        )
        self.assertEqual(r_rahu.status_code, 200)
        self.assertIsNone(r_rahu.json()["favourable"])


if __name__ == "__main__":
    unittest.main()
