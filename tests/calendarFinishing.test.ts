import test from 'node:test';
import assert from 'node:assert/strict';
import { Temporal } from '@js-temporal/polyfill';
import { dailyCalendar, MAX, MIN, places } from '../src/calendar/panchangam';
import { buildDayWindows, solarLunarTimes } from '../src/calendar/observances';
import { vakyaDailyCalendar } from '../src/calendar/vakya';
import {
  computeAbhijitMuhurtham,
  computeBrahmaMuhurtham,
  computeDurmuhurtham,
  computeThyajyamWindows,
  DURMUHURTHAM_DAY_INDICES,
  DURMUHURTHAM_NIGHT_INDICES,
  evaluateKariNaal,
  KARI_NAAL_DAYS_BY_MONTH,
  THYAJYAM_OFFSETS,
} from '../src/calendar/advisoryWindows';
import { resolveFullNakshatraSpans, resolvePreviousSunset } from '../src/calendar/advisorySpanHelper';

const COIMBATORE = places[0];
const CHENNAI = places[1];

const fmtMin = (ms: number, zone: string) =>
  Temporal.Instant.fromEpochMilliseconds(Math.round(ms / 60000) * 60000)
    .toZonedDateTimeISO(zone)
    .toPlainTime()
    .toString({ smallestUnit: 'minute' });

const diffMinutes = (a: string, b: string) => {
  const [ah, am] = a.split(':').map(Number);
  const [bh, bm] = b.split(':').map(Number);
  return Math.abs(ah * 60 + am - (bh * 60 + bm));
};

test('Coimbatore 2026-12-25 Vakya Brahma, Abhijit, Durmuhurtham match Nava benchmarks', () => {
  const iso = '2026-12-25';
  const vc = vakyaDailyCalendar(iso, COIMBATORE);
  const prevSet = resolvePreviousSunset(iso, COIMBATORE, 'vakya', 'center');
  const wd = Temporal.PlainDate.from(iso).dayOfWeek % 7; // 5 (Friday)
  const wins = buildDayWindows(wd, vc.rise, vc.set);

  const brahma = computeBrahmaMuhurtham(prevSet, vc.rise);
  const abhijit = computeAbhijitMuhurtham(wd, vc.rise, vc.set, wins[0]);
  const dur = computeDurmuhurtham(wd, vc.rise, vc.set, vc.next);

  const bS = fmtMin(brahma.start!, COIMBATORE.zone);
  const bE = fmtMin(brahma.end!, COIMBATORE.zone);
  const aS = fmtMin(abhijit.start, COIMBATORE.zone);
  const aE = fmtMin(abhijit.end, COIMBATORE.zone);
  const d1S = fmtMin(dur[0].start, COIMBATORE.zone);
  const d1E = fmtMin(dur[0].end, COIMBATORE.zone);
  const d2S = fmtMin(dur[1].start, COIMBATORE.zone);
  const d2E = fmtMin(dur[1].end, COIMBATORE.zone);

  console.log('[Advisory Vakya Coimbatore 2026-12-25]', {
    brahma: `${bS}-${bE}`,
    fixedBrahma: `${fmtMin(brahma.fixedStart!, COIMBATORE.zone)}-${fmtMin(brahma.fixedEnd!, COIMBATORE.zone)}`,
    abhijit: `${aS}-${aE}`,
    abhijitRahuOverlap: abhijit.overlapsRahu,
    dur: [`${d1S}-${d1E}`, `${d2S}-${d2E}`],
  });

  // Within <= 2 min of Nava printed rounding (05:00-05:50, 11:59-12:44, 08:57-09:43, 12:44-13:30)
  assert.equal(brahma.available, true);
  assert.ok(brahma.start !== null && brahma.end !== null);
  assert.ok(diffMinutes(bS, '05:00') <= 2, `Brahma start ${bS}`);
  assert.ok(diffMinutes(bE, '05:50') <= 2, `Brahma end ${bE}`);
  assert.equal(abhijit.available, true);
  assert.equal(abhijit.overlapsRahu, true); // Friday overlaps Rahu Kaalam
  assert.ok(diffMinutes(aS, '11:59') <= 2, `Abhijit start ${aS}`);
  assert.ok(diffMinutes(aE, '12:44') <= 2, `Abhijit end ${aE}`);
  assert.equal(dur.length, 2);
  assert.ok(diffMinutes(d1S, '08:57') <= 2, `Dur1 start ${d1S}`);
  assert.ok(diffMinutes(d1E, '09:43') <= 2, `Dur1 end ${d1E}`);
  assert.ok(diffMinutes(d2S, '12:44') <= 2, `Dur2 start ${d2S}`);
  assert.ok(diffMinutes(d2E, '13:30') <= 2, `Dur2 end ${d2E}`);

  // Optional fixed 96-48 min Brahma reference strictly equals 48 minutes
  assert.equal(brahma.fixedEnd! - brahma.fixedStart!, 48 * 60000);
});

