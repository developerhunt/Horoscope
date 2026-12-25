import { Temporal } from '@js-temporal/polyfill';
import { MAX, MIN, Place } from './panchangam';
import { buildDayLimbTimeline, solarLunarTimes, HorizonMode } from './observances';
import { vakyaBuildLimbTimeline, vakyaDailyCalendar, VAKYA_MAX, VAKYA_MIN } from './vakya';
import { FullNakshatraSpan } from './advisoryWindows';

const EDGE_UNAVAILABLE_TA =
  'ஆதரவு தேதி எல்லையில் முழு நட்சத்திர மாற்று நேரம் கிடைக்காததால் தியாஜ்யம் கணிக்க இயலாது.';

/**
 * Resolve true prior-start and following-end timestamps for every nakshatra
 * segment overlapping [rise, nextRise], using the chosen method's canonical
 * transitions. Never fabricates +/-2 day boundaries at supported edge dates.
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

  const spans: FullNakshatraSpan[] = [];
  let curStart: number | null = null;
  let curIdx = earliestInitial ?? 0;

  for (const ev of events) {
    if (curStart === null) {
      // Segment before the very first observed event has no verified start transition.
      if (ev.at > rise) {
        spans.push({
          nakshatraIndex0: curIdx,
          start: null,
          end: ev.at,
          unavailableReasonTa: EDGE_UNAVAILABLE_TA,
        });
      }
      curStart = ev.at;
    } else if (ev.at > curStart) {
      if (ev.at > rise && curStart < nextRise) {
        spans.push({ nakshatraIndex0: curIdx, start: curStart, end: ev.at });
      }
      curStart = ev.at;
    }
    curIdx = ev.index;
  }

  // Trailing segment after the last observed event has no verified end transition.
  if (curStart === null) {
    spans.push({
      nakshatraIndex0: curIdx,
      start: null,
      end: null,
      unavailableReasonTa: EDGE_UNAVAILABLE_TA,
    });
  } else if (curStart < nextRise) {
    spans.push({
      nakshatraIndex0: curIdx,
      start: curStart,
      end: null,
      unavailableReasonTa: EDGE_UNAVAILABLE_TA,
    });
  }

  return spans;
}

/**
 * Resolve previous local day's sunset using the exact active method & horizon.
 * Returns null strictly at the lower supported boundary instead of fabricating a timestamp.
 */
export function resolvePreviousSunset(
  iso: string,
  place: Place,
  method: 'drik' | 'vakya',
  horizonMode: HorizonMode,
): number | null {
  const prevIso = Temporal.PlainDate.from(iso).subtract({ days: 1 }).toString();
  const minIso = method === 'vakya' ? VAKYA_MIN : MIN;
  if (prevIso < minIso) return null;
  return method === 'vakya'
    ? vakyaDailyCalendar(prevIso, place).set
    : solarLunarTimes(prevIso, place, horizonMode).set;
}
