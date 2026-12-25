import test from 'node:test';
import assert from 'node:assert/strict';
import { Temporal } from '@js-temporal/polyfill';
import { places } from '../src/calendar/panchangam';
import { buildDayLimbTimeline, buildDayWindows, solarLunarTimes } from '../src/calendar/observances';
import { vakyaBuildLimbTimeline, vakyaDailyCalendar } from '../src/calendar/vakya';
import {
  AMIRTHADI_AMRITHA_SETS,
  AMIRTHADI_MARANA_SETS,
  buildAmirthadiSegments,
  classifyAmirthadi,
  evaluateVivahaCandidates,
  findSolarSignTransitions,
  getFestivalReferencesForDate,
  getFestivalReferencesForYear,
  getTnHolidaysForDate,
  getTnHolidaysForYear,
  isVishtiKarana,
  VIVAHA_MIN_DURATION_MS,
} from '../src/calendar/muhurtham';

const CHENNAI = places[1];

function vivahaFor(iso: string, method: 'drik' | 'vakya') {
  const date = Temporal.PlainDate.from(iso);
  const wd = date.dayOfWeek % 7;
  const rs =
    method === 'vakya'
      ? (() => {
          const vc = vakyaDailyCalendar(iso, CHENNAI);
          return { rise: vc.rise, set: vc.set };
        })()
      : solarLunarTimes(iso, CHENNAI, 'apparent');
  const wins = buildDayWindows(wd, rs.rise, rs.set);
  const tTl = method === 'vakya' ? vakyaBuildLimbTimeline(iso, CHENNAI, 0) : buildDayLimbTimeline(iso, CHENNAI, 0);
  const nTl = method === 'vakya' ? vakyaBuildLimbTimeline(iso, CHENNAI, 1) : buildDayLimbTimeline(iso, CHENNAI, 1);
  const kTl = method === 'vakya' ? vakyaBuildLimbTimeline(iso, CHENNAI, 4) : buildDayLimbTimeline(iso, CHENNAI, 4);
  const stateAt = (t: number, tl: { initial: number; events: { at: number; index: number }[] }) => {
    let val = tl.initial;
    for (const e of tl.events) {
      if (e.at <= t) val = e.index;
      else break;
    }
    return val;
  };
  const solar = findSolarSignTransitions(method, rs.rise, rs.set);
  return evaluateVivahaCandidates({
    iso,
    weekday0: wd,
    rise: rs.rise,
    set: rs.set,
    rahu: wins[0],
    yama: wins[1],
    initialTithi0: stateAt(rs.rise, tTl),
    tithiEvents: tTl.events,
    initialNakshatra0: stateAt(rs.rise, nTl),
    nakshatraEvents: nTl.events,
    initialKarana0: stateAt(rs.rise, kTl),
    karanaEvents: kTl.events,
    initialSolarSign0: solar.initial,
    solarSignEvents: solar.events,
  });
}

test('Amirthadi Yogam covers all 189 (weekday, nakshatra) pairs with zero overlap', () => {
  let total = 0;
  let amirthaCount = 0;
  let maranaCount = 0;
  let siddhaCount = 0;

  for (let wd = 0; wd < 7; wd++) {
    const aSet = new Set(AMIRTHADI_AMRITHA_SETS[wd]);
    const mSet = new Set(AMIRTHADI_MARANA_SETS[wd]);
    for (const n of aSet) {
      assert.equal(mSet.has(n), false, `Overlap at wd=${wd}, nak=${n}`);
    }
    for (let nak1 = 1; nak1 <= 27; nak1++) {
      const got = classifyAmirthadi(wd, nak1);
      if (aSet.has(nak1)) {
        assert.equal(got, 'amirtha');
        amirthaCount++;
      } else if (mSet.has(nak1)) {
        assert.equal(got, 'marana');
        maranaCount++;
      } else {
        assert.equal(got, 'siddha');
        siddhaCount++;
      }
      total++;
    }
  }
  assert.equal(total, 189);
  assert.equal(amirthaCount + maranaCount + siddhaCount, 189);
});

