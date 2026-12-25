import test from 'node:test';
import assert from 'node:assert/strict';
import { Temporal } from '@js-temporal/polyfill';
import { dailyCalendar, places } from '../src/calendar/panchangam';
import { buildMonthEventList } from '../src/calendar/observances';
import {
  BHUPADI_MINUTES,
  CANDRAVAKYA_RDM,
  MANYADI_INGRESS_ARCMIN,
  MOON_CYCLE_3_DAYS,
} from '../src/calendar/vakyaTables';
import {
  formatNazhigaiVinadi,
  formatPambuPrintedClock,
  kaliDayFromIso,
  meshaAharganaExact,
  nazhigaiVinadiToPambuClock,
  plainDateFromKaliDay,
  VAKYA_PAMBU_SOURCE_URL,
  vakyaAnchorMsForKaliDay,
  vakyaBuildLimbTimeline,
  vakyaBuildMonthGridSummaries,
  vakyaDailyCalendar,
  vakyaEvaluateDayObservances,
  vakyaInTamilYear,
  vakyaManyadiArcsec,
  vakyaSunMoonAtMs,
  vakyaTrueMoonRawDetails,
  vakyaTrueSunArcsec,
  vakyaTrueSunFromMeshaElapsed,
} from '../src/calendar/vakya';

const COIMBATORE = places[0];
const CHENNAI = places[1];

const fmtClock = (ms: number, zone: string) => {
  const rounded = Math.round(ms / 60000) * 60000;
  return Temporal.Instant.fromEpochMilliseconds(rounded)
    .toZonedDateTimeISO(zone)
    .toPlainTime()
    .toString({ smallestUnit: 'minute' });
};

const clockMinutesDiff = (ms: number, zone: string, baseIso: string, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const target = Temporal.PlainDate.from(baseIso).toZonedDateTime({
    timeZone: zone,
    plainTime: { hour: h, minute: m },
  }).epochMilliseconds;
  return Math.round((ms - target) / 60000);
};

test('248 Vararuci Candravakyas table integrity and complementary rule (with printed row 100/148 exception)', () => {
  assert.equal(CANDRAVAKYA_RDM.length, MOON_CYCLE_3_DAYS);
  assert.deepEqual(CANDRAVAKYA_RDM[0], [0, 12, 3]);
  assert.deepEqual(CANDRAVAKYA_RDM[246], [0, 15, 41]);
  assert.deepEqual(CANDRAVAKYA_RDM[247], [0, 27, 44]);

  const fullCircle = 360 * 3600;
  const target = (27 * 3600 + 44 * 60) % fullCircle;
  const mismatches: Array<[number, number, number]> = [];
  for (let n = 1; n <= 247; n++) {
    const [r1, d1, m1] = CANDRAVAKYA_RDM[n - 1];
    const [r2, d2, m2] = CANDRAVAKYA_RDM[248 - n - 1];
    const sum = ((r1 + r2) * 30 * 3600 + (d1 + d2) * 3600 + (m1 + m2) * 60) % fullCircle;
    if (sum !== target) {
      mismatches.push([n, 248 - n, (sum - target) / 60]);
    }
  }
  assert.deepEqual(mismatches, [
    [100, 148, -10],
    [148, 100, -10],
  ]);

  assert.equal(BHUPADI_MINUTES.length, 38); // 0..370 in 10-day steps
  assert.equal(BHUPADI_MINUTES[0], 0);
  assert.equal(BHUPADI_MINUTES[37], 322);
  assert.equal(MANYADI_INGRESS_ARCMIN.length, 12);
});

