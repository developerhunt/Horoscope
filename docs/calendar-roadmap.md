# Tamil Calendar & Lifestyle · Master Roadmap & Feature Matrix

Checkpoint based on imported repository `developerhunt/Horoscope` (`949410c` baseline preserved). All existing Jathagam calculations, Python FastAPI backend (`backend/`), TypeScript fallback (`src/data/astroEngine.ts`), birth data flow, Mandi/Gulika, D1/Navamsa/Varga, Dasa Bhukti, Nadi book rules, Porutham, Ashtakavarga SAV 337, and PDF export remain untouched. AI Studio preview Vite config (`vite.config.ts`, `package.json`) is isolated to node/preview startup only.

> Note: This matrix tracks entries derived from the owner's 25 Dec 2026 Nithra Tamil Calendar 2027 audit specification (A–Z scope). Astrology and ritual timings are presented as traditional belief-based guidance. We do not assert exact Nithra parity or reproduce third-party code, artwork, or proprietary text.

## Completed Batch (Current Checkpoint — Calendar Accuracy & Ritual Rules Fix)

- **Apparent-Horizon Sunrise/Sunset & Moonrise/Moonset (`src/calendar/solarLunar.ts`)**: Added `astronomy-engine` `SearchRiseSet` upper-limb + atmospheric refraction (`−50′`) solver as the default Panchangam horizon mode (`06:38 / 18:07` on Coimbatore `2026-12-25`; Moonrise `19:39`, Moonset `07:48`), with an explicit toggle back to **Geometric Sun-Center (`DE421 / Mandi`)** (`06:41 / 18:03`). Existing `src/calendar/panchangam.ts` and `tests/calendarReference.json` remain untouched. Rahu Kalam, Yamagandam, Kuligai, Gowri Panchangam, Planetary Horai, and Chandrashtamam recompute consistently from the active horizon interval.
- **Classical Ritual Day-Selection Rules (`src/calendar/solarLunar.ts`)**: Replaced blanket sunrise-only attribution with Dharmasindhu/Drik-aligned rules and strictly separated **Ritual Vratam / Festival badges** from **Astronomical Tithi/Star Notes** (dashed muted strip, never shown as compact grid Vratam symbols):
  - **Skanda Sashti**: Shukla Paksha ONLY + daytime Panchami–Shashthi conjunction (fixes Dec 29 Krishna Sashti defect).
  - **Masik Karthigai**: Krittika overlapping Sayahna/Pradosha `[set, set + 144 min]` (fixes Dec 22 → **Dec 21** and Aug 7 → **Aug 6**).
  - **Pournami Vratam**: Sunset/Madhyahna rule with *vriddhi* two-sunset preference for the full-day observance (fixes Dec 24 → **Dec 23**, May 30/31 double-hit → **May 30**, and Jul 28/29 Guru Purnima → **Jul 29**).
  - **Thiruvonam Vratam**: Madhyahna rule preferring the Udaya+Madhyahna day when spanning two noons (fixes Dec 13/14 double-hit → **Dec 13**, Jan 19/20 2026 → **Jan 20**, and Jan 9/10 2027 → **Jan 10**).
  - **Sankatahara Chaturthi**: Uses **actual local Moonrise** instead of a generic evening fraction (verified Dec 26 2026 Moonrise `20:43 IST`).
  - **Vinayaka Chaturthi**: Uses traditional Vedic **Madhyahna Kala `[2/5..3/5]` of daytime** (matches Drik's 3-minute overlap on May 20, 2026 `11:03–11:06 AM`).
  - **Pradosham**: Trayodashi overlapping `[set, set + 144 min]` with *purva-viddha* (first evening wins) and weekday names (`சோம பிரதோஷம்`, etc.).
  - **Ekadashi**: Smarta sunrise/Madhyahna rule with **kshaya** Ekadashi detection (`Jul 10 2026`), Arunodaya Dashami-viddha note for Vaishnava variance, and `வைகுண்ட ஏகாதசி` (Margazhi Shukla, `Dec 20 2026`).
  - **Masa Shivaratri**: Nishita kaalam (local midnight) Krishna Chaturdashi.
  - **Arudra Darisanam** (Margazhi + Thiruvathirai at sunrise, `Dec 24 2026`) and **Thai Poosam** (`Jan 22 2027`).
- **Full 7-Day Gowri & Soolam Verification**: Confirmed all 7 weekday Day & Night Gowri sequences and all 7 weekday Soolam directions/remedies against published independent references (`drikpanchang.com`, `kundligpt.com`, `astrotamil.co.in`).
- **Chandrashtamam**: Uses continuous prev+cur+next `pada` timeline (`buildDayLimbTimeline` + `chandrashtamamForTimeline`) so apparent-horizon sunrise starting 3–4 min before geometric rise never misses a boundary crossing.
- **Ayanam, Nokku Naal (9/9/9), Planetary Horai (24h), Day Previous/Next Nav**: Retained and verified under active horizon mode.

## Corrected Defects (Coimbatore Dec 2026, Jan 2027 & 2026 Full-Year)

| Date / Item | Before | After | Rule & Reference URL |
|---|---|---|---|
| `2026-12-25` Sunrise / Sunset | `06:41 / 18:03` (center, no refraction) | `06:38 / 18:07` (apparent default) + toggle to `06:41 / 18:03` | Upper limb + −50′ refraction (`SearchRiseSet`). Ref: `https://panchang.com/coimbatore/2026-12-25` |
| `2026-12-25` Moonrise / Moonset | Not shown | `19:39 / 07:48` | Apparent Moon horizon (`SearchRiseSet`). Ref: `https://panchang.com/coimbatore/2026-12-25` |
| `2026-12-25` Rahu / Yama / Kuligai / Gowri / Horai | Center-only | Recomputed consistently from active horizon mode | `buildDayWindows` / `gowriSchedule` / `planetaryHorai` |
| `2026-12-29` Sashti badge | Shown as `சஷ்டி` | Removed from grid/vrat; labeled `தேய்பிறை சஷ்டி` astro-only note | Shukla-only Skanda Sashti. Ref: `https://www.drikpanchang.com/vrats/skanda-sashti-dates.html?geoname-id=1273865&year=2026` |
| `2026-12-21` / `2026-12-22` Karthigai | Shown on `Dec 22` | **Vratam on `Dec 21`** (`Soma Pradosham` + `Masik Karthigai`); `Dec 22` astro note only | Krittika overlapping Pradosha `[set, set+144min]`. Ref: `https://www.drikpanchang.com/vrats/masik-karthigai-dates.html?geoname-id=1273865&year=2026` |
| `2026-12-23` / `2026-12-24` Pournami | Shown on `Dec 24` | **Vratam on `Dec 23`**; `Dec 24` has `Arudra Darisanam` + Pournami end astro note | Sunset/Madhyahna rule. Ref: `https://www.drikpanchang.com/vrats/purnimasidates.html?geoname-id=1273865&year=2026` |
| `2026-12-13` / `2026-12-14` Thiruvonam | Shown on both days | **Vratam on `Dec 13`** only; `Dec 14` astro note only | Madhyahna rule |
| `2026-12-26` Sankatahara Chaturthi | Generic evening fraction | Actual local Moonrise `20:43 IST` (Tithi 18 verified at Moonrise) | `solarLunarTimes(...).dayMoonrise` |
| `2026-05-20` Vinayaka Chaturthi | Missed (point 0.5 noon) | Fixed (**`May 20`**) | Real Madhyahna Kala `[2/5..3/5]` (3-min overlap `11:03–11:06 AM`). Ref: Drik Panchang Coimbatore May 2026 |
| `2026-05-30` / `2026-05-31` Pournami | Double-hit | Fixed (**`May 30`** only) | `tMadhya === 14 && prev.tSS !== 14` |
| `2026-07-10` Yogini Ekadashi | Missed (kshaya tithi) | Fixed (**`Jul 10`**) | Kshaya Ekadashi wholly inside `[rise, nextRise)` |
| `2026-07-28` / `2026-07-29` Guru Purnima | Double-hit | Fixed (**`Jul 29`** only) | Vriddhi Pournami prefers sunrise+Madhyahna second day. Ref: Drik Panchang Coimbatore Jul 2026 |
| `2026-08-06` Masik Karthigai | Missed if checking exact SS | Fixed (**`Aug 6`**) | Full Pradosha window `[set, set+144min]` |
| `2027-01-04` Soma Pradosham | Potential Jan 5 overlap | Fixed (**`Jan 4`** only) | *Purva-viddha* rule |
| `2027-01-09` / `2027-01-10` Thiruvonam | Double-hit | Fixed (**`Jan 10`** only) | Udaya+Madhyahna tie-breaker |

## Master Feature Matrix

Status values: `Existing` | `Implemented` | `Partial` | `Blocked` | `Source-gated` | `Pending` | `Future backlog`

| # | Area / Capability | Status | Provenance / Source | Implementation Method | Acceptance Tests / Evidence | Dependencies / Priority |
|---|---|---|---|---|---|---|
| 1.1 | Entry, tabs (`நாட்காட்டி`, `தனிநபர் ஜாதகம்`, `திருமணப் பொருத்தம்`), responsive web layout | Existing | Existing repo | `src/App.tsx` lazy-loads `CalendarView` | Desktop/mobile visual inspection | P0 · Complete |
| 1.2 | Welcome/guest onboarding, Tamil/English locale toggle, default city/timezone persistence | Pending | Master spec §1 | Local preferences store + `i18n` dictionary | Toggle locale, persist city across reload | P2 · Next UX batch |
| 1.3 | Unified Tamil/Thanglish/English search, favorites, quick-access shortcuts, notification bell, sharing | Pending | Master spec §1 | Client-side index over corpus/dates/tools | Query match in TA/EN/Thanglish | P2 · After corpus batch |
| 1.4 | Native widgets, lock screen, background alarms/audio, badges, restart/force-stop behavior | Future backlog | Platform-specific (Android/iOS) | Cannot be guaranteed in standard web browser/PWA | Documented as platform-specific limitation | Out of web scope |
| 2.1 | Core 2000–2049, 6-place Thirukanitha/Lahiri engine, Tamil/Gregorian month grids, year selector | Existing | PR17 / DE421 fixture | `src/calendar/panchangam.ts` (untouched) | `tests/calendar.test.ts` vs `calendarReference.json` | P0 · Preserved |
| 2.2 | Panchangam 5 limbs, transition times across midnight, DST/tz handling, sunrise/sunset + horizon convention toggle | Implemented | PR17 / DE421 + `panchang.com` | `panchangam.ts` (center) + `solarLunar.ts` (apparent default) | `tests/calendar.test.ts` + `tests/calendarRituals.test.ts` | P0 · Done |
| 2.3 | Rahu Kalam, Yamagandam, Kuligai (actual daylight eighths) | Implemented | PR17 + active horizon | `solarLunar.ts` (`buildDayWindows`) | Verified width = `(set - rise) / 8` in both modes | P0 · Done |
| 2.4 | Moonrise / Moonset timings & day-window Moonrise | Implemented | `astronomy-engine` `SearchRiseSet` vs `panchang.com` | `src/calendar/solarLunar.ts` (`solarLunarTimes`) | `tests/calendarRituals.test.ts` (Dec 25 `19:39`/`07:48`, Dec 26 `20:43`) | P0 · Done |
| 2.5 | Gowri Panchangam (Day 8 & Night 8) & Gowri Nalla Neram | Implemented | Verified all 7 weekdays Day & Night vs Drik / KundliGPT | `src/calendar/observances.ts` (`gowriSchedule`) | `tests/calendarExtensions.test.ts` | P0 · Done |
| 2.6 | Fixed-clock sheet-calendar Nalla Neram | Blocked | Publisher-variant reference | Intentionally omitted (published slots conflict with Rahu Kalam on some weekdays) | Needs publisher-specific licensed edition | P3 · Source-gated |
| 2.7 | Chandrashtamam (exact sunrise + intraday transitions) | Implemented | Classical 8th-sign rule over DE421 `pada` | `observances.ts` (`chandrashtamamForTimeline`) | `tests/calendarExtensions.test.ts` + `tests/calendarRituals.test.ts` | P0 · Done |
| 2.8 | Ayanam (Uttarayana / Dakshinayana) | Implemented | Sidereal solar sign | `src/calendar/observances.ts` (`ayanamForMonth`) | Boundary tests Thai/Aadi | P0 · Done |
| 2.9 | Soolam & Pariharam | Implemented | Verified all 7 weekdays vs Tamil panchangam refs | `src/calendar/observances.ts` (`soolamForWeekday`) | All 7 weekdays tested | P0 · Done |
| 2.10 | Mel / Keel / Sama Nokku Naal | Implemented | Classical 9+9+9 star partition | `src/calendar/observances.ts` (`nokkuForStar`) | All 27 stars partitioned 9/9/9 | P0 · Done |
| 2.11 | Planetary Horai (Day 12 + Night 12) | Implemented | Chaldean planetary hour order | `src/calendar/observances.ts` (`planetaryHorai`) | 24 contiguous spans, Fri/Sun lord check | P1 · Done |
| 2.12 | Day prev/next buttons | Implemented | Master spec §2 | `src/calendar/CalendarView.tsx` | Keyboard/click nav tested in browser | P0 · Done |
| 2.13 | Tamil Yogam (Siddha / Amirtha / Marana), Kari Naal, Brahma/Abhijit/Dur Muhurtham, Varjyam | Pending | Traditional Tamil panchangam tables | Add once exact published rules & fixtures are verified | Boundary & exception tests required | P1 · Next calendar slice |
| 2.14 | Vakyam Panchangam selectable mode | Implemented | Vākyakaraṇa (1962 ed. numeric tables + p. xvi fn. 1 Mānyādi), Warren (1825), Apache-2.0 `tamil-toolkit` specs | `src/calendar/vakyaTables.ts`, `src/calendar/vakya.ts`, `CalendarView.tsx` | `tests/vakya.test.ts` (10 tests: worked examples, benchmarks, 6 cities/DST, rituals, Drik non-regression) | P0 · Done (publisher spread documented) |
| 3.1 | Classical ritual observances separated from astro-only notes (Amavasai, Pournami Vratam, Pradosham, Ekadashi + Vaikunta, Skanda Sashti, Vinayaka Chaturthi, Sankatahara Chaturthi at Moonrise, Masa Shivaratri, Masik Karthigai, Thiruvonam, Arudra Darisanam, Thai Poosam, Month Start, Tamil/Gregorian New Year) | Implemented | Dharmasindhu / Drik Panchang Coimbatore 2026–2027 | `src/calendar/solarLunar.ts` (`evaluateDayObservances`) | `tests/calendarRituals.test.ts` (full 2026 + Dec 2026 + Jan 2027) | P0 · Done |
| 3.2 | Extended named festivals (Pongal variants, Deepavali, Panguni Uthiram, Chitra Pournami, Navaratri, etc.) | Pending | Named Tamil almanac convention | Add rule-derived dates where unambiguous | Cross-check 2025–2027 published dates | P1 · Next slice |
| 3.3 | Muhurtham (Valarpirai/Theyipirai, Vasthu, Maitra, Shraddha, Grihapravesam, Bhoomi Pooja, vehicle/naming/ear piercing) | Pending | Regional ritual rule tables | Source-verified calendar rules only | 2 dates + negative fixture per type | P2 · Pending |
| 3.4 | Govt / Bank / School / College / District / Muslim / Christian / International holidays | Source-gated | Official TN gazette & jurisdiction notices | Versioned JSON with effective date & issuer URL | Must not fabricate dates | Source-gated |
| 4.1 | Full Jathagam, D1/Navamsa/Varga, Dasa Bhukti, Mandi/Gulika, SAV 337, Nadi books, PDF export | Existing | Existing repo & Python DE421 backend | `src/data/astroEngine.ts`, `backend/` (untouched) | All 114 baseline tests pass | P0 · Preserved |
| 4.2 | 10 Porutham marriage matching | Existing | Existing repo | `src/data/poruthamEngine.ts` (untouched) | Existing suite passes | P0 · Preserved |
| 4.3 | Daily Tara Bala & Civil Date Difference | Existing | PR17 | `src/calendar/calendarTools.ts` (untouched) | `tests/dayTools.test.ts` | P0 · Preserved |
| 4.4 | Rasi Palan (today/tomorrow/week/month/year), transits, Pancha Pakshi, Sade Sati/Ashtama Sani | Pending | Deterministic transit + curated original Tamil copy | Independent module labeled traditional belief | Transit rule ID & date fixture tests | P2 · Pending |
| 4.5 | Traditional references (கனவு, மச்ச, பல்லி, மனையடி, காகம், அங்கத் துடிப்பு, வாஸ்து) & unverified candidates | Pending | Original/public-domain traditional reference text | Explicit belief-based disclaimer; no medical/legal claims | Copy review before inclusion | P3 · Pending |
| 4.6 | Human Jothidar Q&A, audio/video/priest booking | Future backlog | Requires real service & consent | Out of scope for local-only build | Not mocked | Future backlog |
| 5.1 | Public-domain / original Tamil literary & spiritual library | Pending | Public-domain / license-cleared / original text only | Static JSON corpus with attribution & rights field | Search, bookmark, spelling review | P2 · Next library batch |
| 5.2 | Virtual pooja room, japa mala, devotional clock, original chime/bell audio player | Pending | Original/Web Audio API synthesized or licensed audio | Interactive client-side module, favorites & sleep timer | Play/pause/reset/accessibility tests | P3 · Pending |
| 5.3 | Daily status text/image/PDF export, Web Share API | Pending | Original quotes/greetings | Canvas/html-to-image + native `navigator.share` fallback | Export & share sheet checks | P2 · Pending |
| 5.4 | Temples, quiz/polls/comments, GK/agri/cooking | Source-gated / Optional | Needs verified data & moderation | Deferred until sourced dataset & moderation exist | Do not fabricate entries | Low priority |
| 6.1 | Independent offline calculators | Pending | Pure mathematical formulas | Pure TS modules + `node:test` golden cases | Golden test cases per calculator | P1 · Next tools batch |
| 6.2 | Local business/household records | Pending | Local-only user data | IndexedDB + versioned JSON backup/import | CRUD, offline read, import validation | P2 · After tools batch |
| 6.3 | Browser-capability tools | Pending | Browser APIs | Feature-detect & explicit denied-permission state | Device/capability tests | P2 · Pending |
| 6.4 | TNEB slabs, IFSC directory, currency/fuel/market rates, road rules | Source-gated | Official issuer APIs/datasets | Never fake live rates; show stale/offline badges | Source verification required | Source-gated |
| 6.5 | Tamil/English dictionary | Source-gated | Licensed lexicon dataset | Requires license-cleared dictionary | Coverage & license check | Source-gated |
| 7.1 | Local to-do/notes, date-specific reminders, ICS export | Pending | Browser local storage / IndexedDB | Local CRUD + `.ics` export | CRUD + ICS format tests | P2 · Pending |
| 7.2 | Offline PWA precache, service worker | Existing | `vite-plugin-pwa` | `vite.config.ts` | Clean build & precache manifest | P0 · Preserved |
| 7.3 | Themes / dark mode / scalable Tamil typography / accessibility | Partial | Existing accessible HTML & warm palette | Add font-scale + contrast theme prefs | Keyboard & zoom checks | P2 · Next UX batch |
| 7.4 | Commercial features (ads, Prime, jobs, matrimony, store, cloud sync/auth) | Future backlog | Explicitly excluded | No payment, fake marketplace, or forced login | Outside initial delivery | Low priority |

## Open-Source API, Repository & Vakya Licensing Audit

| Repository / API | Engine / Focus | License / Terms | Assessment & Decision |
|---|---|---|---|
| **Current app (`astronomy-engine` + `panchangam.ts` + `solarLunar.ts`)** | Thirukanitha / Lahiri, VSOP87/ELP2000-based, offline TypeScript | **MIT** | **Retained & chosen engine.** Zero external runtime calls, zero user data egress, offline-first PWA, validated against Skyfield JPL DE421 (`tests/calendarReference.json`) and Drik Panchang 2026–2027 benchmarks. |
| `jyotisham/jyotisha` | Python Hindu Panchangam & classical festival rules | **MIT** | Strong open-source **algorithmic/rule reference** for future Muhurtham/festival expansion (not bundled at runtime since app is client-side TS). |
| `bdsatish/drik-panchanga` | Python + `pyswisseph` Drik Ganita | **AGPL** + Swiss Ephemeris dual license | **Reference comparison only.** Do not bundle or port code without AGPL compliance review. |
| `karthiknitt/tamil-panchang-api` | Live REST endpoint (`POST https://panchang.karthikwrites.com/api/panchang`) + Swiss Ephemeris | App code noted MIT; **Swiss Ephemeris is dual-licensed (GPLv2+ or paid Astrodienst commercial)** | **Do not add as runtime dependency.** Breaks offline-first contract, introduces fair-use/rate-limit availability risk, and Swiss Ephemeris licensing restricts closed/commercial hosting. |
| `wearepixwell/tamil-calendar-api` | Self-hosted FastAPI + Swiss Ephemeris | Swiss Ephemeris dual-license caveat (GPLv2+ / commercial) | Same hosting/licensing constraint; unnecessary given existing MIT offline engine + Python DE421 backend. |
| `coderganesh/tamil-astrology-rasi-chart` | Python GUI implementing traditional Vakya Karana (`lib.py`, `Vakya_vs_Drik.pdf`) | **AGPLv3** | Author notes significant deviations vs Drik. **Do not integrate or trust without AGPL review and independent classical validation.** |
| `kiranojhanp/surya-siddanta` / `khumnath/surya-siddanta-audit` | Surya Siddhanta math references | Research reference | Useful background for epoch studies; not drop-in Tamil Vakya Karana tables. |
| `socraticsurge/telugu-calendar-utilities` | Contains Vakya table transcriptions | Needs explicit per-file license & epoch audit | **Candidate future research lead** for a genuinely sourced Vakya module; currently unverified. |

| `abishtakan/tamil-toolkit` (`tamil-calendar` v0.4.0) | Rust/WASM specs documenting 1962 Vākyakaraṇa equations, Bhūpādi, 248 Candravākyas, and printed row 100/148 anomaly | **Apache-2.0** (code/specs; edition prose not included) | **Used strictly as mathematical specification reference** for our clean-room TypeScript engine (ancient numeric facts only; no copied code or editorial prose). |

### Implemented Vākyakaraṇa (Vākya) Engine & Verified Benchmarks
- **Modules**: `src/calendar/vakyaTables.ts` (ancient numeric facts: 37 Bhūpādi arc-minute solar corrections, 248 Vararuci Candravākyas preserving printed row 148 `[4, 26, 17]` with the documented 10′ complementary note vs row 100 `[8, 1, 17]`, and 12 Mānyādi lunar ingress values `[21, 15, 10, 7, 8, 11, 17, 23, 28, 30, 29, 26]` arcminutes from 1962 ed. Introduction p. xvi fn. 1) and `src/calendar/vakya.ts` (pure clean-room TypeScript arithmetic, continuous Ujjain mean sunrise `06:26:52 IST` / `00:56:52 UTC` linear interpolation per p. 257 verse 19b, zero arbitrary offsets).
- **Verified Date Range**: `2000-01-01` – `2049-12-31` across all 6 supported locations & timezones (DST-safe); worked historical examples verified verbatim at Saka 1869 (`1,843,823-40-19`), Bhūpādi Sun (`180d 19n 41v → 173°28′33″`), and Kali day `1,844,004` (`4r 11°17′32″`).
- **Horizon & Hybrid Labeling**: Default sunrise/sunset uses traditional **true geometric horizon (Sun center, 0° altitude, NO refraction)**. Moonrise/Moonset (and Sankatahara Chaturthi timing) are explicitly labeled **`வானியல் துணை` (hybrid astronomical)** because Vākyakaraṇa does not specify a Moonrise solver.

| Benchmark | Field | Computed (Pure 1962 + Mānyādi) | Published Reference | Diff |
|---|---|---|---|---|
| Srirangam `kd=1872934` (`2026-12-25`) | Sun / Moon+Mānyādi | `248°45′54″` / `81°07′40″` | `vakyapanchangam.com`: `248°45′54″` / `81°07′40″` | `0″` / `0″` |
| Coimbatore `2026-12-25` (Margazhi 10) | SR / SS (Sun center) | `06:41` / `18:03` | Nava Panchangam: `06:41` / `18:02` | `0m` / `+1m` |
| Coimbatore `2026-12-25` | Dwitiyai / Punarvasu end | `03:29+1` / `02:56+1` | Nava Panchangam: `03:36+1` / `03:03+1` (Drik: `23:26` / `22:50`) | `-7m` / `-7m` |
| Chennai `2026-12-25` | Dwitiya / Punarvasu end | `03:29+1` / `02:56+1` | Namma Calendar: `03:32+1` / `02:57+1` | `-3m` / `-1m` |
| Coimbatore `2027-01-01` (Margazhi 17) | Navami / Chitra end | `18:07` / `22:17` | Nava: `18:19` / `22:28` · Nithra: `18:15` / `22:20` | `-12m/-11m` vs Nava · `-8m/-3m` vs Nithra |
| Coimbatore `2026-12-16` (Margazhi 1) | Saptami / Shatabhisha end | `18:21` / `10:43` | Nava Panchangam: `18:27` / `10:51` | `-6m` / `-8m` |

Remaining ~1–12 min spread across publishers is expected because different Tamil Vākya almanacs apply distinct reference meridians (Ujjain vs Coḷa maṇḍala / Srirangam / Kanchipuram) and publisher quarter-day Sūrya *bīja* rules; **no arbitrary offset is applied to match any single publisher**.

### Horizon Conventions (Explicitly Separated)
1. **`மேல் விளிம்பு & ஒளிவிலக்கு` (Apparent Upper-Limb + Standard Refraction, `−50′`, Drik default)**: Matches published Drik Panchangam almanacs (`panchang.com`, Drik Panchang). Coimbatore `2026-12-25`: **SR `06:38`, SS `18:07`**, Moonrise **`19:39`**, Moonset **`07:48`**.
2. **`சூரிய மையம்` (Geometric Sun Center, no refraction, toggleable in Drik & default in Vakya)**: Matches existing `src/calendar/panchangam.ts`, Skyfield DE421 fixture (`tests/calendarReference.json`), Mandi/Gulika upagraha reference, and traditional Vakya almanacs. Coimbatore `2026-12-25`: **SR `06:41`, SS `18:03`**.

### Remaining Source-Gated / Pending Items
- **Publisher-specific Vakya *bīja* / meridian tuning** (not claimed; exact parity with Nithra or any single printed almanac is intentionally NOT asserted).
- **Fixed-clock sheet-calendar Nalla Neram** (publisher-specific; omitted to avoid Rahu Kalam conflicts).
- **Official Govt / Bank / School / Religious Holiday lists** (require official TN gazette/issuer URLs with effective year).
- **Tamil Yogam (Siddha / Amirtha / Marana), Kari Naal, Varjyam, Abhijit/Dur Muhurtham**, and extended named festival list.
- **Smart calculators, local IndexedDB notes/ICS reminders, rights-cleared literary library, and Rasi Palan** (deferred per Correction Priority until calendar accuracy was verified).

