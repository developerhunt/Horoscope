import assert from 'node:assert/strict';
import test from 'node:test';
import cases from './upagrahas.json';
import { calculateHoroscope, calculateUpagrahas, enrichBackendDataWithPredictions } from '../src/data/astroEngine';
import { portions, solarInterval, upagrahaTimes } from '../src/data/upagrahaTimes';
import { requestHoroscope } from '../src/data/requestHoroscope';

const input = { name: 'Synthetic', gender: 'ஆண்' as const, ...cases[0] };

test('Sunday night begins Jupiter, Venus, Saturn. Eighth portion is unruled', () => {
  const lords = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'];
  const { first, saturn } = portions(0, false);
  assert.deepEqual(lords.slice(first,first+saturn), ['Jupiter','Venus','Saturn']);
  for (const day of [true,false]) {
    const week = lords.map((_,i) => portions(i, day));
    assert.deepEqual(week.map(p => p.saturn), day ? [7,6,5,4,3,2,1] : [3,2,1,7,6,5,4]);
    assert.deepEqual(week.map(p => p.mandi*30), day ? [26,22,18,14,10,6,2] : [10,6,2,26,22,18,14]);
  }
});

for (const c of cases) test('Swiss comparison and D1 ' + c.pob + c.dob, () => {
  const birth = { ...input, ...c };
  const { start, end } = upagrahaTimes(birth)!.interval;
  assert.ok(Math.abs(start - Date.parse(c.start)) < 10000);
  assert.ok(Math.abs(end - Date.parse(c.end)) < 10000);
  const chart = calculateHoroscope(birth);
  assert.deepEqual(chart.upagrahas!.map(p => p.signIndex), c.signs);
  chart.upagrahas!.forEach((p,i) => {
    assert.ok(Math.abs(p.rawLongitude-c.expected[i]) <= 0.1);
    assert.ok(Date.parse(p.eventLocal) >= start && Date.parse(p.eventLocal) < end);
  });
  assert.deepEqual(chart.rasiChart.flatMap(b => b.planets.includes('மாந்தி') ? [b.id] : []), [c.signs[0]]);
  assert.ok(chart.planetaryDegrees.every(p => p.planet !== 'மாந்தி'));
});

test('half-open solar intervals include sunrise and exclude sunset', () => {
  const { interval,lat,lon } = upagrahaTimes(input)!;
  for (const t of [interval.start,interval.end]) {
    assert.deepEqual([-1,0,1].map(delta => solarInterval(t+delta,lat,lon)!.day),
      t === interval.start ? [false,true,true] : [true,false,false]);
  }
});

test('absent coordinates, unsupported latitude, unknown zone and DST gaps/folds are unavailable', () => {
  for (const change of [{lat:''},{lon:'bad'},{lat:'78'},{timezone:'invalid'},{timezone:undefined},
    {...cases[3],tob:'02:30'},{...cases[3],dob:'2024-11-03',tob:'01:30'}]) {
    assert.deepEqual(calculateUpagrahas({...input,...change}), []);
  }
});

test('unversioned midpoint markers are removed when the birth zone is unavailable', () => {
  const chart = calculateHoroscope(input);
  const stale = chart.navamsamChart.map(b => b.id === 1 ? {...b,planets:[...b.planets,'மாந்தி']} : b);
  const result = enrichBackendDataWithPredictions({...chart,input:{...input,timezone:undefined},navamsamChart:stale,divisionalCharts:[{code:'D9',boxes:stale}],upagrahas:chart.upagrahas!.map(p=>({...p,method:undefined}))});
  assert.deepEqual(result.upagrahas, []);
  assert.ok(result.navamsamChart.every(b => !b.planets.includes('மாந்தி')));
  for (const d of Object.values(result.divisionalCharts!)) assert.ok(d.boxes.every(b=>!b.planets.includes('மாந்தி')));
  assert.ok(result.rasiChart.every(b => !b.planets.includes('மாந்தி')));
});

test('Pages 405 fallback and API success preserve overnight local sunset date', async t => {
  const birth = { ...input, ...cases[1] };
  const api = calculateHoroscope(birth);
  for (const response of [new Response(null,{status:405}), Response.json(api)]) {
    const mock = t.mock.method(globalThis,'fetch', async () => response);
    const chart = await requestHoroscope(birth);
    mock.mock.restore();
    assert.ok(chart.upagrahas!.every(p=>p.eventLocal.startsWith('2024-06-16T')));
    assert.deepEqual(chart.upagrahas!.map(p=>p.signIndex), [9,9]);
  }
});
