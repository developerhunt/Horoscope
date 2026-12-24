import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateUpagrahas } from '../src/data/astroEngine';
import { placeTimezones } from '../src/utils/placeTimezones';

test('external Indian search coordinates can generate the reference Mandi on Pages', () => {
  const birth = { dob: '2024-05-19', tob: '17:00', lat: '13.0827', lon: '80.2707',
    name: 'Synthetic', pob: 'Chennai', gender: 'ஆண்' as const };
  assert.deepEqual(calculateUpagrahas(birth), []);
  const zones = placeTimezones('in');
  assert.deepEqual(zones, ['Asia/Kolkata']);
  const [mandi, gulika] = calculateUpagrahas({ ...birth, timezone: zones[0] });
  assert.equal(mandi.signIndex, 6);
  assert.ok(Math.abs(mandi.rawLongitude - 191.238296) < 0.01);
  assert.equal(gulika.signIndex, 5);
});

test('multi-zone and unidentified places offer an explicit zone choice', () => {
  for (const country of ['us', undefined, 'ZZ']) {
    const zones = placeTimezones(country);
    assert.ok(zones.includes('America/New_York') && zones.includes('America/Los_Angeles'));
  }
});
