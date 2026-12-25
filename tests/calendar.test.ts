import assert from 'node:assert/strict';
import test from 'node:test';
import { Temporal } from '@js-temporal/polyfill';
import {
  inTamilYear,
  dailyCalendar,
  places,
  panchangDateAt,
  dateAt,
  limbLabel,
  tamilMonth,
} from '../src/calendar/panchangam';
import references from './calendarReference.json';

for (const ref of references)
  test(
    'DE421 Panchangam, sunrise day and next civil day · ' + ref.place,
    () => {
      const place = places.find((p) => p.name === ref.place)!;
      const d = dailyCalendar(ref.date, place);
      for (const [i, event] of [d.rise, d.set, d.next].entries())
        assert.ok(Math.abs(event - ref.solar[i]) < 10000);
      assert.deepEqual(d.initial, ref.initial);
      assert.ok(!panchangDateAt(d.rise - 1, place).equals(d.date));
      assert.ok(panchangDateAt(d.rise, place).equals(d.date));
      assert.ok(panchangDateAt(d.next - 1, place).equals(d.date));
      let overnight = 0;
      for (const [k, events] of d.events.entries()) {
        assert.equal(events.length, ref.events[k].length);
        events.forEach(({ at, index }, i) => {
          assert.ok(Math.abs(at - ref.events[k][i][0]) < 60000);
          assert.equal(index, ref.events[k][i][1]);
          if (!dateAt(at, place).equals(d.date)) overnight++;
        });
      }
      assert.ok(overnight > 0);
      for (const w of d.windows)
        assert.ok(Math.abs(w.end - w.start - (d.set - d.rise) / 8) < 1);
    },
  );
test('Coimbatore Tamil New Year and adjacent month navigation', () => {
  const p = places[0],
    newYear = Temporal.PlainDate.from('2024-04-14');
  const a = tamilMonth(newYear, p),
    b = tamilMonth(newYear.subtract({ days: 1 }), p);
  assert.deepEqual([a.day, a.index, a.year], [1, 0, 'குரோதி']);
  assert.equal(inTamilYear(newYear, p, 2025).toString(), '2025-04-14');
  assert.equal(b.index, 11);
  assert.equal(b.next.toString(), a.start.toString());
  assert.equal(tamilMonth(a.next, p).day, 1);
});
test('fixed karanas, alternating lunar halves and published range', () => {
  assert.deepEqual(
    [0, 1, 7, 8, 56, 57, 58, 59].map((i) => limbLabel(4, i)),
    [
      'கிம்ஸ்துக்கினம்',
      'பவம்',
      'பத்திரை',
      'பவம்',
      'பத்திரை',
      'சகுனி',
      'சதுஷ்பாதம்',
      'நாகவம்',
    ],
  );
  assert.ok(
    limbLabel(0, 14).includes('பௌர்ணமி') && limbLabel(0, 29).includes('அமாவாசை'),
  );
  assert.throws(() => dailyCalendar('2050-01-01', places[0]), RangeError);
});
