import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Temporal } from '@js-temporal/polyfill';
import { dailyCalendar, places } from '../src/calendar/panchangam';
import { evaluateDayObservances } from '../src/calendar/observances';
import {
  formatNazhigaiVinadi,
  formatPambuPrintedClock,
  kaliDayFromIso,
  meshaAharganaExact,
  nazhigaiVinadiToPambuClock,
  VAKYA_METHOD_INFO,
  VAKYA_PAMBU_SOURCE_URL,
  vakyaAnchorMsForKaliDay,
  vakyaDailyCalendar,
  vakyaEvaluateDayObservances,
  vakyaTrueMoonRawDetails,
  vakyaTrueSunFromMeshaElapsed,
} from '../src/calendar/vakya';

const golden = JSON.parse(
  fs.readFileSync(new URL('./fixtures/calendar_golden.json', import.meta.url), 'utf8'),
);

const fmtClock = (ms: number, zone: string) => {
  const rounded = Math.round(ms / 60000) * 60000;
  return Temporal.Instant.fromEpochMilliseconds(rounded)
    .toZonedDateTimeISO(zone)
    .toPlainTime()
    .toString({ smallestUnit: 'minute' });
};

test('Shared golden fixture: method separation, Drik Dec 25, Dec 13/21/29 observances', () => {
  assert.equal(VAKYA_METHOD_INFO.id, golden.methodSeparation.vakyaId);
  assert.equal(VAKYA_PAMBU_SOURCE_URL, golden.methodSeparation.pambuSourceUrl);

  for (const fx of golden.drikFixtures) {
    const place = places[fx.locationIndex];
    const cal = dailyCalendar(fx.iso, place);
    if (fx.tamilMonthIndex !== undefined) assert.equal(cal.tamil.index, fx.tamilMonthIndex);
    if (fx.tamilDay !== undefined) assert.equal(cal.tamil.day, fx.tamilDay);
    if (fx.events) {
      for (const spec of fx.events) {
        const ev = cal.events[spec.limb].find((e) => e.index === spec.index);
        assert.ok(ev, `Missing Drik event ${fx.iso} limb=${spec.limb} index=${spec.index}`);
        assert.equal(fmtClock(ev.at, place.zone), spec.localClock);
      }
    }
    if (fx.requiredRitualKeys || fx.forbiddenRitualKeys) {
      const badges = evaluateDayObservances(fx.iso, place).filter((b) => b.kind !== 'astro');
      const keys = badges.map((b) => b.key);
      for (const k of fx.requiredRitualKeys ?? []) {
        assert.ok(keys.includes(k), `Missing ${k} on ${fx.iso}`);
      }
      for (const k of fx.forbiddenRitualKeys ?? []) {
        assert.ok(!keys.includes(k), `Forbidden ${k} found on ${fx.iso}`);
      }
    }
  }
});

test('Shared golden fixture: Vakya 1962, Dec 25, Pambu rollovers, Jan 1 2027, UTC equality', () => {
  const w = golden.vakyaFixtures.workedExamples1962;
  const ah = meshaAharganaExact(w.saka1869KaliYear);
  assert.equal(ah.intDay, w.meshaAhargana.intDay);
  assert.equal(ah.nadi, w.meshaAhargana.nadi);
  assert.equal(ah.vinadi, w.meshaAhargana.vinadi);
  const sun = vakyaTrueSunFromMeshaElapsed(w.bhupadiSun.days, w.bhupadiSun.nadis, w.bhupadiSun.vinadis);
  assert.equal(sun.trueArcsec, w.bhupadiSun.trueArcsec);
  const moon = vakyaTrueMoonRawDetails(w.rawMoonKd1844004.kaliDay);
  assert.equal(moon.trueArcsec, w.rawMoonKd1844004.trueArcsec);

  const fx = golden.vakyaFixtures.dec25Coimbatore;
  const kd = kaliDayFromIso(fx.iso);
  assert.equal(kd, fx.kaliDay);
  const anchorMs = vakyaAnchorMsForKaliDay(kd);
  const cal = vakyaDailyCalendar(fx.iso, places[0]);
  for (const key of ['dwitiyaiEnd', 'punarvasuEnd', 'brahmaEnd', 'taitilaEnd'] as const) {
    const spec = fx[key];
    const ev = cal.events[spec.limb].find((e) => e.index === spec.index)!;
    assert.equal(fmtClock(ev.at, places[0].zone), spec.localClockIst);
    assert.equal(formatNazhigaiVinadi(ev.at, anchorMs), spec.sourceNazhigai);
    assert.equal(formatPambuPrintedClock(ev.at, anchorMs).label, spec.pambuClock);
  }

  for (const c of golden.vakyaFixtures.pambuRollovers) {
    assert.deepEqual(nazhigaiVinadiToPambuClock(c.nazhigai, c.vinadi), {
      time: c.time,
      dayOffset: c.dayOffset,
      label: c.label,
    });
  }

  const eq = golden.vakyaFixtures.utcEqualityDec25Dwitiyai;
  const istEv = vakyaDailyCalendar(eq.iso, places[0]).events[eq.limb].find((e) => e.index === eq.index)!;
  const lonEv = vakyaDailyCalendar(eq.iso, places[4]).events[eq.limb].find((e) => e.index === eq.index)!;
  const nyEv = vakyaDailyCalendar(eq.iso, places[5]).events[eq.limb].find((e) => e.index === eq.index)!;
  assert.equal(lonEv.at, istEv.at);
  assert.equal(nyEv.at, istEv.at);
  assert.equal(fmtClock(lonEv.at, places[4].zone), eq.londonClock);
  assert.equal(fmtClock(nyEv.at, places[5].zone), eq.newYorkClock);

  const j01 = golden.vakyaFixtures.jan01_2027Coimbatore;
  const janCal = vakyaDailyCalendar(j01.iso, places[j01.locationIndex]);
  assert.equal(fmtClock(janCal.events[0].find((e) => e.index === 24)!.at, places[0].zone), j01.navamiEndClock);
  assert.equal(fmtClock(janCal.events[1].find((e) => e.index === 14)!.at, places[0].zone), j01.chitraEndClock);

  for (const obs of golden.vakyaFixtures.observancesDec2026Coimbatore) {
    const badges = vakyaEvaluateDayObservances(obs.iso, places[0]);
    assert.ok(badges.some((b) => b.key === obs.key), `Missing Vakya ${obs.key} on ${obs.iso}`);
  }
});
