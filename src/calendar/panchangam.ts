import { Temporal } from '@js-temporal/polyfill';
import { SunPosition, EclipticGeoMoon } from 'astronomy-engine';
import { solarInterval } from '../data/upagrahaTimes';
import {
  getLahiriAyanamsa,
  THITHI_NAMES,
  NAKSHATRAS,
  NITHYA_YOGAS,
  KARANAS,
} from '../data/astroEngine';

export const places = [
  { name: 'கோயம்புத்தூர்', lat: 11.0168, lon: 76.9558, zone: 'Asia/Kolkata' },
  { name: 'சென்னை', lat: 13.0827, lon: 80.2707, zone: 'Asia/Kolkata' },
  { name: 'மதுரை', lat: 9.9252, lon: 78.1198, zone: 'Asia/Kolkata' },
  { name: 'சிங்கப்பூர்', lat: 1.3521, lon: 103.8198, zone: 'Asia/Singapore' },
  { name: 'லண்டன்', lat: 51.5074, lon: -0.1278, zone: 'Europe/London' },
  { name: 'நியூ யார்க்', lat: 40.7128, lon: -74.006, zone: 'America/New_York' },
] as const;
export type Place = (typeof places)[number];
export const MIN = '2000-01-01',
  MAX = '2049-12-31';
export const months =
  'சித்திரை வைகாசி ஆனி ஆடி ஆவணி புரட்டாசி ஐப்பசி கார்த்திகை மார்கழி தை மாசி பங்குனி'.split(
    ' ',
  );
export const cycleYears =
  'பிரபவ விபவ சுக்கில பிரமோதூத பிரசோற்பத்தி ஆங்கீரச ஸ்ரீமுக பவ யுவ தாது ஈஸ்வர வெகுதானிய பிரமாதி விக்கிரம விஷு சித்திரபானு சுபானு தாரண பார்த்திப விய சர்வசித்து சர்வதாரி விரோதி விக்ருதி கர நந்தன விஜய ஜய மன்மத துன்முகி ஹேவிளம்பி விளம்பி விகாரி சார்வரி பிலவ சுபகிருது சோபகிருது குரோதி விசுவாவசு பராபவ பிலவங்க கீலக சௌமிய சாதாரண விரோதிகிருது பரிதாபி பிரமாதீச ஆனந்த ராட்சச நள பிங்கள காளயுக்தி சித்தார்த்தி ரௌத்திரி துன்மதி துந்துபி ருத்ரோத்காரி ரக்தாட்சி குரோதன அட்சய'.split(
    ' ',
  );
const dayMs = 86400000;
const wrap = (n: number) => ((n % 360) + 360) % 360;
const ayanamsa = (ms: number) => getLahiriAyanamsa(ms / dayMs + 2440587.5);
const sun = (ms: number) => wrap(SunPosition(new Date(ms)).elon - ayanamsa(ms));
const solarSign = (ms: number) => Math.floor(sun(ms) / 30);
export const dateAt = (ms: number, place: Place) =>
  Temporal.Instant.fromEpochMilliseconds(ms)
    .toZonedDateTimeISO(place.zone)
    .toPlainDate();
