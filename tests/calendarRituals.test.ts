import assert from 'node:assert/strict';
import test from 'node:test';
import { Temporal } from '@js-temporal/polyfill';
import { dailyCalendar, places } from '../src/calendar/panchangam';
import {
  buildDayLimbTimeline,
  buildDayWindows,
  buildMonthEventList,
  buildMonthGridSummaries,
  chandrashtamamForTimeline,
  evaluateDayObservances,
  formatDayGridAriaLabel,
  formatDayGridTitle,
  gowriSchedule,
  planetaryHorai,
  solarLunarTimes,
} from '../src/calendar/observances';

const cbe = places[0]; // Coimbatore 11.0168, 76.9558, Asia/Kolkata

function clockMin(ms: number | null, zone: string): string {
  assert.ok(ms !== null, 'expected non-null timestamp');
  return Temporal.Instant.fromEpochMilliseconds(Math.round(ms / 60000) * 60000)
    .toZonedDateTimeISO(zone)
    .toPlainTime()
    .toString({ smallestUnit: 'minute' });
}

function minutesOfDay(ms: number | null, zone: string): number {
  assert.ok(ms !== null, 'expected non-null timestamp');
  const t = Temporal.Instant.fromEpochMilliseconds(Math.round(ms / 60000) * 60000)
    .toZonedDateTimeISO(zone)
    .toPlainTime();
  return t.hour * 60 + t.minute;
}

function hasKey(iso: string, key: string, includeAstro = false): boolean {
  return evaluateDayObservances(iso, cbe).some(
    (b) => b.key === key && (includeAstro || b.kind !== 'astro'),
  );
}

/**
 * Reference: https://panchang.com/coimbatore/2026-12-25
 * Apparent upper-limb + refraction horizon vs geometric center (DE421/Mandi convention).
 */
test('Coimbatore 2026-12-25 apparent SR/SS/MR/MS, center fallback, limbs, and Chandrashtamam', () => {
  const app = solarLunarTimes('2026-12-25', cbe, 'apparent');
  assert.equal(app.mode, 'apparent');
  // Tolerance: ±1 min SR/SS, ±2 min MR/MS vs panchang.com (SR 06:37–06:38, SS 18:06–18:07, MR 19:39, MS 07:46–07:48)
  assert.ok(Math.abs(minutesOfDay(app.rise, cbe.zone) - (6 * 60 + 38)) <= 1, clockMin(app.rise, cbe.zone));
  assert.ok(Math.abs(minutesOfDay(app.set, cbe.zone) - (18 * 60 + 7)) <= 1, clockMin(app.set, cbe.zone));
  assert.ok(Math.abs(minutesOfDay(app.moonrise, cbe.zone) - (19 * 60 + 39)) <= 2, clockMin(app.moonrise, cbe.zone));
  assert.ok(Math.abs(minutesOfDay(app.moonset, cbe.zone) - (7 * 60 + 48)) <= 2, clockMin(app.moonset, cbe.zone));

  // Geometric center convention preserved identically for DE421/Mandi comparison
  const ctr = solarLunarTimes('2026-12-25', cbe, 'center');
  assert.equal(ctr.mode, 'center');
  assert.equal(clockMin(ctr.rise, cbe.zone), '06:41');
  assert.equal(clockMin(ctr.set, cbe.zone), '18:03');

  // Recomputed daylight eighths, Gowri, and 24 Horai strictly follow active horizon rise/set/nextRise
  const day = dailyCalendar('2026-12-25', cbe);
  const wd = day.date.dayOfWeek % 7;
  const appWindows = buildDayWindows(wd, app.rise, app.set);
  const ctrWindows = buildDayWindows(wd, ctr.rise, ctr.set);
  assert.equal(appWindows[0].name, 'ராகு காலம்');
  assert.notEqual(appWindows[0].start, ctrWindows[0].start);
  assert.ok(Math.abs((appWindows[0].end - appWindows[0].start) - (app.set - app.rise) / 8) < 1);

  const gowri = gowriSchedule(wd, app.rise, app.set, app.nextRise, appWindows.slice(0, 2));
  assert.equal(gowri.day[0].start, app.rise);
  assert.equal(gowri.day[7].end, app.set);
  assert.equal(gowri.night[7].end, app.nextRise);

  const horai = planetaryHorai(wd, app.rise, app.set, app.nextRise);
  assert.equal(horai[0].start, app.rise);
  assert.equal(horai[11].end, app.set);
  assert.equal(horai[23].end, app.nextRise);

  // Verified Panchangam transitions preserved unchanged (Dwitiya 23:26, Punarvasu 22:50, Brahma 08:28)
  assert.ok(Math.abs(minutesOfDay(day.events[0][0].at, cbe.zone) - (23 * 60 + 26)) <= 1);
  assert.ok(Math.abs(minutesOfDay(day.events[1][0].at, cbe.zone) - (22 * 60 + 50)) <= 1);
  assert.ok(Math.abs(minutesOfDay(day.events[3][0].at, cbe.zone) - (8 * 60 + 28)) <= 1);

  // Chandrashtamam transitions Scorpio -> Sagittarius at ~17:33 (Moon Gemini -> Cancer)
  const padaTL = buildDayLimbTimeline('2026-12-25', cbe, 2);
  const segs = chandrashtamamForTimeline(padaTL, app.rise, app.nextRise);
  assert.equal(segs.length, 2);
  assert.equal(segs[0].affectedRasiTamil, 'விருச்சிகம்');
  assert.equal(segs[1].affectedRasiTamil, 'தனுசு');
  assert.ok(Math.abs(minutesOfDay(segs[0].end, cbe.zone) - (17 * 60 + 33)) <= 1);
});

