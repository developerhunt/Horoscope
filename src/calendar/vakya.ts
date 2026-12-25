import { Body, Observer, SearchAltitude, SearchRiseSet } from 'astronomy-engine';
import { Temporal } from '@js-temporal/polyfill';
import { cycleYears, dailyCalendar, Place } from './panchangam';
import {
  buildDayWindows,
  DayTimeWindow,
  evaluateDayObservancesWith,
  LimbTimeline,
  makeRitualState,
  ObservanceBadge,
  ObservanceKey,
} from './solarLunar';
import { GRID_SYMBOL_PRIORITY, GridDaySummary } from './observances';
import {
  BHUPADI_MINUTES,
  CANDRAVAKYA_RDM,
  MANYADI_INGRESS_ARCMIN,
  MOON_CYCLE_1_ARCSEC,
  MOON_CYCLE_1_DAYS,
  MOON_CYCLE_2_ARCSEC,
  MOON_CYCLE_2_DAYS,
  MOON_CYCLE_3_ARCSEC,
  MOON_CYCLE_3_DAYS,
  MOON_CYCLE_3_VINADIS,
  MOON_CYCLE_2_VINADIS,
  MOON_DAILY_MOTION_BASE_ARCSEC,
  MOON_DHRUVA_ARCSEC,
  MOON_SODHYA_KALI_DAY,
  SOLAR_AHARGANA_DEN,
  SOLAR_AHARGANA_NUM,
  SOLAR_AHARGANA_SUB,
  UJJAIN_MEAN_SUNRISE_UTC_MS,
  VAKYA_KALI_REF_DAY,
  VAKYA_KALI_REF_UTC_DAY,
} from './vakyaTables';

/**
 * Clean-room Tamil Vākyakaraṇa (Vākya / Vākkiya) Panchangam engine.
 *
 * Pure arithmetic computation — NEVER a Drik offset or relabel:
 *  - Solar longitude: rational Meṣa ahargaṇa + 37-point Bhūpādi linear table
 *  - Lunar longitude: 12,372 / 3,031 / 248-day cycle reduction + 248 Vararuci
 *    Candravākyas + vināḍi correction (truncated toward zero) + classical
 *    12-month Mānyādi correction (1962 Kuppanna Sastri & Sarma critical ed.,
 *    Introduction p. xvi fn. 1)
 *  - Within-day interpolation: linear between consecutive integer Kali days
 *    anchored at Ujjain mean sunrise (06:26:52 IST = 00:56:52 UTC), matching
 *    Vākyakaraṇa printed p. 257 verse 19b (continuous & monotonic everywhere).
 *  - Sunrise/Sunset: traditional true geometric horizon (Sun center, 0°
 *    altitude, NO atmospheric refraction).
 *  - Moonrise/Moonset: explicitly labeled hybrid astronomical helper
 *    (Vākyakaraṇa itself does not define a Moonrise solver).
 */

export const VAKYA_MIN = '2000-01-01';
export const VAKYA_MAX = '2049-12-31';

export const VAKYA_METHOD_INFO = {
  id: 'vakyakarana-1962-manyadi-v1',
  nameTamil: 'வாக்கியகரணம் (1962) + மான்யாதி',
  anchorLabelTamil: 'உஜ்ஜைனி சராசரி உதயம் (06:26:52 IST)',
  horizonLabelTamil: 'உண்மைத் தொடுவானம் · சூரிய மையம் (ஒளிவிலக்கு இல்லை)',
  moonriseLabelTamil: 'வானியல் துணை (சந்திரோதயம்)',
  supportedRange: `${VAKYA_MIN} – ${VAKYA_MAX}`,
} as const;

const DAY_MS = 86_400_000;
const FULL_CIRCLE_ARCSEC = 360 * 3600;
const FULL_CIRCLE_DEG = 360;

const wrapArcsec = (x: number) =>
  ((x % FULL_CIRCLE_ARCSEC) + FULL_CIRCLE_ARCSEC) % FULL_CIRCLE_ARCSEC;
const wrapDeg = (x: number) => ((x % FULL_CIRCLE_DEG) + FULL_CIRCLE_DEG) % FULL_CIRCLE_DEG;

/** Euclidean integer division (floor quotient, non-negative remainder). */
function divmodFloor(n: number, d: number): [number, number] {
  const q = Math.floor(n / d);
  const r = n - q * d;
  return [q, r];
}