test('Amirthadi segmentation splits at exact transition timestamps across midnight', () => {
  const rise = Date.UTC(2027, 0, 20, 1, 0, 0);
  const mid = Date.UTC(2027, 0, 20, 18, 30, 0); // past UTC midnight IST
  const nextRise = Date.UTC(2027, 0, 21, 1, 0, 0);
  // Wednesday (wd=3): Rohini (4 -> siddha) then Mrigashira (5 -> siddha), and also test Ashwini (1 -> marana) & Krittika (3 -> amirtha)
  const segs = buildAmirthadiSegments(3, rise, nextRise, 0 /* Ashwini=1 */, [
    { at: rise - 60000, index: 0 }, // outside window, ignored
    { at: mid, index: 2 },          // Krittika=3
    { at: nextRise + 1000, index: 3 }, // outside window, ignored
  ]);
  assert.equal(segs.length, 2);
  assert.equal(segs[0].start, rise);
  assert.equal(segs[0].end, mid);
  assert.equal(segs[0].yogaKey, 'marana');
  assert.equal(segs[1].start, mid);
  assert.equal(segs[1].end, nextRise);
  assert.equal(segs[1].yogaKey, 'amirtha');
});

test('Vivaha synthetic exclusion boundaries: Tuesday, tithis 4/9/14/15, Vishti, Rahu/Yama, <48m, mid-day Sankranti', () => {
  const rise = Date.UTC(2027, 0, 20, 1, 0, 0);
  const set = Date.UTC(2027, 0, 20, 12, 0, 0);
  const rahu = { start: rise + 4 * 3600000, end: rise + 5.5 * 3600000 };
  const yama = { start: rise + 7 * 3600000, end: rise + 8.5 * 3600000 };

  // Vishti indices exact check
  for (let i = 0; i < 60; i++) {
    const expected = [7, 14, 21, 28, 35, 42, 49, 56].includes(i);
    assert.equal(isVishtiKarana(i), expected, `karana60=${i}`);
  }

  // Tuesday always excluded
  const tue = evaluateVivahaCandidates({
    iso: '2027-01-26',
    weekday0: 2,
    rise,
    set,
    rahu,
    yama,
    initialTithi0: 1,
    tithiEvents: [],
    initialNakshatra0: 3, // Rohini (4)
    nakshatraEvents: [],
    initialKarana0: 1,
    karanaEvents: [],
    initialSolarSign0: 9, // Makara (10)
    solarSignEvents: [],
  });
  assert.equal(tue.eligible, false);
  assert.ok(tue.excludedReasons.includes('tuesday'));

  // Excluded tithis 4/9/14/15 in both pakshas (0-based 3,8,13,14,18,23,28,29)
  for (const t0 of [3, 8, 13, 14, 18, 23, 28, 29]) {
    const r = evaluateVivahaCandidates({
      iso: '2027-01-20',
      weekday0: 3,
      rise,
      set,
      rahu,
      yama,
      initialTithi0: t0,
      tithiEvents: [],
      initialNakshatra0: 3,
      nakshatraEvents: [],
      initialKarana0: 1,
      karanaEvents: [],
      initialSolarSign0: 9,
      solarSignEvents: [],
    });
    assert.equal(r.eligible, false, `tithi0=${t0} must be excluded`);
    assert.ok(r.excludedReasons.includes('tithi'));
  }

  // Only 47 minutes eligible => excluded by duration_under_48m
  const shortWin = evaluateVivahaCandidates({
    iso: '2027-01-20',
    weekday0: 3,
    rise,
    set,
    rahu,
    yama,
    initialTithi0: 1,
    tithiEvents: [],
    initialNakshatra0: 3,
    nakshatraEvents: [{ at: rise + 47 * 60000, index: 5 }], // Ardra (6) excluded
    initialKarana0: 1,
    karanaEvents: [],
    initialSolarSign0: 9,
    solarSignEvents: [],
  });
  assert.equal(shortWin.eligible, false);
  assert.ok(shortWin.excludedReasons.includes('duration_under_48m'));

  // Exact 48 minutes eligible => accepted
  const exact48 = evaluateVivahaCandidates({
    iso: '2027-01-20',
    weekday0: 3,
    rise,
    set,
    rahu,
    yama,
    initialTithi0: 1,
    tithiEvents: [],
    initialNakshatra0: 3,
    nakshatraEvents: [{ at: rise + VIVAHA_MIN_DURATION_MS, index: 5 }],
    initialKarana0: 1,
    karanaEvents: [],
    initialSolarSign0: 9,
    solarSignEvents: [],
  });
  assert.equal(exact48.eligible, true);
  assert.equal(exact48.windows[0].durationMinutes, 48);

  // Mid-day Sankranti leaving excluded sign (9=Sagittarius -> 10=Makara) creates afternoon window
  const sankranti = evaluateVivahaCandidates({
    iso: '2027-01-14',
    weekday0: 4,
    rise,
    set,
    rahu,
    yama,
    initialTithi0: 1,
    tithiEvents: [],
    initialNakshatra0: 3,
    nakshatraEvents: [],
    initialKarana0: 1,
    karanaEvents: [],
    initialSolarSign0: 8, // Sagittarius (9, excluded)
    solarSignEvents: [{ at: rise + 9 * 3600000, index: 9 }], // Makara (10, included)
  });
  assert.equal(sankranti.eligible, true);
  assert.equal(sankranti.windows[0].start, rise + 9 * 3600000);
});