/**
 * References:
 * - https://www.drikpanchang.com/vrats/skanda-sashti-dates.html?geoname-id=1273865&year=2026
 * - https://www.drikpanchang.com/vrats/masik-karthigai-dates.html?geoname-id=1273865&year=2026
 * - https://www.drikpanchang.com/vrats/purnimasidates.html?geoname-id=1273865&year=2026
 */
test('Coimbatore December 2026 ritual rules fix all reported defects and separate astro notes', () => {
  assert.equal(hasKey('2026-12-04', 'ekadashi'), true);
  assert.equal(hasKey('2026-12-06', 'pradosham'), true);
  assert.equal(hasKey('2026-12-07', 'sivarathiri'), true);
  assert.equal(hasKey('2026-12-08', 'amavasai'), true);

  // Thiruvonam Vratam ONLY on Dec 13 (Madhyahna), Dec 14 is astro note only
  assert.equal(hasKey('2026-12-13', 'thiruvonam'), true);
  assert.equal(hasKey('2026-12-13', 'vinayaka_chaturthi'), true);
  assert.equal(hasKey('2026-12-14', 'thiruvonam'), false);
  assert.equal(hasKey('2026-12-14', 'thiruvonam_astro', true), true);

  // Skanda Sashti on Dec 15 ONLY; Dec 29 is Krishna Paksha (astro note only, never Skanda Sashti!)
  assert.equal(hasKey('2026-12-15', 'skanda_sashti'), true);
  assert.equal(hasKey('2026-12-29', 'skanda_sashti'), false);
  assert.equal(hasKey('2026-12-29', 'krishna_sashti_astro', true), true);

  assert.equal(hasKey('2026-12-16', 'tamil_month_start'), true);
  assert.equal(hasKey('2026-12-20', 'vaikunta_ekadashi'), true);

  // Masik Karthigai & Soma Pradosham on Dec 21; Dec 22 is astro note only
  assert.equal(hasKey('2026-12-21', 'pradosham'), true);
  assert.equal(hasKey('2026-12-21', 'karthigai'), true);
  assert.equal(hasKey('2026-12-22', 'karthigai'), false);
  assert.equal(hasKey('2026-12-22', 'karthigai_astro', true), true);

  // Pournami Vratam on Dec 23; Dec 24 has astro end note ONLY + Arudra Darisanam
  assert.equal(hasKey('2026-12-23', 'pournami_vrat'), true);
  assert.equal(hasKey('2026-12-24', 'pournami_vrat'), false);
  assert.equal(hasKey('2026-12-24', 'pournami_astro', true), true);
  assert.equal(hasKey('2026-12-24', 'arudra'), true);

  // Sankatahara Chaturthi on Dec 26 using actual local Moonrise (~20:43 IST)
  const dec26SL = solarLunarTimes('2026-12-26', cbe, 'apparent');
  assert.ok(Math.abs(minutesOfDay(dec26SL.dayMoonrise, cbe.zone) - (20 * 60 + 43)) <= 2);
  assert.equal(hasKey('2026-12-26', 'sankatahara_chaturthi'), true);

  // Grid primaryBadge never picks astro-only notes on Dec 14, Dec 22, or Dec 29
  const grid = buildMonthGridSummaries(
    Temporal.PlainDate.from('2026-12-01'),
    Temporal.PlainDate.from('2027-01-01'),
    cbe,
    '2000-01-01',
    '2049-12-31',
  );
  assert.equal(grid['2026-12-14'].primaryBadge, null);
  assert.equal(grid['2026-12-22'].primaryBadge, null);
  assert.equal(grid['2026-12-29'].primaryBadge, null);
  assert.equal(grid['2026-12-21'].primaryBadge?.key, 'pradosham');
  assert.equal(grid['2026-12-23'].primaryBadge?.key, 'pournami_vrat');
  assert.equal(grid['2026-12-24'].primaryBadge?.key, 'arudra');
});