/** Exact integer Kali day number for a proleptic-Gregorian PlainDate. */
export function kaliDayFromPlainDate(date: Temporal.PlainDate): number {
  const utcDay = Math.floor(Date.UTC(date.year, date.month - 1, date.day) / DAY_MS);
  return VAKYA_KALI_REF_DAY + (utcDay - VAKYA_KALI_REF_UTC_DAY);
}

/** Exact integer Kali day number for an ISO date string `YYYY-MM-DD`. */
export function kaliDayFromIso(iso: string): number {
  return kaliDayFromPlainDate(Temporal.PlainDate.from(iso));
}

/** Convert an exact UTC epoch millisecond timestamp to fractional Kali day (from Ujjain mean sunrise). */
export function utcMsToKaliDayFrac(ms: number): number {
  const refMs = VAKYA_KALI_REF_UTC_DAY * DAY_MS + UJJAIN_MEAN_SUNRISE_UTC_MS;
  return VAKYA_KALI_REF_DAY + (ms - refMs) / DAY_MS;
}

/** Convert a fractional Kali day (from Ujjain mean sunrise) to UTC epoch milliseconds. */
export function kaliDayFracToUtcMs(kaliFrac: number): number {
  const refMs = VAKYA_KALI_REF_UTC_DAY * DAY_MS + UJJAIN_MEAN_SUNRISE_UTC_MS;
  return refMs + (kaliFrac - VAKYA_KALI_REF_DAY) * DAY_MS;
}

/** Exact UTC epoch millisecond timestamp of the Ujjain mean-sunrise anchor for an integer Kali day. */
export function vakyaAnchorMsForKaliDay(kaliDayInt: number): number {
  return kaliDayFracToUtcMs(kaliDayInt);
}

/**
 * Formats `(eventMs - anchorMs)` as traditional `NN:VV` (nāḻigai:vināḍi),
 * where 1 nāḻigai = 24 min (1,440 s) and 1 vināḍi = 24 s, rounded to the
 * nearest vināḍi with clean `60v → +1n` carry handling.
 */
export function formatNazhigaiVinadi(eventMs: number, anchorMs: number): string {
  const rawSec = (eventMs - anchorMs) / 1000;
  const sign = rawSec < 0 ? '-' : '';
  const totalVinadis = Math.round(Math.abs(rawSec) / 24);
  const nazhigai = Math.floor(totalVinadis / 60);
  const vinadi = totalVinadis - nazhigai * 60;
  return `${sign}${String(nazhigai).padStart(2, '0')}:${String(vinadi).padStart(2, '0')}`;
}

export const VAKYA_PAMBU_SOURCE_URL =
  'https://www.epanchang.com/pambu-panchangam-monthly-calendar';

/** Proleptic-Gregorian PlainDate corresponding to an integer Kali day. */
export function plainDateFromKaliDay(kaliDayInt: number): Temporal.PlainDate {
  const utcDay = VAKYA_KALI_REF_UTC_DAY + (kaliDayInt - VAKYA_KALI_REF_DAY);
  const d = new Date(utcDay * DAY_MS);
  return Temporal.PlainDate.from({
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  });
}

/**
 * Pure Pambu (Asal No.28 Suddha Vakya) printed-clock convention converter:
 * converts traditional source `nazhigai:vinadi` using `06:00 + N×24m + V×24s`
 * (rounded to nearest minute with midnight/day rollover).
 *
 * Secondary display ONLY — never alters true UTC instants, local clocks,
 * ritual windows, or the Drik engine.
 */
export function nazhigaiVinadiToPambuClock(
  nazhigai: number,
  vinadi: number,
): { time: string; dayOffset: number; label: string } {
  const totalVinadis = nazhigai * 60 + vinadi;
  const totalMinutesFromMidnight = Math.round(6 * 60 + (totalVinadis * 24) / 60);
  const [dayOffset, minOfDay] = divmodFloor(totalMinutesFromMidnight, 1440);
  const hh = Math.floor(minOfDay / 60);
  const mm = minOfDay - hh * 60;
  const time = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const suffix =
    dayOffset === 0
      ? ''
      : dayOffset > 0
        ? ` (+${dayOffset} நாள்)`
        : ` (${dayOffset} நாள்)`;
  return { time, dayOffset, label: time + suffix };
}

/**
 * Formats a limb event's secondary Pambu printed clock (`06:00 + source nā.vi.`)
 * derived strictly from the nearest-vināḍi rounded source nāḻigai:vināḍi relative
 * to `sourceAnchorMs` (Ujjain mean sunrise `06:26:52 IST`).
 */