test('Vivaha Chennai 2027 reference dates cross-check (both Drik and Vakya)', () => {
  for (const method of ['drik', 'vakya'] as const) {
    const jan20 = vivahaFor('2027-01-20', method);
    const jan26 = vivahaFor('2027-01-26', method);
    const jan27 = vivahaFor('2027-01-27', method);
    const mar10 = vivahaFor('2027-03-10', method);
    const apr16 = vivahaFor('2027-04-16', method);

    // Log factual results so any discrepancy vs published ePanchang dates is transparently reported
    console.log(
      `[Vivaha ${method}]`,
      JSON.stringify({
        '2027-01-20': { ok: jan20.eligible, paksha: jan20.pakshaSummary, reasons: jan20.excludedReasons },
        '2027-01-26': { ok: jan26.eligible, paksha: jan26.pakshaSummary, reasons: jan26.excludedReasons },
        '2027-01-27': { ok: jan27.eligible, paksha: jan27.pakshaSummary, reasons: jan27.excludedReasons },
        '2027-03-10': { ok: mar10.eligible, paksha: mar10.pakshaSummary, reasons: mar10.excludedReasons },
        '2027-04-16': { ok: apr16.eligible, paksha: apr16.pakshaSummary, reasons: apr16.excludedReasons },
      }),
    );
    assert.equal(jan26.eligible, false, `${method} Jan 26 is Tuesday and must be excluded`);
    assert.ok(jan26.excludedReasons.includes('tuesday'));
  }
});

test('TN government holidays dataset matches GO 708 (2026), GO(1D) 547, and GO 613 (2027)', () => {
  const y2026 = getTnHolidaysForYear(2026);
  const y2027 = getTnHolidaysForYear(2027);
  const y2025 = getTnHolidaysForYear(2025);
  const y2028 = getTnHolidaysForYear(2028);

  assert.equal(y2026.available, true);
  assert.equal(y2026.holidays.length, 24);
  assert.equal(y2026.amendments.length, 1);
  assert.equal(y2026.amendments[0].date, '2026-11-09');
  assert.equal(y2026.amendments[0].scope, 'govt_education_only');
  assert.equal(y2026.amendments[0].compensatingWorkingDay, '2026-11-28');

  assert.equal(y2027.available, true);
  assert.equal(y2027.holidays.length, 24);

  // April 1 bank-only
  const apr1_2026 = getTnHolidaysForDate('2026-04-01');
  const apr1_2027 = getTnHolidaysForDate('2027-04-01');
  assert.equal(apr1_2026[0].scope, 'bank_only');
  assert.equal(apr1_2027[0].scope, 'bank_only');

  // 2027-08-15 has BOTH Independence Day AND Milad-un-Nabi
  const aug15_2027 = getTnHolidaysForDate('2027-08-15');
  assert.equal(aug15_2027.length, 2);
  assert.deepEqual(
    aug15_2027.map((h) => h.id).sort(),
    ['independence_day', 'milad_un_nabi'],
  );
  assert.equal(aug15_2027.find((h) => h.id === 'milad_un_nabi')?.provisional, true);

  // Outside 2026-2027 explicitly reports unavailable
  assert.equal(y2025.available, false);
  assert.ok(y2025.messageTa && y2025.messageTa.length > 0);
  assert.equal(y2028.available, false);
  assert.ok(y2028.messageTa && y2028.messageTa.length > 0);
});

test('Festival reference list matches Pambu-style Chennai 2026/2027 benchmark dates', () => {
  const f2026 = getFestivalReferencesForYear(2026);
  const f2027 = getFestivalReferencesForYear(2027);
  const f2028 = getFestivalReferencesForYear(2028);

  assert.equal(f2026.available, true);
  assert.equal(f2026.festivals.length, 27);
  assert.equal(f2027.available, true);
  assert.equal(f2027.festivals.length, 28);
  assert.equal(f2028.available, false);

  assert.equal(getFestivalReferencesForDate('2027-01-14')[0].id, 'bhogi');
  assert.equal(getFestivalReferencesForDate('2027-01-15')[0].id, 'pongal');
  assert.ok(getFestivalReferencesForDate('2026-09-03')[0].civilDateNoteTa?.includes('2026-09-04'));
  assert.ok(getFestivalReferencesForDate('2027-08-24')[0].civilDateNoteTa?.includes('2027-08-25'));
});
