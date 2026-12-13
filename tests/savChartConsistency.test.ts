import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateHoroscope, enrichBackendDataWithPredictions } from '../src/data/astroEngine';
import type { HoroscopeData } from '../src/types';

function assertSav(chart: HoroscopeData) {
  const { sarvashtakavarga: scores, planetScores } = chart.ashtakavarga!;
  assert.equal(scores.length, 12);
  assert.deepEqual(planetScores.map(row => row.total).sort((a,b) => a-b), [39,39,48,49,52,54,56]);
  assert.deepEqual(scores, scores.map((_, id) => planetScores.reduce((sum, row) => sum + row.bindus[id], 0)));
  assert.equal(scores.reduce((a,b) => a+b, 0), 337);
  const d1 = Object.values(chart.divisionalCharts!).find(chart => chart.code === 'D1')!;
  for (const boxes of [chart.rasiChart, d1.boxes]) {
    assert.equal(boxes.length, 12);
    assert.deepEqual(scores.map((_, id) => boxes.find(b => b.id === id)?.ashtakavargaBindu), scores);
  }
}

for (const [dob, tob] of [['1995-05-15','10:30'], ['2024-06-17','01:30']]) {
  const chart = calculateHoroscope({
    name: 'Synthetic SAV fixture', gender: 'ஆண்', dob, tob, pob: 'Chennai, Tamil Nadu',
    lat: "13° 05' N", lon: "80° 16' E", timezone: 'Asia/Kolkata', nodeCalculation: 'mean'
  });

  test('local Rasi and D1 use unreduced SAV at ' + tob, () => assertSav(chart));

  test('reversed legacy boxes use sign IDs with supplied or missing SAV at ' + tob, () => {
    const legacy = chart.rasiChart.map(b => ({ ...b, ashtakavargaBindu: 0 })).reverse();
    for (const ashtakavarga of [chart.ashtakavarga, undefined]) {
      const report = enrichBackendDataWithPredictions({ ...chart, rasiChart: legacy, ashtakavarga });
      assertSav(report);
      assert.deepEqual(report.ashtakavarga!.sarvashtakavarga, chart.ashtakavarga!.sarvashtakavarga);
    }
    assert.ok(legacy.every(b => b.ashtakavargaBindu === 0));
  });
}