export function formatPambuPrintedClock(
  eventMs: number,
  sourceAnchorMs: number,
): { nazhigaiVinadi: string; time: string; dayOffset: number; label: string } {
  const totalVinadis = Math.round((eventMs - sourceAnchorMs) / 24_000);
  const [nazhigai, vinadi] = divmodFloor(totalVinadis, 60);
  const nazhigaiVinadi = `${String(nazhigai).padStart(2, '0')}:${String(vinadi).padStart(2, '0')}`;
  const pambu = nazhigaiVinadiToPambuClock(nazhigai, vinadi);
  return { nazhigaiVinadi, ...pambu };
}

/**
 * Exact rational Meṣa Saṅkramaṇa ahargaṇa for a given Kali year `y`:
 *   A(y) = 365*y + y/4 + (5*y - 1237)/576
 * Returns exact integer day + remainder fraction (in denominator 576), plus
 * nāḍis and vināḍis rounded half-up (matching Saka 1869 worked example 1,843,823-40-19).
 */
export function meshaAharganaExact(kaliYear: number): {
  intDay: number;
  remNum: number;
  den: number;
  nadi: number;
  vinadi: number;
  value: number;
} {
  const den = SOLAR_AHARGANA_DEN; // 576 is divisible by 4 (144)
  const totalNum =
    365 * kaliYear * den +
    kaliYear * (den / 4) +
    (SOLAR_AHARGANA_NUM * kaliYear - SOLAR_AHARGANA_SUB);
  const [intDay, remNum] = divmodFloor(totalNum, den);
  const totalVinadis = Math.floor((remNum * 3600 + den / 2) / den);
  const [nadi, vinadi] = divmodFloor(totalVinadis, 60);
  return {
    intDay,
    remNum,
    den,
    nadi,
    vinadi,
    value: intDay + remNum / den,
  };
}

function meshaAharganaValue(kaliYear: number): number {
  return (
    365 * kaliYear +
    kaliYear / 4 +
    (SOLAR_AHARGANA_NUM * kaliYear - SOLAR_AHARGANA_SUB) / SOLAR_AHARGANA_DEN
  );
}

/**
 * True Sun from elapsed days, nāḍis, and vināḍis since Meṣa Saṅkramaṇa
 * (1962 ed. pp. 252–253 worked example: 180d 19n 41v → 173°28′33″).
 */
export function vakyaTrueSunFromMeshaElapsed(
  days: number,
  nadis: number,
  vinadis: number,
): {
  approxArcsec: number;
  correctionArcsec: number;
  trueArcsec: number;
} {
  const approxArcsec = days * 3600 + nadis * 60 + vinadis;
  const elapsedDays = days + (nadis * 60 + vinadis) / 3600;
  const seg = elapsedDays / 10;
  const i0 = Math.min(37, Math.max(0, Math.floor(seg)));
  const frac = i0 >= 37 ? 0 : seg - i0;
  const c0 = BHUPADI_MINUTES[i0] * 60;
  const c1 = i0 >= 37 ? c0 : BHUPADI_MINUTES[i0 + 1] * 60;
  const correctionArcsec = Math.round(c0 + (c1 - c0) * frac);
  return {
    approxArcsec,
    correctionArcsec,
    trueArcsec: wrapArcsec(approxArcsec - correctionArcsec),
  };
}

/** Bhūpādi-corrected true Sun longitude in arcseconds `[0, 1296000)` at fractional Kali day. */
export function vakyaTrueSunArcsec(kaliDayFrac: number): number {
  let ky = Math.floor(kaliDayFrac / 365.2586805556) + 1;
  while (meshaAharganaValue(ky) > kaliDayFrac) ky -= 1;
  while (meshaAharganaValue(ky + 1) <= kaliDayFrac) ky += 1;
  const elapsed = kaliDayFrac - meshaAharganaValue(ky);
  const seg = elapsed / 10;
  const i0 = Math.min(37, Math.max(0, Math.floor(seg)));
  const frac = i0 >= 37 ? 0 : seg - i0;
  const corrMin =
    i0 >= 37
      ? BHUPADI_MINUTES[37]
      : BHUPADI_MINUTES[i0] + (BHUPADI_MINUTES[i0 + 1] - BHUPADI_MINUTES[i0]) * frac;
  return wrapArcsec((elapsed - corrMin / 60) * 3600);
}

