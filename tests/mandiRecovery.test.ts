import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateHoroscope, enrichBackendDataWithPredictions } from '../src/data/astroEngine';
import { requestHoroscope } from '../src/data/requestHoroscope';
import type { HoroscopeData } from '../src/types';

// Synthetic Chennai city coordinates. Independent PySwissEph 2.10.3.2 Moshier,
// BIT_HINDU_RISING, proportional day fraction, Lahiri houses_ex ascendant.
const fixtures = [
  { dob: '2024-05-19', tob: '17:00', sign: 6, longitude: 191.238296, gulika: 169.741982 },
  { dob: '2024-06-16', tob: '10:30', sign: 7, longitude: 218.483643, gulika: 197.810146 },
  { dob: '2024-03-30', tob: '10:30', sign: 0, longitude: 0.067609, gulika: 345.610514 }
];
const input = {
  name: 'Synthetic', gender: 'ஆண்' as const, pob: 'Chennai, Tamil Nadu',
  lat: "13° 05' N", lon: "80° 16' E", timezone: 'Asia/Kolkata',
  dob: fixtures[0].dob, tob: fixtures[0].tob
};

function check(chart: HoroscopeData, fixture: typeof fixtures[number]) {
  const points = chart.upagrahas!;
  assert.deepEqual(points.map(p => p.nameEnglish), ['Mandi', 'Gulika']);
  assert.equal(points[0].signIndex, fixture.sign);
  assert.ok(Math.abs(points[0].rawLongitude - fixture.longitude) < 0.01);
  assert.ok(Math.abs(points[1].rawLongitude - fixture.gulika) < 0.01);
  const scores = chart.ashtakavarga!.sarvashtakavarga;
  assert.equal(scores.reduce((a,b) => a+b, 0), 337);
  const d1 = Object.values(chart.divisionalCharts!).find(c => c.code === 'D1')!;
  for (const boxes of [chart.rasiChart, d1.boxes]) {
    assert.deepEqual(boxes.flatMap(b => b.planets.filter(p => p === 'மாந்தி').map(() => b.id)), [fixture.sign]);
    if (fixture.sign === 6) assert.ok(boxes.find(b => b.id === 6)!.planets.includes('லக்'));
    assert.deepEqual(scores.map((_, id) => boxes.find(b => b.id === id)?.ashtakavargaBindu), scores);
  }
}

for (const fixture of fixtures) test('recover report points by name at sign ' + fixture.sign, async t => {
  const birth = { ...input, dob: fixture.dob, tob: fixture.tob };
  const api = calculateHoroscope(birth);
  const [m,g] = api.upagrahas!;
  const stale = api.rasiChart.map(b => ({...b, planets: b.id === 2 ? ['மாந்தி'] : b.planets}));
  // Successful response, possibly missing its echoed zone and coordinates.
  const partial = { ...api, input: { ...birth, timezone: undefined, lat: undefined }, rasiChart: stale };
  for (const upagrahas of [undefined, [], [g], [m], [{...m,method:'legacy'},g],
    [{...m,signIndex:12},g], [{...m,eventLocal:'bad'},g], [{...m,degreeFormatted:''},g],
    [{...m,degreeFormatted:`20° 00' 00"`},g], [null,g], [g,m,m]]) {
    const mock = t.mock.method(globalThis,'fetch', async () => Response.json({...partial, upagrahas}));
    const report = await requestHoroscope(birth);
    mock.mock.restore();
    check(report, fixture);
    assert.deepEqual(report.upagrahas, api.upagrahas);
    assert.equal(report.input.lat, undefined); // API report retained, not a whole-chart fallback
  }
  for (const fetch of [async () => Response.json(api), async () => new Response(null,{status:405}),
    async () => { throw new Error('offline'); }]) {
    const mock = t.mock.method(globalThis,'fetch',fetch);
    check(await requestHoroscope(birth), fixture);
    mock.mock.restore();
  }
});

test('keep valid server points individually and never borrow Gulika for unavailable Mandi', () => {
  const chart = calculateHoroscope(input);
  const [m,g] = chart.upagrahas!;
  for (const point of [m,g]) {
    const result = enrichBackendDataWithPredictions({...chart,upagrahas:[point]});
    assert.equal(result.upagrahas!.find(p => p.nameEnglish === point.nameEnglish), point);
    check(result, fixtures[0]);
  }
  for (const change of [{tob:''}, {lat:''}, {timezone:'Unknown'}, {dob:''}]) {
    const result = enrichBackendDataWithPredictions({...chart,input:{...input,...change},upagrahas:[g]});
    assert.deepEqual(result.upagrahas,[g]);
    assert.ok(result.rasiChart.every(b=>!b.planets.includes('மாந்தி')));
  }
});
