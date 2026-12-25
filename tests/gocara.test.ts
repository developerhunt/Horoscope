import test from 'node:test';
import assert from 'node:assert/strict';
import bsJson from '../backend/tamil_gocara/data/graha-gocara-brihat-samhita-104.json';
import {
  ALL_PLANETS,
  GOCARA_META,
  PEYARCHI_PLANETS,
  classifyTransit,
  computeDailyGocara,
  findSignIngresses,
  getSaturnMoonLabels,
  houseFromMoon,
  localDateTimeToEpochMs,
  siderealLongitudeAtMs,
  type GocaraPlanetKey,
} from '../src/gocara/engine';
import { places } from '../src/calendar/panchangam';

test('Brihat Samhita 104.4 pinned testCases and full 7x12 source matrix', () => {
  for (const tc of bsJson.testCases) {
    assert.equal(houseFromMoon(tc.transitSign0, tc.natalMoonSign0), tc.house);
    const res = classifyTransit(tc.planet as GocaraPlanetKey, tc.transitSign0, tc.natalMoonSign0);
    assert.equal(res.house, tc.house);
    assert.equal(res.coveredBySource, true);
    assert.equal(res.favourable, tc.favourable);
  }

  const favMap = bsJson.traditionallyFavourableHouses as Record<string, number[]>;
  for (const planet of Object.keys(favMap) as GocaraPlanetKey[]) {
    for (let moon = 0; moon < 12; moon++) {
      for (let transit = 0; transit < 12; transit++) {
        const res = classifyTransit(planet, transit, moon);
        const expectedHouse = ((transit - moon + 12) % 12) + 1;
        assert.equal(res.house, expectedHouse);
        assert.equal(res.favourable, favMap[planet].includes(expectedHouse));
        assert.equal(res.coveredBySource, true);
      }
    }
  }

  // Rahu and Ketu are explicitly NOT covered by BS 104.4
  for (const node of ['Rahu', 'Ketu'] as const) {
    const res = classifyTransit(node, 2, 0);
    assert.equal(res.coveredBySource, false);
    assert.equal(res.favourable, null);
    assert.match(res.classificationTa, /வகைப்பாடு இல்லை/);
  }
});

test('Sade Sati (12/1/2) and Ashtama Saturn (8) cultural labels only', () => {
  assert.equal(getSaturnMoonLabels(11, 0).isSadeSati, true); // 12th
  assert.equal(getSaturnMoonLabels(0, 0).isSadeSati, true); // 1st
  assert.equal(getSaturnMoonLabels(1, 0).isSadeSati, true); // 2nd
  assert.equal(getSaturnMoonLabels(2, 0).isSadeSati, false); // 3rd
  assert.equal(getSaturnMoonLabels(7, 0).isAshtamaSaturn, true); // 8th
  assert.equal(getSaturnMoonLabels(7, 0).isSadeSati, false);
  assert.equal(getSaturnMoonLabels(10, 0).isAshtamaSaturn, false);
});

test('daily Lahiri gocara snapshot and actual bracketed sign ingresses (incl. Peyarchi)', () => {
  const coimbatore = places[0];
  const snap = computeDailyGocara({
    dateIso: '2026-12-25',
    timeStr: '06:30',
    place: coimbatore,
    natalMoonSign0: 0,
    nodeMode: 'mean',
  });

  assert.equal(snap.planets.length, ALL_PLANETS.length);
  const rahu = snap.planets.find((p) => p.planet === 'Rahu')!;
  const ketu = snap.planets.find((p) => p.planet === 'Ketu')!;
  assert.equal(rahu.favourable, null);
  assert.equal(ketu.favourable, null);
  assert.ok(Math.abs(((ketu.rawLon - rahu.rawLon + 360) % 360) - 180) < 1e-6);

  // Month scan (30 days) produces real Sun + Moon ingresses verified at ±2s boundary
  const startMs = localDateTimeToEpochMs('2026-12-25', '00:00', coimbatore.zone);
  const endMs = localDateTimeToEpochMs('2027-01-24', '00:00', coimbatore.zone);
  const monthEvents = findSignIngresses({
    startMs,
    endMs,
    natalMoonSign0: 0,
    planets: ['Sun', 'Moon'],
    nodeMode: 'mean',
  });
  assert.ok(monthEvents.some((e) => e.planet === 'Sun'));
  assert.ok(monthEvents.filter((e) => e.planet === 'Moon').length >= 10);
  for (const ev of monthEvents) {
    const before = Math.floor(siderealLongitudeAtMs(ev.planet, ev.atMs - 2000, 'mean') / 30) % 12;
    const after = Math.floor(siderealLongitudeAtMs(ev.planet, ev.atMs + 2000, 'mean') / 30) % 12;
    assert.equal(before, ev.fromSign0);
    assert.equal(after, ev.toSign0);
    assert.notEqual(before, after);
  }

  // Multi-year Peyarchi scan (2025-2028) finds validated Jupiter, Saturn, Rahu, Ketu sign changes
  const pStart = localDateTimeToEpochMs('2025-01-01', '00:00', coimbatore.zone);
  const pEnd = localDateTimeToEpochMs('2028-12-31', '23:59', coimbatore.zone);
  const peyarchiEvents = findSignIngresses({
    startMs: pStart,
    endMs: pEnd,
    natalMoonSign0: 4,
    planets: PEYARCHI_PLANETS,
    nodeMode: 'mean',
  });
  for (const p of PEYARCHI_PLANETS) {
    assert.ok(peyarchiEvents.some((e) => e.planet === p), `Expected peyarchi ingress for ${p}`);
  }
  assert.equal(GOCARA_META.source.chapter, 104);
  assert.equal(GOCARA_META.source.verse, 4);
  assert.throws(() => houseFromMoon(12, 0), RangeError);
  assert.throws(() => classifyTransit('Pluto' as GocaraPlanetKey, 0, 0), RangeError);
});