/** Uncorrected Moon longitude from the 12,372 / 3,031 / 248-day Vākya decomposition. */
function moonUncorrected(kaliDayInt: number): {
  arcsec: number;
  q1: number;
  q2: number;
  q3: number;
  row: number;
} {
  const e = kaliDayInt - MOON_SODHYA_KALI_DAY;
  if (e < 0) {
    throw new RangeError(`Kali day ${kaliDayInt} precedes supported Vakya epoch ${MOON_SODHYA_KALI_DAY}`);
  }
  const [q1, r1] = divmodFloor(e, MOON_CYCLE_1_DAYS);
  const [q2, r2] = divmodFloor(r1, MOON_CYCLE_2_DAYS);
  const [q3, r3] = divmodFloor(r2, MOON_CYCLE_3_DAYS);
  const row = r3 === 0 ? MOON_CYCLE_3_DAYS : r3;
  const q3Eff = r3 === 0 ? q3 - 1 : q3;
  const [rr, dd, mm] = CANDRAVAKYA_RDM[row - 1];
  const tblArcsec = (rr * 30 + dd) * 3600 + mm * 60;
  const raw =
    q1 * MOON_CYCLE_1_ARCSEC +
    q2 * MOON_CYCLE_2_ARCSEC +
    q3Eff * MOON_CYCLE_3_ARCSEC +
    MOON_DHRUVA_ARCSEC +
    tblArcsec;
  return { arcsec: wrapArcsec(raw), q1, q2, q3, row };
}

/**
 * Raw Vākyakaraṇa true Moon (without Mānyādi) at an integer Kali day.
 * Matches 1962 ed. pp. 253–254 worked example: Kali day 1,844,004 → 4r 11°17′32″.
 */
export function vakyaTrueMoonRawDetails(kaliDayInt: number): {
  kaliDay: number;
  q1: number;
  q2: number;
  q3: number;
  row: number;
  uncorrectedArcsec: number;
  dailyMotionArcsec: number;
  vinadiAdjustment: number;
  correctionArcsec: number;
  trueArcsec: number;
} {
  const cur = moonUncorrected(kaliDayInt);
  const prev = moonUncorrected(kaliDayInt - 1);
  const dailyMotionArcsec = wrapArcsec(cur.arcsec - prev.arcsec);
  const vinadiAdjustment = MOON_CYCLE_3_VINADIS * cur.q3 - MOON_CYCLE_2_VINADIS * cur.q2;
  const correctionArcsec = Math.trunc(
    ((dailyMotionArcsec - MOON_DAILY_MOTION_BASE_ARCSEC) * vinadiAdjustment) / 3600,
  );
  return {
    kaliDay: kaliDayInt,
    q1: cur.q1,
    q2: cur.q2,
    q3: cur.q3,
    row: cur.row,
    uncorrectedArcsec: cur.arcsec,
    dailyMotionArcsec,
    vinadiAdjustment,
    correctionArcsec,
    trueArcsec: wrapArcsec(cur.arcsec + correctionArcsec),
  };
}

export function vakyaTrueMoonRawArcsec(kaliDayInt: number): number {
  return vakyaTrueMoonRawDetails(kaliDayInt).trueArcsec;
}

/** Classical Mānyādi lunar correction in arcseconds, linearly interpolated by solar longitude. */
export function vakyaManyadiArcsec(sunDeg: number): number {
  const s = wrapDeg(sunDeg);
  const idx = Math.floor(s / 30) % 12;
  const nextIdx = (idx + 1) % 12;
  const frac = (s - idx * 30) / 30;
  const arcmin =
    MANYADI_INGRESS_ARCMIN[idx] +
    (MANYADI_INGRESS_ARCMIN[nextIdx] - MANYADI_INGRESS_ARCMIN[idx]) * frac;
  return arcmin * 60;
}

const moonIntCache = new Map<number, { sunArcsec: number; moonRaw: number; moonManyadi: number; manyadiArcsec: number }>();

function getIntegerDayPositions(kaliDayInt: number) {
  let cached = moonIntCache.get(kaliDayInt);
  if (!cached) {
    const sunArcsec = vakyaTrueSunArcsec(kaliDayInt);
    const moonRaw = vakyaTrueMoonRawArcsec(kaliDayInt);
    const manyadiArcsec = vakyaManyadiArcsec(sunArcsec / 3600);
    cached = {
      sunArcsec,
      moonRaw,
      moonManyadi: wrapArcsec(moonRaw + manyadiArcsec),
      manyadiArcsec,
    };
    moonIntCache.set(kaliDayInt, cached);
  }
  return cached;
}

