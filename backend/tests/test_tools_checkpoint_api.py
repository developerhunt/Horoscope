"""Independent smoke test against the real application, not a test-only router."""
import unittest
from fastapi.testclient import TestClient
from backend.main import app

class TestToolsCheckpoint(unittest.TestCase):
    def test_real_app_tools_api_and_legacy_calendar(self):
        client = TestClient(app)
        paths = app.openapi()["paths"]
        self.assertIn("/api/calendar/day", paths)
        self.assertIn("/api/tools/emi", paths)
        for route, body, key, expected in [
            ("emi", {"principal": 100000, "annualRatePct": 12, "tenureMonths": 12}, "monthlyEmi", 8884.88),
        ]:
            result = client.post("/api/tools/" + route, json=body)
            self.assertEqual(result.status_code, 200, result.text[:500])
            self.assertAlmostEqual(result.json()[key], expected, places=2)
        self.assertEqual(client.get("/api/tools/meta").status_code, 200)