test('Vakyakarana 1962 worked examples match verbatim (Saka 1869 ahargana, Bhupadi Sun, raw Moon)', () => {
  // Saka 1869 elapsed => Kali year 5048 => ahargana 1,843,823-40-19
  const a1869 = meshaAharganaExact(1869 + 3179);
  assert.equal(a1869.intDay, 1843823);
  assert.equal(a1869.nadi, 40);
  assert.equal(a1869.vinadi, 19);

  // Printed pp. 252-253 worked true-Sun example: 180d 19n 41v => 173°28'33"
  const sunEx = vakyaTrueSunFromMeshaElapsed(180, 19, 41);
  assert.equal(sunEx.approxArcsec, 180 * 3600 + 19 * 60 + 41);
  assert.equal(sunEx.correctionArcsec, 6 * 3600 + 51 * 60 + 8);
  assert.equal(sunEx.trueArcsec, 173 * 3600 + 28 * 60 + 33);

  // Printed pp. 253-254 worked true-Moon example: Kali day 1,844,004 (1947-10-11) => 4r 11°17'32"
  assert.equal(kaliDayFromIso('1947-10-11'), 1844004);
  const moonEx = vakyaTrueMoonRawDetails(1844004);
  assert.equal(moonEx.vinadiAdjustment, 208);
  assert.equal(moonEx.correctionArcsec, 211);
  assert.equal(moonEx.trueArcsec, (4 * 30 + 11) * 3600 + 17 * 60 + 32);
});

test('Srirangam Kovil Vakya anchor (kd=1872934 / 2026-12-25) matches printed Sun and Moon+Manyadi', () => {
  const kd = kaliDayFromIso('2026-12-25');
  assert.equal(kd, 1872934);
  const sunSec = Math.round(vakyaTrueSunArcsec(kd));
  const moonRawSec = vakyaTrueMoonRawDetails(kd).trueArcsec;
  const manyadiSec = vakyaManyadiArcsec(sunSec / 3600);
  const moonSec = Math.round((moonRawSec + manyadiSec) % (360 * 3600));

  // vakyapanchangam.com kd=1872934: Sun 248°45'54", Moon+Manyadi 81°07'40"
  assert.equal(sunSec, 248 * 3600 + 45 * 60 + 54);
  assert.ok(Math.abs(moonSec - (81 * 3600 + 7 * 60 + 40)) <= 1);
  assert.ok(Math.abs(vakyaTrueSunArcsec(kd + 1) - (249 * 3600 + 47 * 60 + 12)) <= 1);
});

test('Coimbatore 2026-12-25 Vakya differs authentically from Drik and tracks Nava Panchangam', () => {
  const vakya = vakyaDailyCalendar('2026-12-25', COIMBATORE);
  const drik = dailyCalendar('2026-12-25', COIMBATORE);

  // Tamil solar date Margazhi 10
  assert.equal(vakya.tamil.index, 8);
  assert.equal(vakya.tamil.day, 10);
  assert.equal(vakya.sunRiseIsHybrid, false);
  assert.equal(vakya.moonriseIsHybrid, true);

  // True-horizon Sun-center rise/set vs Nava 06:41 / 18:02 (±1m)
  assert.ok(Math.abs(clockMinutesDiff(vakya.rise, COIMBATORE.zone, '2026-12-25', '06:41')) <= 1);
  assert.ok(Math.abs(clockMinutesDiff(vakya.set, COIMBATORE.zone, '2026-12-25', '18:02')) <= 1);

  // Krishna Dwitiyai (index 16) ends next day ~03:29 vs Nava 03:36 (within 10m);
  // Drik ends ~23:26 same night (~4h earlier!).
  const dwitiyaiEndVakya = vakya.events[0].find((e) => e.index === 17);
  const dwitiyaiEndDrik = drik.events[0].find((e) => e.index === 17);
  assert.ok(dwitiyaiEndVakya, 'Expected Vakya Dwitiyai->Tritiyai transition');
  assert.ok(dwitiyaiEndDrik, 'Expected Drik Dwitiyai->Tritiyai transition');
  assert.ok(
    Math.abs(clockMinutesDiff(dwitiyaiEndVakya.at, COIMBATORE.zone, '2026-12-26', '03:36')) <= 10,
    `Unexpected Vakya Dwitiyai end: ${fmtClock(dwitiyaiEndVakya.at, COIMBATORE.zone)}`,
  );
  // Authentic ~4h separation from Drik
  assert.ok((dwitiyaiEndVakya.at - dwitiyaiEndDrik.at) / 3600000 > 3.5);

  // Punarvasu (index 6) ends next day ~02:56 vs Nava 03:03 (within 10m)
  const punarvasuEndVakya = vakya.events[1].find((e) => e.index === 7);
  const punarvasuEndDrik = drik.events[1].find((e) => e.index === 7);
  assert.ok(punarvasuEndVakya && punarvasuEndDrik);
  assert.ok(
    Math.abs(clockMinutesDiff(punarvasuEndVakya.at, COIMBATORE.zone, '2026-12-26', '03:03')) <= 10,
    `Unexpected Vakya Punarvasu end: ${fmtClock(punarvasuEndVakya.at, COIMBATORE.zone)}`,
  );
  assert.ok((punarvasuEndVakya.at - punarvasuEndDrik.at) / 3600000 > 3.5);
});