/**
 * True Sun and Moon longitudes (degrees `[0, 360)`) at any UTC epoch ms.
 * Interpolates linearly between consecutive integer Kali days (Ujjain mean
 * sunrise anchor), matching Vākyakaraṇa printed p. 257 verse 19b.
 */
export function vakyaSunMoonAtMs(
  ms: number,
  includeManyadi = true,
): { sunDeg: number; moonDeg: number; moonRawDeg: number; manyadiArcmin: number } {
  const kf = utcMsToKaliDayFrac(ms);
  const k0 = Math.floor(kf);
  const frac = kf - k0;
  const p0 = getIntegerDayPositions(k0);
  const p1 = getIntegerDayPositions(k0 + 1);
  const dSun = wrapArcsec(p1.sunArcsec - p0.sunArcsec);
  const m0 = includeManyadi ? p0.moonManyadi : p0.moonRaw;
  const m1 = includeManyadi ? p1.moonManyadi : p1.moonRaw;
  const dMoon = wrapArcsec(m1 - m0);
  const dRaw = wrapArcsec(p1.moonRaw - p0.moonRaw);
  const manyadiArcsec = p0.manyadiArcsec + (p1.manyadiArcsec - p0.manyadiArcsec) * frac;
  return {
    sunDeg: wrapDeg((p0.sunArcsec + dSun * frac) / 3600),
    moonDeg: wrapDeg((m0 + dMoon * frac) / 3600),
    moonRawDeg: wrapDeg((p0.moonRaw + dRaw * frac) / 3600),
    manyadiArcmin: manyadiArcsec / 60,
  };
}

export function vakyaLimbIndicesAtMs(ms: number, includeManyadi = true): number[] {
  const { sunDeg, moonDeg } = vakyaSunMoonAtMs(ms, includeManyadi);
  const phase = wrapDeg(moonDeg - sunDeg);
  return [
    Math.floor(phase / 12),
    Math.floor((moonDeg * 27) / 360),
    Math.floor((moonDeg * 108) / 360),
    Math.floor((wrapDeg(moonDeg + sunDeg) * 27) / 360),
    Math.floor(phase / 6),
  ];
}

// ---------------------------------------------------------------------------
// Sunrise / Sunset (traditional true-horizon Sun-center, NO refraction)
// plus explicitly-flagged hybrid astronomical Moonrise / Moonset.
// ---------------------------------------------------------------------------
export interface VakyaSolarLunarTimes {
  rise: number;
  set: number;
  nextRise: number;
  sunRiseIsHybrid: boolean;
  moonrise: number | null;
  moonset: number | null;
  dayMoonrise: number | null;
  moonriseIsHybrid: true;
}

const riseCache = new Map<string, VakyaSolarLunarTimes>();

function localMidnightUtc(date: Temporal.PlainDate, zone: string): Date {
  return new Date(date.toZonedDateTime({ timeZone: zone, plainTime: '00:00' }).epochMilliseconds);
}

/**
 * Computes traditional Vakya sunrise/sunset (Sun center crossing the true
 * geometric horizon, altitude = 0°, NO atmospheric refraction), plus hybrid
 * astronomical Moonrise/Moonset for Sankatahara Chaturthi and display.
 */
export function vakyaRiseSet(iso: string, place: Place): VakyaSolarLunarTimes {
  const key = `${iso}|${place.name}`;
  const cached = riseCache.get(key);
  if (cached) return cached;

  const date = Temporal.PlainDate.from(iso);
  const obs = new Observer(place.lat, place.lon, 0);
  const midnight = localMidnightUtc(date, place.zone);
  const nextMidnight = localMidnightUtc(date.add({ days: 1 }), place.zone);
  const dayStartMs = midnight.getTime();
  const nextDayStartMs = nextMidnight.getTime();

  let rise = SearchAltitude(Body.Sun, obs, +1, midnight, 1.2, 0)?.date.getTime() ?? null;
  let set = SearchAltitude(Body.Sun, obs, -1, midnight, 1.2, 0)?.date.getTime() ?? null;
  let nextRise = SearchAltitude(Body.Sun, obs, +1, nextMidnight, 1.2, 0)?.date.getTime() ?? null;
  let sunRiseIsHybrid = false;

  if (rise === null || set === null || nextRise === null || set <= rise || nextRise <= set) {
    const fallback = dailyCalendar(iso, place);
    rise = fallback.rise;
    set = fallback.set;
    nextRise = fallback.next;
    sunRiseIsHybrid = true;
  }

  const moonriseToday = SearchRiseSet(Body.Moon, obs, +1, midnight, 1.2)?.date.getTime() ?? null;
  const moonriseNext = SearchRiseSet(Body.Moon, obs, +1, nextMidnight, 1.2)?.date.getTime() ?? null;
  const moonsetToday = SearchRiseSet(Body.Moon, obs, -1, midnight, 1.2)?.date.getTime() ?? null;

  const civilMoonrise =
    moonriseToday !== null && moonriseToday >= dayStartMs && moonriseToday < nextDayStartMs
      ? moonriseToday
      : null;
  const civilMoonset =
    moonsetToday !== null && moonsetToday >= dayStartMs && moonsetToday < nextDayStartMs
      ? moonsetToday
      : null;
  const dayMoonrise =
    [moonriseToday, moonriseNext].find(
      (t): t is number => t !== null && t >= rise! && t < nextRise!,
    ) ?? null;

  const result: VakyaSolarLunarTimes = {
    rise,
    set,
    nextRise,
    sunRiseIsHybrid,
    moonrise: civilMoonrise,
    moonset: civilMoonset,
    dayMoonrise,
    moonriseIsHybrid: true,
  };
  riseCache.set(key, result);
  return result;
}

