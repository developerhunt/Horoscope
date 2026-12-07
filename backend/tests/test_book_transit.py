from datetime import datetime
import unittest

import pytz
from backend.main import calculate_ephemeris, pilgrimage_reading


class TransitReadingTests(unittest.TestCase):
    def test_natal_ketu_must_match_transiting_jupiter(self):
        when = datetime(2020, 8, 1, 12, tzinfo=pytz.utc)
        _, positions = calculate_ephemeris(when, 0, 0, "mean")
        jupiter = next(p["rawLon"] for p in positions if p["name"] == "குரு")
        self.assertIn("01-08-2020", pilgrimage_reading(when, jupiter)[0])
        self.assertEqual(pilgrimage_reading(when, (jupiter + 30) % 360), [])
