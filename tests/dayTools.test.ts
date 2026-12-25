import assert from 'node:assert/strict';
import test from 'node:test';
import { dateDifference, taraBala } from '../src/calendar/calendarTools';

test('inclusive Tara cycle and Revati wrap', () => {
  assert.deepEqual(taraBala(0, 0), { count: 1, name: 'ஜன்ம' });
  assert.deepEqual(taraBala(26, 0), { count: 2, name: 'சம்பத்து' });
  assert.equal(taraBala(0, 8).name, 'பரம மைத்ர');
  assert.equal(taraBala(0, 9).name, 'ஜன்ம');
});
test('civil interval across leap day, DST and reverse order', () => {
  assert.equal(dateDifference('2024-02-28', '2024-03-01').days, 2);
  assert.equal(dateDifference('2024-03-11', '2024-03-09').days, -2);
  assert.equal(dateDifference('2024-04-14', '2024-04-14').days, 0);
  const age = dateDifference('2000-02-29', '2024-02-29');
  assert.equal(age.days, 8766);
  assert.equal(age.calendar.years, 24);
});