const dateAt = (ms: number, place: Place) =>
  Temporal.Instant.fromEpochMilliseconds(ms)
    .toZonedDateTimeISO(place.zone)
    .toPlainDate();

function crossing(lo: number, hi: number, indexAt: (ms: number) => number): number {
  const before = indexAt(lo);
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (indexAt(mid) === before) lo = mid;
    else hi = mid;
  }
  return hi;
}

function vakyaSolarSignAtMs(ms: number): number {
  return Math.floor(vakyaSunMoonAtMs(ms).sunDeg / 30);
}

function vakyaIngressDate(ms: number, place: Place): Temporal.PlainDate {
  const civil = dateAt(ms, place);
  const sunset = vakyaRiseSet(civil.toString(), place).set;
  return ms <= sunset ? civil : civil.add({ days: 1 });
}

export interface VakyaTamilMonthInfo {
  index: number;
  start: Temporal.PlainDate;
  next: Temporal.PlainDate;
  day: number;
  cycleStartYear: number;
  year: string;
}

/**
 * Tamil solar month & day from Vākyakaraṇa true Sun using the Tamil Nadu
 * sankranti-before-sunset rule with true-horizon Sun-center sunset.
 */
export function vakyaTamilMonth(date: Temporal.PlainDate, place: Place): VakyaTamilMonthInfo {
  const sunset = vakyaRiseSet(date.toString(), place).set;
  const index = vakyaSolarSignAtMs(sunset);
  let lo = sunset;
  let hi = sunset;
  while (vakyaSolarSignAtMs(lo) === index) lo -= DAY_MS;
  while (vakyaSolarSignAtMs(hi) === index) hi += DAY_MS;
  const start = vakyaIngressDate(crossing(lo, lo + DAY_MS, vakyaSolarSignAtMs), place);
  const next = vakyaIngressDate(crossing(hi - DAY_MS, hi, vakyaSolarSignAtMs), place);
  const year = date.year - Number(date.month <= 4 && index >= 8);
  return {
    index,
    start,
    next,
    day: start.until(date).days + 1,
    cycleStartYear: year,
    year: cycleYears[(year - 1987) % 60],
  };
}

export interface VakyaLimbEvent {
  at: number;
  index: number;
  /** Integer Kali day of the Ujjain-mean-sunrise anchor span containing this event. */
  sourceKaliDay: number;
}

export interface VakyaDailyCalendar {
  date: Temporal.PlainDate;
  rise: number;
  set: number;
  next: number;
  initial: number[];
  events: VakyaLimbEvent[][];
  windows: DayTimeWindow[];
  tamil: VakyaTamilMonthInfo;
  kaliDay: number;
  /** Exact UTC ms of the Ujjain mean-sunrise reference anchor (`06:26:52 IST`) for `kaliDay`. */
  anchorMs: number;
  sunDegAtRise: number;
  moonDegAtRise: number;
  moonRawDegAtRise: number;
  manyadiArcmin: number;
  sunRiseIsHybrid: boolean;
  moonrise: number | null;
  moonset: number | null;
  dayMoonrise: number | null;
  moonriseIsHybrid: true;
}

// Canonical global limb-transition events cached per integer Kali day [K, K+1).
// Every end event is computed ONCE on the Ujjain-mean-sunrise grid so every city
// observes the exact same integer UTC millisecond (0 ms cross-city drift).
const kaliTransitionsCache = new Map<number, VakyaLimbEvent[][]>();

