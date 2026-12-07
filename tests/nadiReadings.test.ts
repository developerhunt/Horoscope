import assert from 'node:assert/strict';
import test from 'node:test';
import { nadiReadings } from '../src/data/nadiReadings';

// Each row reproduces the sign configuration in a worked chart.
// Moving any one planet must remove that particular reading.
const charts: [string, Record<string, number>, string][] = [
  ['Core MY.7', { 'புதன்': 5, 'குரு': 5 }, 'கற்றல்'],
  ['Core MY.8', { 'புதன்': 5, 'சனி': 5 }, 'வணிகக் கணக்கு'],
  ['Core MY.12', { 'புதன்': 8, 'குரு': 5 }, 'வெளியூர்'],
  ['Core MY.13', { 'சனி': 5, 'புதன்': 10 }, 'இடமாற்றம்'],
  ['BNN 1', { 'சனி': 6, 'புதன்': 6, 'செவ்வாய்': 0 }, 'பொறியியல்'],
  ['BNN 2 education', { 'புதன்': 10, 'குரு': 11, 'சூரியன்': 11, 'கேது': 11 }, 'சட்டம்'],
  ['BNN 2 property', { 'சனி': 0, 'சுக்கிரன்': 1, 'செவ்வாய்': 1 }, 'வாகனம்'],
  ['BNN 7', { 'குரு': 10, 'சந்திரன்': 4 }, 'உதவும்']
];
for (const [label, signs, expected] of charts) {
  test(label, () => {
    const positions = Object.entries(signs).map(([name, sign]) => ({ name, sign }));
    const matches = (chart: typeof positions) => nadiReadings(chart).some(text => text.includes(expected));
    assert.ok(matches(positions));
    for (const planet of positions) {
      assert.equal(matches(positions.filter(p => p !== planet)), false);
      assert.equal(matches(positions.map(p => p === planet ? { ...p, sign: (p.sign + 1) % 12 } : p)), false);
    }
  });
}