test('Abhijit Wednesday exclusion and Durmuhurtham all 7 weekdays incl. Tuesday night 7th', () => {
  const rise = Date.UTC(2026, 11, 23, 1, 0, 0);
  const set = Date.UTC(2026, 11, 23, 12, 30, 0);
  const nextRise = Date.UTC(2026, 11, 24, 1, 0, 0);

  const wedAbh = computeAbhijitMuhurtham(3, rise, set);
  assert.equal(wedAbh.available, false);
  assert.ok(wedAbh.noteTa?.includes('புதன்கிழமை'));

  const expectedDay = [[14], [9, 12], [4], [8], [6, 12], [4, 9], [1, 2]];
  for (let wd = 0; wd < 7; wd++) {
    assert.deepEqual(Array.from(DURMUHURTHAM_DAY_INDICES[wd]), expectedDay[wd]);
    const slots = computeDurmuhurtham(wd, rise, set, nextRise);
    const daySlots = slots.filter((s) => s.period === 'day');
    const nightSlots = slots.filter((s) => s.period === 'night');
    assert.equal(daySlots.length, expectedDay[wd].length);
    if (wd === 2) {
      assert.deepEqual(Array.from(DURMUHURTHAM_NIGHT_INDICES[wd]), [7]);
      assert.equal(nightSlots.length, 1);
      assert.equal(nightSlots[0].index1, 7);
      assert.ok(nightSlots[0].start >= set && nightSlots[0].end <= nextRise);
    } else {
      assert.equal(nightSlots.length, 0);
    }
  }
});

test('Thyajyam/Varjyam verifies all 27 offsets, non-24h scaling, clipping, and source notes', () => {
  const expectedOffsets = [
    50, 24, 30, 40, 14, 21, 30, 20, 32,
    30, 20, 18, 21, 20, 14, 14, 10, 14,
    56, 24, 20, 10, 10, 18, 16, 24, 30,
  ];
  assert.deepEqual(Array.from(THYAJYAM_OFFSETS), expectedOffsets);

  // Non-24h nakshatra span: 25 hours (1500 minutes)
  const rise = Date.UTC(2026, 11, 25, 1, 0, 0);
  const nextRise = Date.UTC(2026, 11, 26, 1, 0, 0);
  const segStart = rise - 20 * 3600000;
  const segEnd = segStart + 25 * 3600000;
  // Moola (index0=18, nak1=19, offset=56/60 of 25h = 23h20m after segStart -> rawStart=rise+3h20m)
  const moola = computeThyajyamWindows(rise, nextRise, [
    { nakshatraIndex0: 18, start: segStart, end: segEnd },
  ]);
  assert.equal(moola.length, 1);
  assert.equal(moola[0].nakshatra1, 19);
  assert.equal(moola[0].offsetGhatis, 56);
  assert.equal(moola[0].rawStart, segStart + (25 * 3600000 * 56) / 60);
  assert.equal(moola[0].rawEnd, segStart + (25 * 3600000 * 60) / 60);
  assert.ok(moola[0].noteTa?.includes('56'));
  assert.ok(moola[0].noteTa?.includes('20'));

  // Purva Bhadrapada (index0=24, nak1=25, offset=16) includes source ambiguity note
  const pb = computeThyajyamWindows(rise, nextRise, [
    { nakshatraIndex0: 24, start: rise, end: rise + 24 * 3600000 },
  ]);
  assert.equal(pb[0].offsetGhatis, 16);
  assert.ok(pb[0].noteTa?.includes('16'));

  // Clipping across sunrise boundary preserves rawStart/rawEnd
  const clipped = computeThyajyamWindows(rise, nextRise, [
    { nakshatraIndex0: 0, start: rise - 20.5 * 3600000, end: rise + 3.5 * 3600000 }, // Ashwini 50/60 = 20h -> starts 30m before rise
  ]);
  assert.equal(clipped.length, 1);
  assert.equal(clipped[0].clipped, true);
  assert.ok(clipped[0].rawStart < rise);
  assert.equal(clipped[0].displayStart, rise);

  // Full nakshatra span resolver works on real Vakya and Drik Dec 25 Coimbatore
  const vc = vakyaDailyCalendar('2026-12-25', COIMBATORE);
  const vSpans = resolveFullNakshatraSpans('2026-12-25', COIMBATORE, 'vakya', vc.rise, vc.next);
  assert.ok(vSpans.length >= 1);
  const vThy = computeThyajyamWindows(vc.rise, vc.next, vSpans);
  assert.ok(vThy.length >= 1);

  const dc = dailyCalendar('2026-12-25', COIMBATORE);
  const dSl = solarLunarTimes('2026-12-25', COIMBATORE, 'apparent');
  const dSpans = resolveFullNakshatraSpans('2026-12-25', COIMBATORE, 'drik', dSl.rise, dSl.nextRise);
  assert.ok(dSpans.length >= 1);
  // Real Drik vs Vakya difference preserved
  assert.notEqual(vSpans[0].end, dSpans[0].end);
  assert.ok(dc.tamil.day === 10);
});

