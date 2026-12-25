import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVITIES,
  BIRDS,
  birdForStarIndex,
  computeDailyPanchapakshi,
  computeEqualSpans,
  derivePhaseFromTithi,
  formatTimeInZone,
  getPanchapakshiSchedule,
} from '../src/panchapakshi/engine';
import { places } from '../src/calendar/panchangam';

const BASE_RISE = Date.UTC(2026, 11, 20, 1, 0, 0); // 06:30 IST
const BASE_SET = Date.UTC(2026, 11, 20, 12, 30, 0); // 18:00 IST
const BASE_NEXT = Date.UTC(2026, 11, 21, 1, 1, 0); // 06:31 IST (+1 day)

test('all 28 (phase, half, weekday) × 5 jamam × 5 birds = 700 slots are valid permutations with zero gaps', () => {
  const expectedActivities = [...ACTIVITIES].sort();
  let slots = 0;

  for (const phase of ['waxing', 'waning'] as const) {
    for (let weekday = 0; weekday < 7; weekday++) {
      const sched = getPanchapakshiSchedule({
        phase,
        weekday,
        riseMs: BASE_RISE,
        setMs: BASE_SET,
        nextRiseMs: BASE_NEXT,
      });
      assert.equal(sched.dayJamams.length, 5);
      assert.equal(sched.nightJamams.length, 5);

      // Day contiguity
      assert.equal(sched.dayJamams[0].startMs, BASE_RISE);
      assert.equal(sched.dayJamams[4].endMs, BASE_SET);
      for (let i = 0; i < 4; i++) {
        assert.equal(sched.dayJamams[i].endMs, sched.dayJamams[i + 1].startMs);
      }

      // Night contiguity
      assert.equal(sched.nightJamams[0].startMs, BASE_SET);
      assert.equal(sched.nightJamams[4].endMs, BASE_NEXT);
      for (let i = 0; i < 4; i++) {
        assert.equal(sched.nightJamams[i].endMs, sched.nightJamams[i + 1].startMs);
      }

      // Permutation check for every jamam + cycle per bird across 5 jamams
      for (const half of [sched.dayJamams, sched.nightJamams]) {
        for (const j of half) {
          const vals = BIRDS.map((b) => j.activities[b]).sort();
          assert.deepEqual(vals, expectedActivities);
          slots += BIRDS.length;
        }
        for (const b of BIRDS) {
          const birdCycle = half.map((j) => j.activities[b]).sort();
          assert.deepEqual(birdCycle, expectedActivities);
        }
      }
    }
  }

  assert.equal(slots, 700);
});

test('Agastya 1879 benchmark checks: Sunday waxing day J1 & Monday waning day J1', () => {
  const sunWax = getPanchapakshiSchedule({
    phase: 'waxing',
    weekday: 0,
    riseMs: BASE_RISE,
    setMs: BASE_SET,
    nextRiseMs: BASE_NEXT,
    bird: 'crow',
  });
  assert.deepEqual(sunWax.dayJamams[0].activities, {
    vulture: 'eat',
    owl: 'walk',
    crow: 'rule',
    cock: 'sleep',
    peacock: 'die',
  });
  assert.equal(sunWax.dayJamams[0].selectedActivity, 'rule');
  assert.equal(sunWax.paduBird, 'owl');

  const monWan = getPanchapakshiSchedule({
    phase: 'waning',
    weekday: 1,
    riseMs: BASE_RISE,
    setMs: BASE_SET,
    nextRiseMs: BASE_NEXT,
    bird: 'peacock',
  });
  assert.deepEqual(monWan.dayJamams[0].activities, {
    peacock: 'eat',
    owl: 'walk',
    cock: 'rule',
    vulture: 'sleep',
    crow: 'die',
  });
  assert.equal(monWan.dayJamams[0].selectedActivity, 'eat');
  assert.equal(monWan.paduBird, 'owl');
});

test('chapter 8 birth-star groups and phase derivation/validation', () => {
  assert.equal(birdForStarIndex(1), 'vulture');
  assert.equal(birdForStarIndex(5), 'vulture');
  assert.equal(birdForStarIndex(6), 'owl');
  assert.equal(birdForStarIndex(11), 'owl');
  assert.equal(birdForStarIndex(12), 'crow');
  assert.equal(birdForStarIndex(16), 'crow');
  assert.equal(birdForStarIndex(17), 'cock');
  assert.equal(birdForStarIndex(21), 'cock');
  assert.equal(birdForStarIndex(22), 'peacock');
  assert.equal(birdForStarIndex(27), 'peacock');

  assert.throws(() => birdForStarIndex(0), RangeError);
  assert.throws(() => birdForStarIndex(28), RangeError);

  assert.equal(derivePhaseFromTithi(0), 'waxing');
  assert.equal(derivePhaseFromTithi(14), 'waxing');
  assert.equal(derivePhaseFromTithi(15), 'waning');
  assert.equal(derivePhaseFromTithi(29), 'waning');
  assert.throws(() => derivePhaseFromTithi(-1), RangeError);
  assert.throws(() => derivePhaseFromTithi(30), RangeError);
});

test('daily Drik and Vakya Panchapakshi integration, manual override, and +1 day rollover', () => {
  const coimbatore = places[0];
  const drik = computeDailyPanchapakshi({
    iso: '2026-12-25',
    place: coimbatore,
    method: 'drik',
    starIndex1: 27, // Revati -> peacock
  });
  const vakya = computeDailyPanchapakshi({
    iso: '2026-12-25',
    place: coimbatore,
    method: 'vakya',
    starIndex1: 27,
  });

  assert.equal(drik.selectedBird, 'peacock');
  assert.equal(vakya.selectedBird, 'peacock');
  assert.equal(drik.phaseOverridden, false);
  assert.ok(drik.riseMs < drik.setMs && drik.setMs < drik.nextRiseMs);
  assert.ok(vakya.riseMs < vakya.setMs && vakya.setMs < vakya.nextRiseMs);

  const rollover = formatTimeInZone(drik.nextRiseMs, coimbatore.zone, '2026-12-25');
  assert.match(rollover, /\(\+1 நாள்\)$/);

  const opposite = drik.derivedPhase === 'waxing' ? 'waning' : 'waxing';
  const overridden = computeDailyPanchapakshi({
    iso: '2026-12-25',
    place: coimbatore,
    method: 'drik',
    phaseOverride: opposite,
    bird: 'owl',
  });
  assert.equal(overridden.phase, opposite);
  assert.equal(overridden.phaseOverridden, true);
  assert.equal(overridden.selectedBird, 'owl');
  assert.equal(computeEqualSpans(BASE_RISE, BASE_SET, 5).length, 5);
});