function getCanonicalKaliDayTransitions(kaliDayInt: number): VakyaLimbEvent[][] {
  const cached = kaliTransitionsCache.get(kaliDayInt);
  if (cached) return cached;

  const t0 = vakyaAnchorMsForKaliDay(kaliDayInt);
  const p0 = getIntegerDayPositions(kaliDayInt);
  const p1 = getIntegerDayPositions(kaliDayInt + 1);

  const s0 = p0.sunArcsec / 3600;
  const ds = wrapArcsec(p1.sunArcsec - p0.sunArcsec) / 3600;
  const m0 = p0.moonManyadi / 3600;
  const dm = wrapArcsec(p1.moonManyadi - p0.moonManyadi) / 3600;

  // Monotonic unwrapped linear progressions over [0, 1] of Kali day K:
  // k=0: tithi (12°), k=1: nakshatra (360/27°), k=2: pada (360/108°),
  // k=3: yoga (360/27°), k=4: karana (6°).
  const configs: { start: number; delta: number; step: number; mod: number }[] = [
    { start: wrapDeg(m0 - s0), delta: dm - ds, step: 12, mod: 30 },
    { start: wrapDeg(m0), delta: dm, step: 360 / 27, mod: 27 },
    { start: wrapDeg(m0), delta: dm, step: 360 / 108, mod: 108 },
    { start: wrapDeg(m0 + s0), delta: dm + ds, step: 360 / 27, mod: 27 },
    { start: wrapDeg(m0 - s0), delta: dm - ds, step: 6, mod: 60 },
  ];

  const perLimb: VakyaLimbEvent[][] = configs.map(({ start, delta, step, mod }) => {
    const list: VakyaLimbEvent[] = [];
    if (delta <= 0) return list;
    const endVal = start + delta;
    const firstK = Math.floor(start / step) + 1;
    const lastK = Math.floor(endVal / step);
    for (let kk = firstK; kk <= lastK; kk++) {
      const boundary = kk * step;
      const frac = (boundary - start) / delta;
      if (frac <= 0 || frac > 1) continue;
      const at = Math.round((t0 + frac * DAY_MS) / 1000) * 1000;
      const index = ((kk % mod) + mod) % mod;
      list.push({ at, index, sourceKaliDay: kaliDayInt });
    }
    return list;
  });

  kaliTransitionsCache.set(kaliDayInt, perLimb);
  return perLimb;
}

const vakyaDayCache = new Map<string, VakyaDailyCalendar>();

/** Compute a complete Vākyakaraṇa + Mānyādi Panchangam day for any date in 2000–2049 and any supported place. */
export function vakyaDailyCalendar(iso: string, place: Place): VakyaDailyCalendar {
  if (iso < VAKYA_MIN || iso > VAKYA_MAX) {
    throw new RangeError('ஆதரிக்கப்படும் ஆண்டுகள் 2000–2049');
  }
  const key = `${iso}|${place.name}`;
  const cached = vakyaDayCache.get(key);
  if (cached) return cached;

  const date = Temporal.PlainDate.from(iso);
  const sl = vakyaRiseSet(iso, place);
  const { rise, set, nextRise: next } = sl;
  const initial = vakyaLimbIndicesAtMs(rise);

  // Gather canonical UTC transitions falling inside [rise, next) from the
  // spanning integer Kali days (exact 0 ms delta across all 6 timezones).
  const kStart = Math.floor(utcMsToKaliDayFrac(rise)) - 1;
  const kEnd = Math.floor(utcMsToKaliDayFrac(next)) + 1;
  const events: VakyaLimbEvent[][] = initial.map(() => []);
  for (let kd = kStart; kd <= kEnd; kd++) {
    if (kd <= MOON_SODHYA_KALI_DAY) continue;
    const dayTransitions = getCanonicalKaliDayTransitions(kd);
    for (let k = 0; k < 5; k++) {
      for (const ev of dayTransitions[k]) {
        if (ev.at > rise && ev.at < next) {
          events[k].push(ev);
        }
      }
    }
  }
  for (let k = 0; k < 5; k++) {
    events[k].sort((a, b) => a.at - b.at);
  }

  const kaliDay = kaliDayFromPlainDate(date);
  const anchorMs = vakyaAnchorMsForKaliDay(kaliDay);
  const sundayZeroWeekday = date.dayOfWeek % 7;
  const windows = buildDayWindows(sundayZeroWeekday, rise, set);
  const risePos = vakyaSunMoonAtMs(rise);
  const result: VakyaDailyCalendar = {
    date,
    rise,
    set,
    next,
    initial,
    events,
    windows,
    tamil: vakyaTamilMonth(date, place),
    kaliDay,
    anchorMs,
    sunDegAtRise: risePos.sunDeg,
    moonDegAtRise: risePos.moonDeg,
    moonRawDegAtRise: risePos.moonRawDeg,
    manyadiArcmin: risePos.manyadiArcmin,
    sunRiseIsHybrid: sl.sunRiseIsHybrid,
    moonrise: sl.moonrise,
    moonset: sl.moonset,
    dayMoonrise: sl.dayMoonrise,
    moonriseIsHybrid: true,
  };
  vakyaDayCache.set(key, result);
  return result;
}