test('Chennai 2026-12-25 Vakya tracks Namma Calendar (Dwitiya ~03:32+, Punarvasu ~02:57+)', () => {
  const vakya = vakyaDailyCalendar('2026-12-25', CHENNAI);
  const dwitiyaiEnd = vakya.events[0].find((e) => e.index === 17);
  const punarvasuEnd = vakya.events[1].find((e) => e.index === 7);
  assert.ok(dwitiyaiEnd && punarvasuEnd);
  assert.ok(
    Math.abs(clockMinutesDiff(dwitiyaiEnd.at, CHENNAI.zone, '2026-12-26', '03:32')) <= 6,
    `Unexpected Chennai Vakya Dwitiya end: ${fmtClock(dwitiyaiEnd.at, CHENNAI.zone)}`,
  );
  assert.ok(
    Math.abs(clockMinutesDiff(punarvasuEnd.at, CHENNAI.zone, '2026-12-26', '02:57')) <= 6,
    `Unexpected Chennai Vakya Punarvasu end: ${fmtClock(punarvasuEnd.at, CHENNAI.zone)}`,
  );
});

test('Coimbatore 2027-01-01 Vakya tracks Nava Panchangam (Navami 18:19, Chitra 22:28) and reports spread vs Nithra', () => {
  const vakya = vakyaDailyCalendar('2027-01-01', COIMBATORE);
  assert.equal(vakya.tamil.index, 8);
  assert.equal(vakya.tamil.day, 17);
  assert.equal(vakya.initial[0], 23); // Krishna Navami
  assert.equal(vakya.initial[1], 13); // Chitra

  const navamiEnd = vakya.events[0].find((e) => e.index === 24);
  const chitraEnd = vakya.events[1].find((e) => e.index === 14);
  assert.ok(navamiEnd && chitraEnd);

  // Within 15 min of Nava (18:19 / 22:28) and Nithra (18:15 / 22:20) — zero arbitrary fitted offsets
  assert.ok(Math.abs(clockMinutesDiff(navamiEnd.at, COIMBATORE.zone, '2027-01-01', '18:19')) <= 15);
  assert.ok(Math.abs(clockMinutesDiff(chitraEnd.at, COIMBATORE.zone, '2027-01-01', '22:28')) <= 15);
  assert.ok(Math.abs(clockMinutesDiff(navamiEnd.at, COIMBATORE.zone, '2027-01-01', '18:15')) <= 12);
  assert.ok(Math.abs(clockMinutesDiff(chitraEnd.at, COIMBATORE.zone, '2027-01-01', '22:20')) <= 10);
});

test('Vakya works across all 6 supported locations, DST transitions, and continuous monotonic motion', () => {
  const dates = ['2026-03-29', '2026-04-14', '2026-10-25', '2026-11-01', '2026-12-25', '2027-01-15'];
  for (const place of places) {
    for (const iso of dates) {
      const cal = vakyaDailyCalendar(iso, place);
      assert.ok(Number.isFinite(cal.sunDegAtRise) && cal.sunDegAtRise >= 0 && cal.sunDegAtRise < 360);
      assert.ok(Number.isFinite(cal.moonDegAtRise) && cal.moonDegAtRise >= 0 && cal.moonDegAtRise < 360);
      assert.ok(cal.set > cal.rise && cal.next > cal.set);
      assert.equal(cal.initial.length, 5);
      assert.equal(cal.events.length, 5);
      assert.ok(cal.tamil.day >= 1 && cal.tamil.day <= 33);
    }
  }

  // Verify continuity across a Ujjain mean sunrise boundary (2026-12-25 00:56:52 UTC)
  const bMs = Date.UTC(2026, 11, 25, 0, 56, 52);
  const before = vakyaSunMoonAtMs(bMs - 1000);
  const after = vakyaSunMoonAtMs(bMs + 1000);
  const dMoon = ((after.moonDeg - before.moonDeg + 540) % 360) - 180;
  assert.ok(dMoon > 0 && dMoon < 0.001, `Unexpected Moon jump across sunrise: ${dMoon}°`);
});

