import { Temporal } from '@js-temporal/polyfill';
import { MAX, MIN, Place } from './panchangam';
import { buildDayLimbTimeline, solarLunarTimes, HorizonMode } from './observances';
import { vakyaBuildLimbTimeline, vakyaDailyCalendar, VAKYA_MAX, VAKYA_MIN } from './vakya';
import { FullNakshatraSpan } from './advisoryWindows';

const DAY_MS = 86400000;

/**
 * Resolve true prior-start and following-end timestamps for every nakshatra
 * segment overlapping [rise, nextRise], using the chosen method's canonical
 * transitions (never assuming a fixed 24-hour nakshatra duration).
 */
export function resolveFullNakshatraSpans(
  iso: string,
  place: Place,
  method: 'drik' | 'vakya',
  rise: number,
  nextRise: number,
): FullNakshatraSpan[] {
  const minIso = method === 'vakya' ? VAKYA_MIN : MIN;
  const maxIso = method === 'vakya' ? VAKYA_MAX : MAX;
  const date = Temporal.PlainDate.from(iso);
  const getTl = (dIso: string) =>
    method === 'vakya' ? vakyaBuildLimbTimeline(dIso, place, 1) : buildDayLimbTimeline(dIso, place, 1);

  // Gather transitions over [d-2, d+2] so any nakshatra overlapping [rise, nextRise]
  // has both its real prior ingress and real following egress captured.
  const seenAt = new Map<number, number>();
  let earliestInitial: number | null = null;
  for (let delta = -2; delta <= 2; delta++) {
    const dIso = date.add({ days: delta }).toString();
    if (dIso < minIso || dIso > maxIso) continue;
    const tl = getTl(dIso);
    if (earliestInitial === null) earliestInitial = tl.initial;
    for (const ev of tl.events) {
      seenAt.set(ev.at, ev.index);
    }
  }

  const events = Array.from(seenAt.entries())
    .map(([at, index]) => ({ at, index }))
    .sort((a, b) => a.at - b.at);

  const fallbackStart = rise - 2 * DAY_MS;
  const fallbackEnd = nextRise + 2 * DAY_MS;

  const spans: FullNakshatraSpan[] = [];
  let curStart = fallbackStart;
  let curIdx = earliestInitial ?? 0;

  for (const ev of events) {
    if (ev.at > curStart) {
      if (ev.at > rise && curStart < nextRise) {
        spans.push({ nakshatraIndex0: curIdx, start: curStart, end: ev.at });
      }
      curStart = ev.at;
    }
    curIdx = ev.index;
  }
  if (fallbackEnd > rise && curStart < nextRise) {
    spans.push({ nakshatraIndex0: curIdx, start: curStart, end: fallbackEnd });
  }
  return spans;
}

/** Resolve previous local day's sunset using the exact active method & horizon. */
export function resolvePreviousSunset(
  iso: string,
  place: Place,
  method: 'drik' | 'vakya',
  horizonMode: HorizonMode,
): number {
  const prevDate = Temporal.PlainDate.from(iso).subtract({ days: 1 });
  const prevIso = prevDate.toString();
  const minIso = method === 'vakya' ? VAKYA_MIN : MIN;
  if (prevIso < minIso) {
    // Fallback strictly at lower bound (2000-01-01)
    return method === 'vakya'
      ? vakyaDailyCalendar(iso, place).set - DAY_MS
      : solarLunarTimes(iso, place, horizonMode).set - DAY_MS;
  }
  return method === 'vakya'
    ? vakyaDailyCalendar(prevIso, place).set
    : solarLunarTimes(prevIso, place, horizonMode).set;
}