test('Coimbatore January 2027 ritual fixtures match Drik and purva-viddha rules', () => {
  assert.equal(hasKey('2027-01-01', 'gregorian_new_year'), true);
  assert.equal(hasKey('2027-01-01', 'navami_astro', true), true);
  assert.equal(hasKey('2027-01-03', 'ekadashi'), true);
  assert.equal(hasKey('2027-01-04', 'pradosham'), true); // Soma Pradosham purva-viddha
  assert.equal(hasKey('2027-01-05', 'pradosham'), false);
  assert.equal(hasKey('2027-01-05', 'sivarathiri'), true);
  assert.equal(hasKey('2027-01-07', 'amavasai'), true);
  assert.equal(hasKey('2027-01-09', 'thiruvonam'), false);
  assert.equal(hasKey('2027-01-10', 'thiruvonam'), true);
  assert.equal(hasKey('2027-01-11', 'vinayaka_chaturthi'), true);
  assert.equal(hasKey('2027-01-13', 'skanda_sashti'), true);
  assert.equal(hasKey('2027-01-15', 'tamil_month_start'), true);
  assert.equal(hasKey('2027-01-18', 'ekadashi'), true);
  assert.equal(hasKey('2027-01-18', 'karthigai'), true);
  assert.equal(hasKey('2027-01-20', 'pradosham'), true);
  assert.equal(hasKey('2027-01-22', 'pournami_vrat'), true);
  assert.equal(hasKey('2027-01-22', 'thai_poosam'), true);
  assert.equal(hasKey('2027-01-25', 'sankatahara_chaturthi'), true);
});

test('Full-year 2026 edge cases: May 20 Vinayaka, May 30 Pournami, Jul 10 kshaya Ekadashi, Jul 29 Guru Purnima, Aug 6 Karthigai', () => {
  // Specific verified edge cases from Drik 2026
  assert.equal(hasKey('2026-05-19', 'vinayaka_chaturthi'), false);
  assert.equal(hasKey('2026-05-20', 'vinayaka_chaturthi'), true); // 3-min Madhyahna overlap!
  assert.equal(hasKey('2026-05-30', 'pournami_vrat'), true);
  assert.equal(hasKey('2026-05-31', 'pournami_vrat'), false);
  assert.equal(hasKey('2026-07-10', 'ekadashi'), true); // kshaya Yogini Ekadashi
  assert.equal(hasKey('2026-07-28', 'pournami_vrat'), false);
  assert.equal(hasKey('2026-07-29', 'pournami_vrat'), true); // Guru Purnima (vriddhi second day)
  assert.equal(hasKey('2026-08-06', 'karthigai'), true); // Krittika in Pradosha window
  assert.equal(hasKey('2026-08-07', 'karthigai'), false);
  assert.equal(hasKey('2026-11-15', 'skanda_sashti'), true); // Soorasamharam
  assert.equal(hasKey('2026-11-24', 'karthigai'), true); // Karthigai Deepam
  assert.equal(hasKey('2026-01-19', 'thiruvonam'), false);
  assert.equal(hasKey('2026-01-20', 'thiruvonam'), true);

  // Full 2026 ritual counts have zero skipped months and zero consecutive-day doubles
  const counts: Record<string, string[]> = {};
  let d = Temporal.PlainDate.from('2026-01-01');
  while (d.year === 2026) {
    const iso = d.toString();
    for (const b of evaluateDayObservances(iso, cbe)) {
      if (b.kind === 'astro') continue;
      (counts[b.key] ??= []).push(iso);
    }
    d = d.add({ days: 1 });
  }
  assert.equal(counts.skanda_sashti.length, 12);
  assert.equal(counts.amavasai.length, 12);
  assert.equal(counts.pournami_vrat.length, 13);
  assert.equal(counts.sankatahara_chaturthi.length, 13);
  assert.equal(counts.sivarathiri.length, 12);
  assert.equal(counts.karthigai.length, 13);
  assert.equal(counts.thiruvonam.length, 13);
  assert.equal(counts.ekadashi.length + counts.vaikunta_ekadashi.length, 24);
  assert.equal(counts.vinayaka_chaturthi.length, 12);

  // Verify no ritual key repeats on consecutive calendar days in 2026
  for (const [key, dates] of Object.entries(counts)) {
    for (let i = 1; i < dates.length; i++) {
      const gap = Temporal.PlainDate.from(dates[i - 1]).until(
        Temporal.PlainDate.from(dates[i]),
      ).days;
      assert.ok(gap > 1, `Expected no consecutive double for ${key}: ${dates[i - 1]} & ${dates[i]}`);
    }
  }
});