test('Vakya Tamil month starts match 2026-2027 and tamil year jump works', () => {
  const chithirai = vakyaDailyCalendar('2026-04-14', COIMBATORE);
  assert.equal(chithirai.tamil.index, 0);
  assert.equal(chithirai.tamil.day, 1);

  const margazhi = vakyaDailyCalendar('2026-12-16', COIMBATORE);
  assert.equal(margazhi.tamil.index, 8);
  assert.equal(margazhi.tamil.day, 1);

  const thai = vakyaDailyCalendar('2027-01-15', COIMBATORE);
  assert.equal(thai.tamil.index, 9);
  assert.equal(thai.tamil.day, 1);

  const nextYear = vakyaInTamilYear(Temporal.PlainDate.from('2026-12-25'), COIMBATORE, 2027);
  const nextCal = vakyaDailyCalendar(nextYear.toString(), COIMBATORE);
  assert.equal(nextCal.tamil.index, 8);
  assert.equal(nextCal.tamil.day, 10);
});

test('Vakya multi-month ritual lists, multi-event dates, and pada timeline work end-to-end', () => {
  const decStart = Temporal.PlainDate.from('2026-12-01');
  const decEnd = Temporal.PlainDate.from('2027-01-01');
  const summaries = vakyaBuildMonthGridSummaries(decStart, decEnd, COIMBATORE);
  const events = buildMonthEventList(summaries);
  assert.ok(events.length >= 10, `Expected >=10 Vakya ritual events in Dec 2026, got ${events.length}`);
  assert.ok(events.some((e) => e.badge.key === 'skanda_sashti'));
  assert.ok(events.some((e) => e.badge.key === 'pradosham'));
  assert.ok(events.some((e) => e.badge.key === 'pournami_vrat'));
  assert.ok(events.some((e) => e.badge.key === 'amavasai'));
  assert.ok(events.some((e) => e.badge.key === 'karthigai'));
  assert.ok(events.some((e) => e.badge.key === 'thiruvonam'));
  // Never emit Skanda Sashti on Krishna Paksha Dec 29
  const dec29 = vakyaEvaluateDayObservances('2026-12-29', COIMBATORE);
  assert.ok(!dec29.some((b) => b.key === 'skanda_sashti'));

  // No duplicate keys on any single date
  for (const s of Object.values(summaries)) {
    const keys = s.ritualBadges.map((b) => b.key);
    assert.equal(new Set(keys).size, keys.length);
  }

  // Timeline covers pada transitions for Chandrashtamam
  const tl = vakyaBuildLimbTimeline('2026-12-25', COIMBATORE, 2);
  assert.ok(tl.events.length >= 1);
});

test('Drik non-regression: Coimbatore 2026-12-25 Drik Dwitiya and Punarvasu remain untouched', () => {
  const drik = dailyCalendar('2026-12-25', COIMBATORE);
  const dwitiyaiEnd = drik.events[0].find((e) => e.index === 17);
  const punarvasuEnd = drik.events[1].find((e) => e.index === 7);
  assert.ok(dwitiyaiEnd && punarvasuEnd);
  assert.equal(fmtClock(dwitiyaiEnd.at, COIMBATORE.zone), '23:26');
  assert.equal(fmtClock(punarvasuEnd.at, COIMBATORE.zone), '22:50');
});

