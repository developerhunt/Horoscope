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


class SolarTests(unittest.TestCase):
    def test_tithi_boundaries(self):
        from backend.main import lunar_day
        self.assertIn('பிரதமை', lunar_day(359, 0))
        self.assertIn('பௌர்ணமி', lunar_day(0, 179))
        self.assertIn('தேய்பிறை', lunar_day(0, 180))
        self.assertIn('அமாவாசை', lunar_day(10, 9))

    def test_solar_intervals_and_polar_day(self):
        from backend.main import solar_birth_details
        morning = datetime(2000, 1, 2, 0, 5, tzinfo=pytz.utc)
        sunrise, day, points = solar_birth_details(morning, 13.08, 80.27, 'Asia/Kolkata')
        self.assertTrue(sunrise.startswith('06:'))
        self.assertFalse(day)
        self.assertEqual(len(points), 2)
        _, _, earlier = solar_birth_details(morning.replace(hour=0, minute=0), 13.08, 80.27, 'Asia/Kolkata')
        self.assertEqual(points, earlier)
        _, day, points = solar_birth_details(morning.replace(month=6), 80, 16, 'Arctic/Longyearbyen')
        self.assertTrue(day)
        self.assertEqual(points, [])
