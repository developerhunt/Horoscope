"""Emit independent daily-calendar fixtures with the backend's JPL DE421 kernel."""
import json
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np
from skyfield.api import load, load_file
from skyfield.framelib import ecliptic_frame
from skyfield_data import get_skyfield_data_path

TIMESCALE = load.timescale()
KERNEL = load_file(str(Path(get_skyfield_data_path()) / "de421.bsp"))
CASES = [
    ("கோயம்புத்தூர்", 11.0168, 76.9558, "Asia/Kolkata", "2027-01-01"),
    ("கோயம்புத்தூர்", 11.0168, 76.9558, "Asia/Kolkata", "2024-04-14"),
    ("லண்டன்", 51.5074, -0.1278, "Europe/London", "2024-03-30"),
    ("நியூ யார்க்", 40.7128, -74.006, "America/New_York", "2024-11-02"),
]


def sample(seconds, latitude, longitude):
    times = TIMESCALE.from_datetimes([datetime.fromtimestamp(s, ZoneInfo("UTC")) for s in seconds])
    earth = KERNEL["earth"].at(times)
    sun = earth.observe(KERNEL["sun"]).apparent()
    ra, dec, _ = sun.radec(epoch="date")
    hour_angle = np.radians(times.gast * 15 + longitude - ra.hours * 15)
    alt = (np.sin(np.radians(latitude)) * np.sin(dec.radians)
           + np.cos(np.radians(latitude)) * np.cos(dec.radians) * np.cos(hour_angle))
    solar = sun.frame_latlon(ecliptic_frame)[1].degrees
    lunar = earth.observe(KERNEL["moon"]).apparent().frame_latlon(ecliptic_frame)[1].degrees
    t = (times.tt - 2451545) / 36525
    ayanamsa = 23.857092 + 1.396971*t + 0.000308*t*t
    phase = (lunar - solar) % 360
    moon = (lunar - ayanamsa) % 360
    return np.array([
        alt >= 0, phase // 12, moon // (360/27), moon // (360/108),
        (lunar + solar - 2*ayanamsa) % 360 // (360/27), phase // 6,
    ])


def reference(place, latitude, longitude, zone, date):
    midnight = datetime.fromisoformat(date).replace(tzinfo=ZoneInfo(zone)).timestamp()
    times = midnight + np.arange(0, 54*60, 3) * 60
    values = sample(times, latitude, longitude)
    kinds, brackets = np.where(values[:, 1:] != values[:, :-1])
    lo, hi = times[brackets], times[brackets + 1]
    for _ in range(10):
        mid = (lo + hi) / 2
        samples = sample(mid, latitude, longitude)[kinds, np.arange(len(kinds))]
        same = samples == values[kinds, brackets]
        lo, hi = np.where(same, mid, lo), np.where(same, hi, mid)

    solar = sorted(hi[kinds == 0])[:3]
    rise, _, next_rise = solar
    initial = sample([rise + 2], latitude, longitude)[1:, 0].astype(int).tolist()
    events = [[] for _ in range(5)]
    for kind, bracket, instant in zip(kinds, brackets, hi):
        if kind and rise < instant < next_rise:
            events[kind - 1].append([round(instant * 1000), int(values[kind, bracket + 1])])
    return dict(place=place, date=date, solar=[round(t*1000) for t in solar],
                initial=initial, events=events)


if __name__ == "__main__":
    print(json.dumps([reference(*c) for c in CASES], ensure_ascii=False, indent=2))