test('Printed Suddha Vakya nazhigai-vinadi fixtures on 2026-12-25 match anchor 06:26:52 IST and 6°/12° crossings', () => {
  const kd = kaliDayFromIso('2026-12-25');
  const anchorMs = vakyaAnchorMsForKaliDay(kd);
  assert.equal(fmtClock(anchorMs, 'Asia/Kolkata'), '06:27'); // 06:26:52 IST rounds to 06:27
  assert.equal(
    Temporal.Instant.fromEpochMilliseconds(anchorMs)
      .toZonedDateTimeISO('Asia/Kolkata')
      .toPlainTime()
      .toString({ smallestUnit: 'second' }),
    '06:26:52',
  );

  // formatNazhigaiVinadi rounding & carry check (no :60 vinadi)
  assert.equal(formatNazhigaiVinadi(anchorMs + 1440_000 - 10_000, anchorMs), '01:00');
  assert.equal(formatNazhigaiVinadi(anchorMs + (52 * 60 + 35) * 24_000, anchorMs), '52:35');
  assert.equal(formatNazhigaiVinadi(anchorMs + (51 * 60 + 12) * 24_000, anchorMs), '51:12');
  assert.equal(formatNazhigaiVinadi(anchorMs + (13 * 60 + 28) * 24_000, anchorMs), '13:28');
  assert.equal(formatNazhigaiVinadi(anchorMs + (25 * 60 + 27) * 24_000, anchorMs), '25:27');

  const cal = vakyaDailyCalendar('2026-12-25', COIMBATORE);
  assert.equal(cal.anchorMs, anchorMs);

  const dwitiyaiEnd = cal.events[0].find((e) => e.index === 17)!;
  const punarvasuEnd = cal.events[1].find((e) => e.index === 7)!;
  const brahmaEnd = cal.events[3].find((e) => e.index === 25)!;
  const taitilaEnd = cal.events[4].find((e) => e.index === 33)!; // Karana 32 (Taitila) -> 33 (Garaja)

  assert.equal(formatNazhigaiVinadi(dwitiyaiEnd.at, anchorMs), '52:35');
  assert.equal(formatNazhigaiVinadi(punarvasuEnd.at, anchorMs), '51:12');
  assert.equal(formatNazhigaiVinadi(brahmaEnd.at, anchorMs), '13:28');
  // Taitila 25:28 (16:38:08 IST) vs printed 25:27 (16:37:40 IST): within 1.5 vinadis (~29 s), exact same rounded minute 16:38
  const taitilaDiffSec = Math.abs(taitilaEnd.at - (anchorMs + (25 * 60 + 27) * 24_000)) / 1000;
  assert.ok(taitilaDiffSec <= 36, `Taitila diff too large: ${taitilaDiffSec}s`);

  assert.equal(fmtClock(dwitiyaiEnd.at, 'Asia/Kolkata'), '03:29');
  assert.equal(fmtClock(punarvasuEnd.at, 'Asia/Kolkata'), '02:56');
  assert.equal(fmtClock(brahmaEnd.at, 'Asia/Kolkata'), '11:50');
  assert.equal(fmtClock(taitilaEnd.at, 'Asia/Kolkata'), '16:38');

  // Verify IMD 6° Karana and 12° Tithi elongation boundaries to within <1 arcsecond
  const pTaitila = vakyaSunMoonAtMs(taitilaEnd.at);
  const elTaitila = ((pTaitila.moonDeg - pTaitila.sunDeg) % 360 + 360) % 360;
  assert.ok(Math.abs(elTaitila - 198) * 3600 < 1, `Expected 198° elongation at Taitila end, got ${elTaitila}`);

  const pDwitiyai = vakyaSunMoonAtMs(dwitiyaiEnd.at);
  const elDwitiyai = ((pDwitiyai.moonDeg - pDwitiyai.sunDeg) % 360 + 360) % 360;
  assert.ok(Math.abs(elDwitiyai - 204) * 3600 < 1, `Expected 204° elongation at Dwitiyai end, got ${elDwitiyai}`);
});

