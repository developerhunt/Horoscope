import { Temporal } from '@js-temporal/polyfill';
import type { HoroscopeInput } from '../types';
import { TAMIL_NADU_CITIES } from './cities';

const DAY = 86400000;
const rad = Math.PI / 180;
export const METHOD = 'phaladeepika-bphs-start-hindu-lahiri-v1';

// Sunday = 0. Night starts four weekday steps later (inclusive fifth).
export function portions(weekday: number, day: boolean) {
  const first = (weekday + (day ? 0 : 4)) % 7;
  return {
    mandi: (day ? [26,22,18,14,10,6,2] : [10,6,2,26,22,18,14])[weekday] / 30,
    first, saturn: 1 + (6 - first + 7) % 7
  };
}

// Meeus low-precision apparent solar longitude, projected onto the equator.
// Sine of geocentric center altitude, zero ecliptic latitude, no refraction.
function altitude(ms: number, lat: number, lon: number) {
  const d = ms / DAY - 10957.5;
  const t = d / 36525;
  const m = (357.52911 + 35999.05029*t - 0.0001537*t*t)*rad;
  const omega = (125.04 - 1934.136*t)*rad;
  const lambda = (280.46646 + 36000.76983*t + 0.0003032*t*t
    + (1.914602 - 0.004817*t)*Math.sin(m) + 0.019993*Math.sin(2*m)
    + 0.000289*Math.sin(3*m) - 0.00569 - 0.00478*Math.sin(omega))*rad;
  const eps = (23.4392911 - 0.0130042*t + 0.00256*Math.cos(omega))*rad;
  const theta = (280.46061837 + 360.98564736629*d + 0.000387933*t*t + lon
    - 0.00478*Math.sin(omega)*Math.cos(eps))*rad;
  return Math.sin(lat*rad)*Math.sin(lambda)*Math.sin(eps) + Math.cos(lat*rad) *
    (Math.cos(theta)*Math.cos(lambda) + Math.sin(theta)*Math.sin(lambda)*Math.cos(eps));
}

export function solarInterval(birth: number, lat: number, lon: number) {
  if (!Number.isFinite(birth) || !(Math.abs(lat) < 66.5 && Math.abs(lon) <= 180)) return;
  // Absolute UTC brackets give the same crossing millisecond from either side.
  const step = DAY / 48;
  const base = Math.floor(birth / step)*step;
  let start: number | undefined;
  let up = altitude(base - DAY, lat, lon) >= 0;
  for (let i = -47; i <= 49; i++) {
    let hi = base + i*step;
    const next = altitude(hi, lat, lon) >= 0;
    if (next === up) continue;
    let lo = hi - step;
    while (hi - lo > 1) {
      const mid = Math.floor((hi + lo)/2);
      if ((altitude(mid, lat, lon) >= 0) === next) hi = mid;
      else lo = mid;
    }
    if (hi > birth) return start === undefined ? undefined : { start, end: hi, day: up };
    start = hi;
    up = next;
  }
}

function coordinate(value: string | undefined, latitude: boolean) {
  const raw = value?.trim().toUpperCase() ?? '';
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw)) return Number(raw);
  const match = raw.match(/^(\d+)°\s*(\d+(?:\.\d+)?)'\s*([NSEW])$/);
  if (!match || Number(match[2]) >= 60 || !(latitude ? 'NS' : 'EW').includes(match[3])) return NaN;
  return (Number(match[1]) + Number(match[2])/60) * ('SW'.includes(match[3]) ? -1 : 1);
}

export function upagrahaTimes(input: HoroscopeInput) {
  const lat = coordinate(input.lat, true), lon = coordinate(input.lon, false);
  const localCity = TAMIL_NADU_CITIES.some(c => c.lat === input.lat && c.long === input.lon);
  const zone = input.timezone || (localCity ? 'Asia/Kolkata' : undefined);
  if (!zone || !/^\d{4}-\d{2}-\d{2}$/.test(input.dob) || !/^\d{2}:\d{2}$/.test(input.tob)) return;
  try {
    const local = Temporal.PlainDateTime.from(input.dob + 'T' + input.tob);
    if (local.year < 1900 || local.year > 2100) return;
    const birth = local.toZonedDateTime(zone, { disambiguation: 'reject' });
    const interval = solarInterval(birth.epochMilliseconds, lat, lon);
    if (!interval) return;
    const { start, end, day } = interval;
    const zoned = (ms: number) => Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone);
    const { mandi, saturn } = portions(zoned(start).dayOfWeek % 7, day);
    const event = (fraction: number) => {
      const ms = start + Math.round((end - start)*fraction);
      return { jd: ms / DAY + 2440587.5, local: zoned(ms).toString({ smallestUnit: 'millisecond', timeZoneName: 'never' }) };
    };
    const daylight = day ? interval : solarInterval(
      zoned(start).toPlainDate().equals(local.toPlainDate()) ? start - 1 : end, lat, lon);
    const clock = (ms: number) => zoned(ms).toPlainTime().toString({ smallestUnit: 'minute' });
    return { lat, lon, sunrise: daylight && clock(daylight.start), sunset: daylight && clock(daylight.end), mandi: event(mandi), gulika: event((saturn - 1)/8), interval };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    // Unknown zone, invalid date, or skipped/repeated local wall clock.
  }
}

export const unavailable = 'மாந்தி, குளிகன் கணிக்க இயலவில்லை. பிறந்த இடம், நேர மண்டலம் மற்றும் சூரிய உதயத் தரவு தேவை.';
export const horizon = 'லாஹிரி · சூரிய மையம் · ஒளிவிலக்கு இன்றி';
export const methodLabel = (name: string) => name === 'Mandi'
  ? 'பலதீபிகை · பகல் அல்லது இரவின் 30 பங்குகளில் வார நாளுக்குரிய நேரம்'
  : 'BPHS · சனியின் எட்டில் ஒரு பங்கின் தொடக்கம்';

export function validEvent(value: unknown): boolean {
  if (typeof value !== 'string' || !/[+-]\d{2}:\d{2}$/.test(value)) return false;
  try {
    Temporal.Instant.from(value);
    return true;
  } catch {
    return false;
  }
}

export function displayEvent(iso: string) {
  return Temporal.PlainDateTime.from(iso).toString({ smallestUnit: 'second', roundingMode: 'halfExpand' })
    .replace('T', ' ') + ' ' + iso.slice(-6);
}