function daylight(date: Temporal.PlainDate, p: Place) {
  const noon = date.toZonedDateTime({
    timeZone: p.zone,
    plainTime: '12:00',
  }).epochMilliseconds;
  const interval = solarInterval(noon, p.lat, p.lon);
  if (!interval?.day || !dateAt(interval.start, p).equals(date))
    throw new Error('சூரிய உதயம் கிடைக்கவில்லை');
  return interval;
}
export function panchangDateAt(ms: number, place: Place) {
  const date = dateAt(ms, place);
  return ms < daylight(date, place).start ? date.subtract({ days: 1 }) : date;
}
// Find the new index to within one second.
function crossing(lo: number, hi: number, index: (ms: number) => number) {
  const before = index(lo);
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (index(mid) === before) lo = mid;
    else hi = mid;
  }
  return hi;
}
function ingressDate(ms: number, p: Place) {
  const civil = dateAt(ms, p);
  return ms <= daylight(civil, p).end ? civil : civil.add({ days: 1 });
}
export function tamilMonth(date: Temporal.PlainDate, p: Place) {
  const sunset = daylight(date, p).end;
  const index = solarSign(sunset);
  // Scan toward the target first to avoid crossing two boundaries.
  let lo = sunset,
    hi = sunset;
  while (solarSign(lo) === index) lo -= dayMs;
  while (solarSign(hi) === index) hi += dayMs;
  const start = ingressDate(crossing(lo, lo + dayMs, solarSign), p);
  const next = ingressDate(crossing(hi - dayMs, hi, solarSign), p);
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
export const limbNames = ['திதி', 'நட்சத்திரம்', 'பாதம்', 'யோகம்', 'கரணம்'];
function indices(ms: number) {
  const s = sun(ms);
  const m = wrap(EclipticGeoMoon(new Date(ms)).lon - ayanamsa(ms));
  const phase = wrap(m - s);
  return [
    Math.floor(phase / 12),
    Math.floor((m * 27) / 360),
    Math.floor((m * 108) / 360),
    Math.floor((wrap(m + s) * 27) / 360),
    Math.floor(phase / 6),
  ];
}
export function limbLabel(k: number, i: number) {
  if (k === 0)
    return (
      (i < 15 ? 'வளர்பிறை' : 'தேய்பிறை') +
      ' · ' +
      (i === 14 ? 'பௌர்ணமி' : i === 29 ? 'அமாவாசை' : THITHI_NAMES[i % 15])
    );
  if (k === 1) return NAKSHATRAS[i];
  if (k === 2) return String((i % 4) + 1);
  if (k === 3) return NITHYA_YOGAS[i];
  return KARANAS[i === 0 ? 10 : i >= 57 ? i - 50 : (i - 1) % 7];
}
export function dailyCalendar(iso: string, p: Place) {
  const date = Temporal.PlainDate.from(iso);
  if (iso < MIN || iso > MAX)
    throw new RangeError('ஆதரிக்கப்படும் ஆண்டுகள் 2000–2049');
  const { start: rise, end: set } = daylight(date, p);
  const next = daylight(date.add({ days: 1 }), p).start;
  const initial = indices(rise);
  const events: { at: number; index: number }[][] = initial.map(() => []);
  let before = initial;
  for (let left = rise; left < next - 1; left += 7200000) {
    const right = Math.min(left + 7200000, next - 1);
    const after = indices(right);
    after.forEach((value, k) => {
      if (value !== before[k])
        events[k].push({
          at: crossing(left, right, (ms) => indices(ms)[k]),
          index: value,
        });
    });
    before = after;
  }
  const weekday = date.dayOfWeek % 7;
  const windows = [
    { name: 'ராகு காலம்', part: [8, 2, 7, 5, 6, 4, 3][weekday] },
    { name: 'எமகண்டம்', part: [5, 4, 3, 2, 1, 7, 6][weekday] },
    { name: 'குளிகை', part: [7, 6, 5, 4, 3, 2, 1][weekday] },
  ].map(({ name, part }) => ({
    name,
    start: rise + ((set - rise) * (part - 1)) / 8,
    end: rise + ((set - rise) * part) / 8,
  }));
  return {
    date,
    rise,
    set,
    next,
    initial,
    events,
    windows,
    tamil: tamilMonth(date, p),
  };
}

export function inTamilYear(
  date: Temporal.PlainDate,
  p: Place,
  target: number,
) {
  const month = tamilMonth(date, p);
  // Mid-month remains inside the same solar sign after a civil-year jump.
  const anchor = month.start
    .add({ days: 15 })
    .add({ years: target - month.cycleStartYear });
  const dest = tamilMonth(anchor, p);
  return dest.start.add({
    days: Math.min(month.day, dest.start.until(dest.next).days) - 1,
  });
}