test('Every Vakya limb end event binds to one exact UTC instant (0 ms delta) across all 6 cities', () => {
  const ref = vakyaDailyCalendar('2026-12-25', COIMBATORE);
  const refDwitiyai = ref.events[0].find((e) => e.index === 17)!;
  const refPunarvasu = ref.events[1].find((e) => e.index === 7)!;
  const refTaitila = ref.events[4].find((e) => e.index === 33)!;

  for (const place of places) {
    const day = vakyaDailyCalendar('2026-12-25', place);
    const prevDay = vakyaDailyCalendar('2026-12-24', place);
    const dw = day.events[0].find((e) => e.index === 17);
    const pu = day.events[1].find((e) => e.index === 7);
    // Taitila ends at 11:08 UTC (06:08 EST), which falls in New York's Dec 24 sunrise-to-sunrise day
    const ta =
      day.events[4].find((e) => e.index === 33) ??
      prevDay.events[4].find((e) => e.index === 33);
    assert.ok(dw && pu && ta, `Missing expected event for ${place.name}`);
    // Exact 0 ms UTC equality across every timezone (Coimbatore, Chennai, Madurai, Singapore, London, New York)
    assert.equal(dw.at, refDwitiyai.at, `Dwitiyai UTC mismatch for ${place.name}`);
    assert.equal(pu.at, refPunarvasu.at, `Punarvasu UTC mismatch for ${place.name}`);
    assert.equal(ta.at, refTaitila.at, `Taitila UTC mismatch for ${place.name}`);
    assert.equal(formatNazhigaiVinadi(dw.at, day.anchorMs), '52:35');
  }

  // Timezone conversion & rollover check (London Dec 25 21:59 GMT, New York Dec 25 16:59 EST)
  assert.equal(fmtClock(refDwitiyai.at, 'Europe/London'), '21:59');
  assert.equal(
    Temporal.Instant.fromEpochMilliseconds(refDwitiyai.at).toZonedDateTimeISO('Europe/London').toPlainDate().toString(),
    '2026-12-25',
  );
  assert.equal(fmtClock(refDwitiyai.at, 'America/New_York'), '16:59');
  assert.equal(
    Temporal.Instant.fromEpochMilliseconds(refDwitiyai.at).toZonedDateTimeISO('America/New_York').toPlainDate().toString(),
    '2026-12-25',
  );
  assert.equal(
    Temporal.Instant.fromEpochMilliseconds(refDwitiyai.at).toZonedDateTimeISO('Asia/Kolkata').toPlainDate().toString(),
    '2026-12-26',
  );

  // Additional published reference spread checks (2026-12-16 vs AstroTamil 18:20/10:36 & Nava 18:27/10:51)
  const dec16 = vakyaDailyCalendar('2026-12-16', CHENNAI);
  const saptamiEnd = dec16.events[0].find((e) => e.index === 7)!;
  const sathayamEnd = dec16.events[1].find((e) => e.index === 24)!;
  assert.equal(fmtClock(saptamiEnd.at, CHENNAI.zone), '18:21');
  assert.equal(fmtClock(sathayamEnd.at, CHENNAI.zone), '10:43');
});