export function vakyaInTamilYear(
  date: Temporal.PlainDate,
  place: Place,
  targetYear: number,
): Temporal.PlainDate {
  const month = vakyaTamilMonth(date, place);
  const anchor = month.start
    .add({ days: 15 })
    .add({ years: targetYear - month.cycleStartYear });
  const dest = vakyaTamilMonth(anchor, place);
  return dest.start.add({
    days: Math.min(month.day, dest.start.until(dest.next).days) - 1,
  });
}

/** Build continuous prev+current+next limb timeline for Vakya Chandrashtamam and ritual rules. */
export function vakyaBuildLimbTimeline(iso: string, place: Place, limbIdx: number): LimbTimeline {
  const date = Temporal.PlainDate.from(iso);
  const prevIso = date.subtract({ days: 1 }).toString();
  const nextIso = date.add({ days: 1 }).toString();
  const cur = vakyaDailyCalendar(iso, place);
  const prev = prevIso >= VAKYA_MIN ? vakyaDailyCalendar(prevIso, place) : cur;
  const next = nextIso <= VAKYA_MAX ? vakyaDailyCalendar(nextIso, place) : cur;
  const events = [
    ...prev.events[limbIdx],
    ...cur.events[limbIdx],
    ...next.events[limbIdx],
  ].sort((a, b) => a.at - b.at);
  return { initial: prev.initial[limbIdx], events };
}

function loadVakyaRitualState(iso: string, place: Place) {
  if (iso < VAKYA_MIN || iso > VAKYA_MAX) return null;
  const cur = vakyaDailyCalendar(iso, place);
  const sl = vakyaRiseSet(iso, place);
  const tithiTL = vakyaBuildLimbTimeline(iso, place, 0);
  const starTL = vakyaBuildLimbTimeline(iso, place, 1);
  return makeRitualState(iso, cur, sl, tithiTL, starTL);
}

/** Classical Dharmasindhu observances computed purely from Vākyakaraṇa limbs and horizon. */
export function vakyaEvaluateDayObservances(iso: string, place: Place): ObservanceBadge[] {
  return evaluateDayObservancesWith(iso, place, loadVakyaRitualState);
}

function ritualPriorityRank(key: ObservanceKey): number {
  const idx = GRID_SYMBOL_PRIORITY.indexOf(key);
  return idx === -1 ? GRID_SYMBOL_PRIORITY.length : idx;
}

export function vakyaBuildMonthGridSummaries(
  start: Temporal.PlainDate,
  end: Temporal.PlainDate,
  place: Place,
  minIso: string = VAKYA_MIN,
  maxIso: string = VAKYA_MAX,
): Record<string, GridDaySummary> {
  const result: Record<string, GridDaySummary> = {};
  const totalDays = start.until(end).days;
  for (let i = 0; i < totalDays; i++) {
    const d = start.add({ days: i });
    const iso = d.toString();
    if (iso < minIso || iso > maxIso) continue;
    const cal = vakyaDailyCalendar(iso, place);
    const badges = vakyaEvaluateDayObservances(iso, place);
    const seen = new Set<ObservanceKey>();
    const ritualBadges: ObservanceBadge[] = [];
    for (const b of badges) {
      if (b.kind === 'astro' || seen.has(b.key)) continue;
      seen.add(b.key);
      ritualBadges.push(b);
    }
    ritualBadges.sort((a, b) => ritualPriorityRank(a.key) - ritualPriorityRank(b.key));
    result[iso] = {
      iso,
      tamilDay: cal.tamil.day,
      tamilMonthIndex: cal.tamil.index,
      badges,
      ritualBadges,
      primaryBadge: ritualBadges[0] ?? null,
    };
  }
  return result;
}