test('All 6 locations handle year boundary, apparent/center modes, and DST transitions cleanly', () => {
  const testDates = ['2026-12-31', '2027-01-01', '2024-03-31', '2024-11-03'];
  for (const place of places) {
    for (const iso of testDates) {
      const sl = solarLunarTimes(iso, place, 'apparent');
      assert.ok(Number.isFinite(sl.rise) && Number.isFinite(sl.set) && sl.set > sl.rise);
      assert.ok(sl.nextRise > sl.set);
      const badges = evaluateDayObservances(iso, place);
      assert.ok(Array.isArray(badges));
      const wd = Temporal.PlainDate.from(iso).dayOfWeek % 7;
      const win = buildDayWindows(wd, sl.rise, sl.set);
      assert.equal(win.length, 3);
      assert.ok(win.every((w) => Number.isFinite(w.start) && w.end > w.start));
    }
  }
});

test('Same-date multi-event regression: Dec 13, Dec 21 2026 and Jan 18, Jan 22 2027 keep every distinct ritual event without astro notes', () => {
  const decGrid = buildMonthGridSummaries(
    Temporal.PlainDate.from('2026-12-01'),
    Temporal.PlainDate.from('2027-01-01'),
    cbe,
    '2000-01-01',
    '2049-12-31',
  );

  // Dec 13: Vinayaka Chaturthi + Thiruvonam Vratam
  const dec13 = decGrid['2026-12-13'].ritualBadges;
  assert.deepEqual(
    dec13.map((b) => b.key),
    ['vinayaka_chaturthi', 'thiruvonam'],
  );
  const dec13Aria = formatDayGridAriaLabel('2026-12-13', dec13);
  const dec13Title = formatDayGridTitle(dec13);
  assert.ok(dec13Aria.includes('விநாயகர் சதுர்த்தி') && dec13Aria.includes('திருவோணம் விரதம்'));
  assert.ok(dec13Title?.includes('விநாயகர் சதுர்த்தி') && dec13Title?.includes('திருவோணம் விரதம்'));

  // Dec 21: Soma Pradosham + Masik Karthigai Vratam
  const dec21 = decGrid['2026-12-21'].ritualBadges;
  assert.deepEqual(
    dec21.map((b) => b.key),
    ['pradosham', 'karthigai'],
  );
  const dec21Aria = formatDayGridAriaLabel('2026-12-21', dec21);
  const dec21Title = formatDayGridTitle(dec21);
  assert.ok(dec21Aria.includes('சோம பிரதோஷம்') && dec21Aria.includes('மாதக் கார்த்திகை விரதம்'));
  assert.ok(dec21Title?.includes('சோம பிரதோஷம்') && dec21Title?.includes('மாதக் கார்த்திகை விரதம்'));

  // Astro-only notes stay excluded from grid labels and monthly event list
  assert.equal(formatDayGridAriaLabel('2026-12-29', decGrid['2026-12-29'].ritualBadges), '2026-12-29');
  assert.equal(formatDayGridTitle(decGrid['2026-12-29'].ritualBadges), undefined);
  assert.deepEqual(
    decGrid['2026-12-24'].ritualBadges.map((b) => b.key),
    ['arudra'],
  );

  // December 2026 monthly list: 14 distinct ritual entries (12 days, 2 events each on Dec 13 & Dec 21)
  const decEvents = buildMonthEventList(decGrid);
  assert.equal(decEvents.length, 14);
  assert.ok(decEvents.every((e) => e.badge.kind !== 'astro'));
  const decUniquePairs = new Set(decEvents.map((e) => `${e.iso}|${e.badge.key}`));
  assert.equal(decUniquePairs.size, decEvents.length);
  assert.ok(decUniquePairs.has('2026-12-13|vinayaka_chaturthi'));
  assert.ok(decUniquePairs.has('2026-12-13|thiruvonam'));
  assert.ok(decUniquePairs.has('2026-12-21|pradosham'));
  assert.ok(decUniquePairs.has('2026-12-21|karthigai'));

  // January 2027 monthly list: 15 distinct ritual entries (13 days, 2 events each on Jan 18 & Jan 22)
  const janGrid = buildMonthGridSummaries(
    Temporal.PlainDate.from('2027-01-01'),
    Temporal.PlainDate.from('2027-02-01'),
    cbe,
    '2000-01-01',
    '2049-12-31',
  );
  const janEvents = buildMonthEventList(janGrid);
  assert.equal(janEvents.length, 15);
  assert.ok(janEvents.every((e) => e.badge.kind !== 'astro'));
  assert.deepEqual(
    janGrid['2027-01-18'].ritualBadges.map((b) => b.key),
    ['ekadashi', 'karthigai'],
  );
  assert.deepEqual(
    janGrid['2027-01-22'].ritualBadges.map((b) => b.key),
    ['thai_poosam', 'pournami_vrat'],
  );
});
