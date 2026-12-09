# Birth chart comparison

Base commit be6d215. The baseline uses the existing Skyfield backend with the same DE421 kernel and the form's original omitted timezone. The revised endpoint resolves the zone from coordinates. All figures are maximum absolute circular differences in arcminutes across Sun through Saturn, mean Rahu, Ketu and Lagna.

| Local birth time | Baseline | Revised |
|---|---:|---:|
| Chennai 1995-05-15 10:30 | 0.148 | 0.148 |
| Madurai 1998-05-18 00:02 | 0.134 | 0.134 |
| London 2000-07-01 12:00 BST | 2848.013 | 0.255 |
| Chennai 1995-05-15 00:38 and 00:39, Lagna sign transition | 0.148 | 0.148 |
| Chennai 1995-05-15 02:37 and 02:38, lunar quarter transition | 0.148 | 0.148 |

Reference positions use PySwissEph 2.10.3.2, Moshier, Lahiri sidereal mode, geocentric apparent longitude and the ascendant from houses_ex. The runtime uses Skyfield DE421 and the project's Lahiri polynomial. Maximum revised error for each body in the table sample, in order, was Sun 0.254, Moon 0.248, Mercury 0.255, Venus 0.254, Mars 0.255, Jupiter 0.247, Saturn 0.254, mean Rahu and Ketu each below 0.001, Lagna 0.087 arcminutes.

Install backend/requirements.txt and run python -m unittest discover -s backend/tests from the repository root. The fixtures include both node modes. Tests cover coordinates, UTC, sign, nakshatra, pada, D9, Moon-based birth dasa balance, DST gaps and overlaps, invalid dates, and unavailable ephemeris. The tested precision applies to the listed cases. Historical timezone-border changes and other epochs need further fixtures.

Deploy the FastAPI service behind /api/v1/generate-horoscope for chart generation. The DE421 kernel ships with the Python dependencies. Quick star-based porutham works locally. Ambiguous or nonexistent local times return a validation error.


### Mandi on the chart

The report uses the local sunrise/sunset interval surrounding birth and the weekday at its start. Gulika uses the ascendant at the beginning of Saturn's eighth and Mandi uses the midpoint. This is also the convention in the `gulika_longitude` and `maandi_longitude` functions of [PyJHora 5.0.6](https://pypi.org/project/PyJHora/5.0.6/). Traditions can use different conventions. The same sidereal longitude supplies the Rasi chart, divisional charts and PDF. When the interval cannot be established, the report omits the point. Graha strength and dasha calculations retain their original set of planets.
