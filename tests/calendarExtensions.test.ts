import assert from 'node:assert/strict';
import test from 'node:test';
import { Temporal } from '@js-temporal/polyfill';
import { dailyCalendar, places } from '../src/calendar/panchangam';
import {
  affectedRasiForMoonSign,
  ayanamForMonth,
  buildMonthGridSummaries,
  chandrashtamamWindows,
  evaluateDayObservances,
  GOWRI_DAY_SEQUENCES,
  GOWRI_NIGHT_SEQUENCES,
  gowriSchedule,
  nokkuForStar,
  planetaryHorai,
  soolamForWeekday,
} from '../src/calendar/observances';

test('Gowri Panchangam Day & Night on Friday Jan 1 2027 Coimbatore matches Drik sequence', () => {
  const coimbatore = places[0];
  const day = dailyCalendar('2027-01-01', coimbatore);
  assert.equal(day.date.dayOfWeek, 5); // Friday
  const wd = day.date.dayOfWeek % 7;

  const schedule = gowriSchedule(wd, day.rise, day.set, day.next, day.windows.slice(0, 2));
  assert.deepEqual(
    schedule.day.map((s) => s.key),
    ['sugam', 'soram', 'uthi', 'visham', 'amirdham', 'rogam', 'labam', 'dhanam'],
  );
  assert.deepEqual(
    schedule.night.map((s) => s.key),
    ['rogam', 'labam', 'dhanam', 'sugam', 'soram', 'uthi', 'visham', 'amirdham'],
  );

  // Contiguous spans covering exact local sunrise -> sunset -> next sunrise
  assert.equal(schedule.day[0].start, day.rise);
  assert.equal(schedule.day[7].end, day.set);
  assert.equal(schedule.night[0].start, day.set);
  assert.equal(schedule.night[7].end, day.next);

  // Friday Rahu Kalam is 4th part (index 3, Visham) and Yamagandam is 7th part (index 6, Labam).
  assert.equal(schedule.day[3].overlapsRahuOrYama, true);
  assert.equal(schedule.day[3].conflictName, 'ராகு காலம்');
  assert.equal(schedule.day[6].overlapsRahuOrYama, true);
  assert.equal(schedule.day[6].conflictName, 'எமகண்டம்');

  // Gowri Nalla Neram excludes both auspicious overlaps (like Labam during Yamagandam) and inauspicious slots
  assert.ok(schedule.nallaNeram.every((s) => s.auspicious && !s.overlapsRahuOrYama));
  assert.deepEqual(
    schedule.nallaNeram.map((s) => s.key),
    ['sugam', 'uthi', 'amirdham', 'dhanam'],
  );
});

test('All weekday Gowri tables contain all 8 distinct keys exactly once', () => {
  const expected = ['amirdham', 'dhanam', 'labam', 'rogam', 'soram', 'sugam', 'uthi', 'visham'];
  for (let wd = 0; wd < 7; wd++) {
    assert.deepEqual([...GOWRI_DAY_SEQUENCES[wd]].sort(), expected);
    assert.deepEqual([...GOWRI_NIGHT_SEQUENCES[wd]].sort(), expected);
  }
});

test('Planetary Horai covers 24 contiguous solar hours starting with weekday lord', () => {
  const coimbatore = places[0];
  const day = dailyCalendar('2027-01-01', coimbatore); // Friday
  const hours = planetaryHorai(day.date.dayOfWeek % 7, day.rise, day.set, day.next);
  assert.equal(hours.length, 24);
  assert.equal(hours[0].lord, 'சுக்கிரன்');
  assert.equal(hours[0].period, 'day');
  assert.equal(hours[11].end, day.set);
  assert.equal(hours[12].start, day.set);
  assert.equal(hours[12].period, 'night');
  assert.equal(hours[23].end, day.next);
  for (let i = 1; i < hours.length; i++) {
    assert.equal(hours[i].start, hours[i - 1].end);
  }

  // Sunday starts with Sun
  const sunDay = dailyCalendar('2027-01-03', coimbatore);
  assert.equal(planetaryHorai(sunDay.date.dayOfWeek % 7, sunDay.rise, sunDay.set, sunDay.next)[0].lord, 'சூரியன்');
});

test('Chandrashtamam derives exact affected Rasi and intraday sign change from pada crossings', () => {
  // When Moon is in Virgo (index 5), 8th sign from Aquarius (10) is Virgo => (5 - 7 + 12) % 12 = 10
  assert.equal(affectedRasiForMoonSign(5), 10);
  // Wrap: Moon in Aries (0) => affected Rasi Virgo (5)
  assert.equal(affectedRasiForMoonSign(0), 5);

  const coimbatore = places[0];
  const day = dailyCalendar('2027-01-01', coimbatore);
  // Verify on Jan 1 2027: initial pada 54 = floor(54/9) = 6 (Thulam/Libra), affected = Meenam (11)
  const segs = chandrashtamamWindows(day.rise, day.next, day.initial[2], day.events[2]);
  assert.equal(segs[0].moonSignIndex, 6);
  assert.equal(segs[0].affectedRasiIndex, 11);
  assert.equal(segs[0].affectedRasiTamil, 'மீனம்');
  assert.equal(segs[0].start, day.rise);
  assert.equal(segs[segs.length - 1].end, day.next);

  // Synthetic sign transition across pada 8 -> 9 (Aries -> Taurus)
  const split = chandrashtamamWindows(1000, 5000, 8, [{ at: 3000, index: 9 }]);
  assert.equal(split.length, 2);
  assert.equal(split[0].affectedRasiTamil, 'கன்னி');
  assert.equal(split[0].end, 3000);
  assert.equal(split[1].affectedRasiTamil, 'துலாம்');
  assert.equal(split[1].start, 3000);
});