test('Kari Naal has exactly 34 dates, Aippasi 20 variant note, and matches Chennai Drik Dec 2026 checks', () => {
  const totalDays = KARI_NAAL_DAYS_BY_MONTH.reduce((acc, arr) => acc + arr.length, 0);
  assert.equal(totalDays, 34);

  // Aippasi 20 (monthIndex=6, day=20)
  const aip20 = evaluateKariNaal(6, 20);
  assert.equal(aip20.isKariNaal, true);
  assert.equal(aip20.hasVariantNote, true);
  assert.ok(aip20.variantNoteTa?.includes('ஐப்பசி 20'));

  // Chennai Drik Dec 2026 checks
  const dec21 = dailyCalendar('2026-12-21', CHENNAI);
  const dec25 = dailyCalendar('2026-12-25', CHENNAI);
  const dec26 = dailyCalendar('2026-12-26', CHENNAI);

  assert.equal(dec21.tamil.index, 8); // Margazhi
  assert.equal(dec21.tamil.day, 6);
  assert.equal(evaluateKariNaal(dec21.tamil.index, dec21.tamil.day).isKariNaal, true);

  assert.equal(dec25.tamil.index, 8);
  assert.equal(dec25.tamil.day, 10);
  assert.equal(evaluateKariNaal(dec25.tamil.index, dec25.tamil.day).isKariNaal, false);

  assert.equal(dec26.tamil.index, 8);
  assert.equal(dec26.tamil.day, 11);
  assert.equal(evaluateKariNaal(dec26.tamil.index, dec26.tamil.day).isKariNaal, true);
});

test('Advisory edge dates MIN and MAX never fabricate +/-2 day boundaries or previous sunset', () => {
  // Lower edge (2000-01-01): previous sunset is null -> Brahma 14/15 unavailable
  const prevEdge = resolvePreviousSunset(MIN, COIMBATORE, 'drik', 'apparent');
  assert.equal(prevEdge, null);
  const minSl = solarLunarTimes(MIN, COIMBATORE, 'apparent');
  const brahmaEdge = computeBrahmaMuhurtham(prevEdge, minSl.rise);
  assert.equal(brahmaEdge.available, false);
  assert.equal(brahmaEdge.start, null);
  assert.equal(brahmaEdge.end, null);

  // Lower edge full nakshatra spans must not fabricate a start transition before MIN
  const minSpans = resolveFullNakshatraSpans(MIN, COIMBATORE, 'drik', minSl.rise, minSl.nextRise);
  assert.ok(minSpans.some((s) => s.start === null && Boolean(s.unavailableReasonTa)));
  const minThy = computeThyajyamWindows(minSl.rise, minSl.nextRise, minSpans);
  assert.ok(minThy.every((w) => w.rawStart >= minSl.rise - 2 * 86400000));

  // Upper edge (2049-12-31): trailing nakshatra span must not fabricate an end transition past MAX
  const maxSl = solarLunarTimes(MAX, COIMBATORE, 'apparent');
  const maxSpans = resolveFullNakshatraSpans(MAX, COIMBATORE, 'drik', maxSl.rise, maxSl.nextRise);
  assert.ok(maxSpans.some((s) => s.end === null && Boolean(s.unavailableReasonTa)));
});
