"""FastAPI integration tests for /api/tools/* endpoints (skips if fastapi absent)."""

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
    from backend.tamil_tools.router import build_tools_router

    FASTAPI_AVAILABLE = True
except ImportError:
    FASTAPI_AVAILABLE = False


@unittest.skipUnless(FASTAPI_AVAILABLE, "fastapi not installed in this environment")
class TestToolsApiRoutes(unittest.TestCase):
    def setUp(self) -> None:
        app = FastAPI()
        app.include_router(build_tools_router())
        self.app = app
        self.client = TestClient(app)

    def test_tools_openapi_routes_registered(self) -> None:
        paths = set(self.app.openapi()["paths"])
        for route in (
            "/api/tools/meta",
            "/api/tools/emi",
            "/api/tools/interest",
            "/api/tools/gst",
            "/api/tools/discount",
            "/api/tools/percentage",
            "/api/tools/cash",
            "/api/tools/date-diff",
            "/api/tools/unit-convert",
            "/api/tools/bmi",
        ):
            self.assertIn(route, paths)

    def test_tools_endpoints_and_422_validation(self) -> None:
        meta = self.client.get("/api/tools/meta")
        self.assertEqual(meta.status_code, 200)
        self.assertTrue(meta.json()["ready"])
        self.assertFalse(meta.json()["storesPersonalData"])

        emi = self.client.post(
            "/api/tools/emi", json={"principal": 100000, "annualRatePct": 12, "tenureMonths": 12}
        )
        self.assertEqual(emi.status_code, 200)
        self.assertEqual(emi.json()["monthlyEmi"], 8884.88)

        bad_temp = self.client.post(
            "/api/tools/unit-convert",
            json={"category": "temperature", "value": -300, "fromUnit": "C", "toUnit": "K"},
        )
        self.assertEqual(bad_temp.status_code, 422)

        bad_div0 = self.client.post(
            "/api/tools/percentage", json={"mode": "what_percent", "a": 5, "b": 0}
        )
        self.assertEqual(bad_div0.status_code, 422)


if __name__ == "__main__":
    unittest.main()