test('Ayanam transitions cleanly at Thai and Aadi boundaries', () => {
  assert.equal(ayanamForMonth(8).key, 'dakshinayana'); // Margazhi
  assert.equal(ayanamForMonth(9).key, 'uttarayana'); // Thai
  assert.equal(ayanamForMonth(2).key, 'uttarayana'); // Aani
  assert.equal(ayanamForMonth(3).key, 'dakshinayana'); // Aadi
});

test('Soolam covers all 7 weekdays accurately', () => {
  assert.equal(soolamForWeekday(0).direction, 'மேற்கு');
  assert.equal(soolamForWeekday(1).direction, 'கிழக்கு');
  assert.equal(soolamForWeekday(2).direction, 'வடக்கு');
  assert.equal(soolamForWeekday(3).direction, 'வடக்கு');
  assert.equal(soolamForWeekday(4).direction, 'தெற்கு');
  assert.equal(soolamForWeekday(5).direction, 'மேற்கு');
  assert.equal(soolamForWeekday(6).direction, 'கிழக்கு');
});

test('Nokku Naal partitions all 27 nakshatras evenly (9 Mel, 9 Keel, 9 Sama)', () => {
  const counts = { mel: 0, keel: 0, sama: 0 };
  for (let i = 0; i < 27; i++) {
    counts[nokkuForStar(i).key]++;
  }
  assert.deepEqual(counts, { mel: 9, keel: 9, sama: 9 });
});

test('Daily observances detect Tamil New Year, New Year, Navami astro note, and Jan 2027 ritual badges accurately', () => {
  const coimbatore = places[0];

  // Jan 1 2027: Gregorian New Year + Margazhi + Navami astro note (not a Vratam badge)
  const jan1Badges = evaluateDayObservances('2027-01-01', coimbatore);
  assert.ok(jan1Badges.some((b) => b.key === 'gregorian_new_year' && b.kind === 'civil'));
  assert.ok(jan1Badges.some((b) => b.key === 'navami_astro' && b.kind === 'astro'));

  // Tamil New Year 2024-04-14: Chithirai 1
  const nyBadges = evaluateDayObservances('2024-04-14', coimbatore);
  assert.ok(nyBadges.some((b) => b.key === 'tamil_new_year' && b.kind === 'festival'));

  // Month grid summary produces expected ritual landmarks across January 2027
  const start = Temporal.PlainDate.from('2027-01-01');
  const end = Temporal.PlainDate.from('2027-02-01');
  const monthMap = buildMonthGridSummaries(start, end, coimbatore, '2000-01-01', '2049-12-31');
  assert.equal(Object.keys(monthMap).length, 31);
  const allRitualKeys = new Set(
    Object.values(monthMap).flatMap((s) =>
      s.badges.filter((b) => b.kind !== 'astro').map((b) => b.key),
    ),
  );
  assert.ok(allRitualKeys.has('amavasai'));
  assert.ok(allRitualKeys.has('pournami_vrat'));
  assert.ok(allRitualKeys.has('pradosham'));
  assert.ok(allRitualKeys.has('ekadashi'));
  assert.ok(allRitualKeys.has('sankatahara_chaturthi'));
  assert.ok(allRitualKeys.has('skanda_sashti'));
  assert.ok(allRitualKeys.has('thai_poosam'));
  assert.ok(allRitualKeys.has('tamil_month_start'));

  // Astro-only notes never appear as compact grid Vratam symbols
  assert.ok(
    Object.values(monthMap).every(
      (s) => s.primaryBadge === null || s.primaryBadge.kind !== 'astro',
    ),
  );

  // Single-day ritual attribution prevents double-stamping ordinary tithis on consecutive days
  const countRitualKey = (k: string) =>
    Object.values(monthMap).filter((s) =>
      s.badges.some((b) => b.kind !== 'astro' && b.key === k),
    ).length;
  assert.equal(countRitualKey('amavasai'), 1);
  assert.equal(countRitualKey('pournami_vrat'), 1);
  assert.equal(countRitualKey('sankatahara_chaturthi'), 1);
  assert.equal(countRitualKey('ekadashi'), 2);
  assert.equal(countRitualKey('skanda_sashti'), 1);
  assert.equal(countRitualKey('tamil_month_start'), 1);
});

test('London DST transition date computes Gowri and Horai without errors or NaN', () => {
  const london = places.find((p) => p.name === 'லண்டன்')!;
  const dstDay = dailyCalendar('2024-03-31', london);
  const wd = dstDay.date.dayOfWeek % 7;
  const gowri = gowriSchedule(wd, dstDay.rise, dstDay.set, dstDay.next, dstDay.windows.slice(0, 2));
  assert.equal(gowri.day.length, 8);
  assert.equal(gowri.night.length, 8);
  assert.ok(gowri.day.every((s) => Number.isFinite(s.start) && s.end > s.start));
  assert.ok(gowri.night.every((s) => Number.isFinite(s.start) && s.end > s.start));
});
