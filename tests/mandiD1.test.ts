import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateHoroscope, enrichBackendDataWithPredictions } from '../src/data/astroEngine';
import type { HoroscopeData, ZodiacBox } from '../src/types';

const local = calculateHoroscope({
  name: 'Test Chennai', gender: 'ஆண்', dob: '1995-05-15', tob: '10:30',
  pob: 'Chennai, Tamil Nadu', lat: "13° 05' N", lon: "80° 16' E", nodeCalculation: 'mean'
});
const mandi = local.upagrahas!.find(point => point.nameEnglish === 'Mandi')!;
const gulika = local.upagrahas!.find(point => point.nameEnglish === 'Gulika')!;
const divisions = Object.values(local.divisionalCharts!);
const d1 = divisions.find(chart => chart.code === 'D1')!;
const d9 = divisions.find(chart => chart.code === 'D9')!;
const clean = local.rasiChart.map(box => ({
  ...box, planets: box.planets.filter(name => name !== 'மாந்தி')
})).reverse();

function expectD1(data: HoroscopeData, expected: number[]) {
  const charts = Object.values(data.divisionalCharts!).filter(chart => chart.code === 'D1');
  assert.equal(charts.length, 1);
  for (const boxes of [data.rasiChart, charts[0].boxes]) {
    const ids = boxes.flatMap((box: ZodiacBox) => box.planets.filter(p => p === 'மாந்தி').map(() => box.id));
    assert.deepEqual(ids, expected);
  }
  assert.ok(data.planetaryDegrees.every(row => row.planet !== 'மாந்தி'));
}

test('local generation uses the same Mandi sign as the card', () => {
  expectD1(local, [mandi.signIndex]);
});

test('backend record preserves a correct placement and D9 across repeated enrichment', () => {
  const response = { ...local, divisionalCharts: { D1: d1, D9: d9 } };
  const result = enrichBackendDataWithPredictions(enrichBackendDataWithPredictions(response));
  expectD1(result, [mandi.signIndex]);
  assert.deepEqual(Object.values(result.divisionalCharts!).find(c => c.code === 'D9'), d9);
  assert.deepEqual(result.planetaryDegrees, local.planetaryDegrees);
});

test('sign zero replaces stale and duplicate placements by id in both D1 sources', () => {
  const stale = clean.map(box => box.id === 4 ? { ...box, planets: [...box.planets, 'மாந்தி', 'மாந்தி'] } : box);
  const result = enrichBackendDataWithPredictions({
    ...local, rasiChart: stale, divisionalCharts: [d9, d1],
    upagrahas: [gulika, { ...mandi, signIndex: 0, rawLongitude: 1, degreeFormatted: `01° 00' 00"`, signTamil: 'மேஷம்' }]
  });
  expectD1(result, [0]);
  assert.equal(stale.find(box => box.id === 4)!.planets.filter(p => p === 'மாந்தி').length, 2);
});

test('legacy synthesized and absent D1 retain occupied sign contents', () => {
  const occupied = clean.find(box => box.id !== 0 && box.planets.length > 0)!;
  for (const divisionalCharts of [undefined, { D9: d9 }, [d9]]) {
    const result = enrichBackendDataWithPredictions({
      ...local, rasiChart: clean, divisionalCharts,
      upagrahas: [{ ...mandi, signIndex: occupied.id, rawLongitude: occupied.id * 30 + 1, degreeFormatted: `01° 00' 00"`, signTamil: occupied.nameTamil }]
    });
    expectD1(result, [occupied.id]);
    assert.deepEqual(result.rasiChart.find(b => b.id === occupied.id)!.planets, [...occupied.planets, 'மாந்தி']);
  }
});

test('without exact birth time, missing or invalid Mandi cannot supply a D1 placement', () => {
  for (const upagrahas of [undefined, [], [gulika], ...[-1, 12, 0.5, NaN, null, '0'].map(signIndex => [{ ...mandi, signIndex }])]) {
    expectD1(enrichBackendDataWithPredictions({ ...local, input: {...local.input, tob: ''}, upagrahas }), []);
  }
});
