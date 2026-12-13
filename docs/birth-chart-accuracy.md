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


### Mandi and Gulika

Both paths use the weekday at the local start of the enclosing interval. Sunrise belongs to day, sunset to night. Before sunrise the anchor is the preceding local sunset, even after midnight. Fractions apply to elapsed UTC time between crossings, including across DST changes. The calendar anchor is an implementation convention for interpreting the night table.

- [Phaladeepika 25.2–4, Sastri, printed p. 278](https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/ocr/1621570/315) gives Mandi in proportional ghatikas. From Sunday, use [26,22,18,14,10,6,2] by day or [10,6,2,26,22,18,14] by night, divided by 30.
- [BPHS 3.66–70, pp. 5–6](https://vedic-astro.s3.amazonaws.com/books/bhrihat_parasara_hora_shastra.pdf#page=6) places Gulika at the start of Saturn's portion. Seven weekday lords rule successive eighths and the eighth is unruled. With Sunday zero, the first lord is the weekday by day or weekday plus four modulo seven by night. Sunday night starts Jupiter, Venus, Saturn. Saturn's one-based indices are [7,6,5,4,3,2,1] and [3,2,1,7,6,5,4]. Elapsed fraction is (index − 1)/8.
- [Uttara Kalamrita I.7–8](https://indian-vedic-astrology.com/classic/uttara%20kalamritam.pdf) takes the end for Gulika. This release selects BPHS start. The former Saturn midpoint for Mandi is retired. Other traditional software may choose different methods.

Both engines bracket geometric Sun-center horizon crossings in UTC and bisect to a millisecond. They use the same truncated Meeus solar longitude, geocentric with zero ecliptic latitude and no refraction, matching the definition of [Swiss Hindu rising](https://www.astro.com/swisseph/swephprg.htm). Standard Skyfield sunrise includes limb and refraction effects and remains separate for existing backend Shadbala. The sidereal ascendant uses the event's Julian date, local mean sidereal angle, mean obliquity and the project's Lahiri polynomial. Sign uses unrounded longitude. Displayed times are rounded to seconds. Numerical resolution does not imply millisecond accuracy.

The browser uses Temporal with an explicit birth zone or Asia/Kolkata for the bundled Indian city coordinates. Unzoned external places need the API for timezone lookup. Skipped or repeated civil times, invalid data and latitudes at or beyond 66.5° are unsupported. The browser limits this model to 1900–2100. Backend charts also require DE421 coverage. The card and report indicate unavailable data. Unversioned midpoint markers are discarded. The D1 display uses the same Mandi point throughout. Existing backend divisional projections and the browser's planet-only higher divisions retain their respective behavior.

### Independent checks

Both test suites read `tests/upagrahas.json`. The June Chennai references come from Swiss Ephemeris C 2.10.04 (e28c265). Rechecked with PySwissEph 2.10.3.2, also used to generate the Sydney, New York and near-boundary Chennai cases. Use Moshier, sea level, rise_trans with BIT_HINDU_RISING and CALC_RISE or CALC_SET, then houses_ex at the interpolated UT Julian date with SIDM_LAHIRI, FLG_SIDEREAL and the ascendant in ascmc[0]. Fixture crossings are rounded to seconds only after interpolation. Swiss Ephemeris is an external reference only. No Swiss code, data files or runtime dependency are shipped.

Across the six synthetic charts the largest absolute longitude difference for either point was 0.0060° (target 0.1°). The model approximates solar longitude, UT1 and nutation. Very close sign or sunrise boundaries, historical timezone changes and other dates need independent comparison. The sample does not establish universal accuracy or agreement with a particular private chart.