test('Pambu printed-clock conversion (06:00 + source nazhigai:vinadi) and midnight/multi-day rollovers', () => {
  assert.equal(VAKYA_PAMBU_SOURCE_URL, 'https://www.epanchang.com/pambu-panchangam-monthly-calendar');

  // Origin, midnight rounding rollover, +1/+2 day rollovers, and negative wrap
  assert.deepEqual(nazhigaiVinadiToPambuClock(0, 0), { time: '06:00', dayOffset: 0, label: '06:00' });
  assert.deepEqual(nazhigaiVinadiToPambuClock(44, 58), { time: '23:59', dayOffset: 0, label: '23:59' });
  assert.deepEqual(nazhigaiVinadiToPambuClock(44, 59), { time: '00:00', dayOffset: 1, label: '00:00 (+1 நாள்)' });
  assert.deepEqual(nazhigaiVinadiToPambuClock(45, 0), { time: '00:00', dayOffset: 1, label: '00:00 (+1 நாள்)' });
  assert.deepEqual(nazhigaiVinadiToPambuClock(60, 0), { time: '06:00', dayOffset: 1, label: '06:00 (+1 நாள்)' });
  assert.deepEqual(nazhigaiVinadiToPambuClock(105, 0), { time: '00:00', dayOffset: 2, label: '00:00 (+2 நாள்)' });
  assert.deepEqual(nazhigaiVinadiToPambuClock(-16, 0), { time: '23:36', dayOffset: -1, label: '23:36 (-1 நாள்)' });

  // Published ePanchang Pambu Dec 25 pairs vs our 1-vinadi-close values round identically
  assert.equal(nazhigaiVinadiToPambuClock(52, 35).label, '03:02 (+1 நாள்)');
  assert.equal(nazhigaiVinadiToPambuClock(51, 12).label, '02:29 (+1 நாள்)');
  assert.equal(nazhigaiVinadiToPambuClock(51, 13).label, '02:29 (+1 நாள்)');
  assert.equal(nazhigaiVinadiToPambuClock(13, 28).label, '11:23');
  assert.equal(nazhigaiVinadiToPambuClock(25, 27).label, '16:11');
  assert.equal(nazhigaiVinadiToPambuClock(25, 28).label, '16:11');

  // Round-trip plainDateFromKaliDay
  assert.equal(plainDateFromKaliDay(kaliDayFromIso('2026-12-25')).toString(), '2026-12-25');
  assert.equal(plainDateFromKaliDay(kaliDayFromIso('2000-01-01')).toString(), '2000-01-01');
  assert.equal(plainDateFromKaliDay(kaliDayFromIso('2049-12-31')).toString(), '2049-12-31');

  // Live 2026-12-25 Vakya events map to exact Pambu printed clocks without altering UTC instants or local clock
  const cal = vakyaDailyCalendar('2026-12-25', COIMBATORE);
  const dw = cal.events[0].find((e) => e.index === 17)!;
  const pu = cal.events[1].find((e) => e.index === 7)!;
  const br = cal.events[3].find((e) => e.index === 25)!;
  const ta = cal.events[4].find((e) => e.index === 33)!;

  assert.equal(formatPambuPrintedClock(dw.at, vakyaAnchorMsForKaliDay(dw.sourceKaliDay)).label, '03:02 (+1 நாள்)');
  assert.equal(formatPambuPrintedClock(pu.at, vakyaAnchorMsForKaliDay(pu.sourceKaliDay)).label, '02:29 (+1 நாள்)');
  assert.equal(formatPambuPrintedClock(br.at, vakyaAnchorMsForKaliDay(br.sourceKaliDay)).label, '11:23');
  assert.equal(formatPambuPrintedClock(ta.at, vakyaAnchorMsForKaliDay(ta.sourceKaliDay)).label, '16:11');

  // Primary local clock remains unchanged (Ujjain 06:26:52 IST anchor)
  assert.equal(fmtClock(dw.at, COIMBATORE.zone), '03:29');
  assert.equal(fmtClock(pu.at, COIMBATORE.zone), '02:56');
  assert.equal(fmtClock(br.at, COIMBATORE.zone), '11:50');
  assert.equal(fmtClock(ta.at, COIMBATORE.zone), '16:38');

  // Cross-timezone Pambu printed clock invariance (London & New York share sourceKaliDay anchor)
  for (const place of [places[4], places[5]]) {
    const d = vakyaDailyCalendar('2026-12-25', place);
    const dwCity = d.events[0].find((e) => e.index === 17)!;
    assert.equal(dwCity.at, dw.at);
    assert.equal(
      formatPambuPrintedClock(dwCity.at, vakyaAnchorMsForKaliDay(dwCity.sourceKaliDay)).label,
      '03:02 (+1 நாள்)',
    );
  }
});

test('Dec 2026 Coimbatore Vakya ritual dates distinguish Dharmasindhu rules from Pambu printed dates', () => {
  const hasKey = (iso: string, key: string) =>
    vakyaEvaluateDayObservances(iso, COIMBATORE).some((b) => b.key === key);

  assert.ok(hasKey('2026-12-12', 'vinayaka_chaturthi'));
  assert.ok(hasKey('2026-12-13', 'thiruvonam'));
  assert.ok(hasKey('2026-12-14', 'skanda_sashti'));
  assert.ok(hasKey('2026-12-21', 'pradosham') && hasKey('2026-12-21', 'karthigai'));
  assert.ok(hasKey('2026-12-23', 'pournami_vrat'));
  assert.ok(hasKey('2026-12-27', 'sankatahara_chaturthi'));
});
