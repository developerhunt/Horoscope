import { Temporal } from '@js-temporal/polyfill';
import datasetJson from '../../backend/tamil_panchapakshi/data/panchapakshi-agastya-1879.json';
import { dailyCalendar, places, type Place } from '../calendar/panchangam';
import { solarLunarTimes } from '../calendar/solarLunar';
import { vakyaDailyCalendar } from '../calendar/vakya';
import { NAKSHATRAS } from '../data/astroEngine';

export type BirdKey = 'vulture' | 'owl' | 'crow' | 'cock' | 'peacock';
export type ActivityKey = 'eat' | 'walk' | 'rule' | 'sleep' | 'die';
export type PakshaPhase = 'waxing' | 'waning';
export type PhaseOverride = 'auto' | PakshaPhase;
export type PanchangamMethod = 'drik' | 'vakya';

export interface BirthStarGroup {
  from: number;
  to: number;
  bird: BirdKey;
}

export interface JamamSlot {
  index: number;
  startMs: number;
  endMs: number;
  activities: Record<BirdKey, ActivityKey>;
  selectedActivity: ActivityKey;
}

export interface PanchapakshiSchedule {
  schemaVersion: number;
  id: string;
  phase: PakshaPhase;
  phaseLabelTa: string;
  weekday: number;
  weekdayLabelTa: string;
  riseMs: number;
  setMs: number;
  nextRiseMs: number;
  selectedBird: BirdKey;
  selectedBirdLabelTa: string;
  selectedStarIndex1: number | null;
  paduBird: BirdKey;
  paduBirdLabelTa: string;
  birdOrder: readonly BirdKey[];
  birdLabels: Record<BirdKey, string>;
  activityLabels: Record<ActivityKey, string>;
  dayJamams: JamamSlot[];
  nightJamams: JamamSlot[];
  source: typeof datasetJson.source;
  scope: string;
  validation: typeof datasetJson.validation;
}

export interface DailyPanchapakshiResult extends PanchapakshiSchedule {
  iso: string;
  placeName: string;
  zone: string;
  method: PanchangamMethod;
  derivedPhase: PakshaPhase;
  phaseOverridden: boolean;
  sunriseTithiIndex0: number;
  sunriseBasisLabelTa: string;
}

interface RawDataset {
  schemaVersion: number;
  id: string;
  source: typeof datasetJson.source;
  scope: string;
  birdLabels: Record<BirdKey, string>;
  activityLabels: Record<ActivityKey, string>;
  birthStarGroups: BirthStarGroup[];
  nameVowelWaxing: Record<string, BirdKey>;
  paduBirdByWeekday: Record<PakshaPhase, BirdKey[]>;
  weekdayConvention: string;
  timeConvention: string;
  schedule: Record<
    'waxingDay' | 'waxingNight' | 'waningDay' | 'waningNight',
    Array<{ weekday: number; jamam: Array<Record<BirdKey, ActivityKey>> }>
  >;
  validation: typeof datasetJson.validation;
}

const DATA = datasetJson as RawDataset;

export const BIRDS: readonly BirdKey[] = ['vulture', 'owl', 'crow', 'cock', 'peacock'];
export const ACTIVITIES: readonly ActivityKey[] = ['eat', 'walk', 'rule', 'sleep', 'die'];
export const WEEKDAY_LABELS_TA: readonly string[] = [
  'ஞாயிறு',
  'திங்கள்',
  'செவ்வாய்',
  'புதன்',
  'வியாழன்',
  'வெள்ளி',
  'சனி',
];
export const PHASE_LABELS_TA: Record<PakshaPhase, string> = {
  waxing: 'வளர்பிறை (சுக்ல பக்ஷம்)',
  waning: 'தேய்பிறை (கிருஷ்ண பக்ஷம்)',
};

export const PANCHAPAKSHI_META = {
  schemaVersion: DATA.schemaVersion,
  id: DATA.id,
  source: DATA.source,
  scope: DATA.scope,
  birdOrder: BIRDS,
  activityOrder: ACTIVITIES,
  birdLabels: DATA.birdLabels,
  activityLabels: DATA.activityLabels,
  birthStarGroups: DATA.birthStarGroups,
  nameVowelWaxing: DATA.nameVowelWaxing,
  paduBirdByWeekday: DATA.paduBirdByWeekday,
  weekdayConvention: DATA.weekdayConvention,
  timeConvention: DATA.timeConvention,
  validation: DATA.validation,
  nakshatras: NAKSHATRAS,
  places,
};

export function derivePhaseFromTithi(tithiIndex0: number): PakshaPhase {
  if (!Number.isInteger(tithiIndex0) || tithiIndex0 < 0 || tithiIndex0 > 29) {
    throw new RangeError('tithiIndex0 must be an integer between 0 and 29.');
  }
  return tithiIndex0 < 15 ? 'waxing' : 'waning';
}

export function birdForStarIndex(starIndex1: number): BirdKey {
  if (!Number.isInteger(starIndex1) || starIndex1 < 1 || starIndex1 > 27) {
    throw new RangeError('starIndex1 must be an integer between 1 and 27.');
  }
  const group = DATA.birthStarGroups.find((g) => starIndex1 >= g.from && starIndex1 <= g.to);
  if (!group) {
    throw new RangeError(`No birth-star group found for star index ${starIndex1}.`);
  }
  return group.bird;
}

export function getPaduBird(phase: PakshaPhase, weekday: number): BirdKey {
  if (phase !== 'waxing' && phase !== 'waning') {
    throw new RangeError("phase must be 'waxing' or 'waning'.");
  }
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
    throw new RangeError('weekday must be an integer between 0 (Sun) and 6 (Sat).');
  }
  return DATA.paduBirdByWeekday[phase][weekday];
}

export function computeEqualSpans(
  startMs: number,
  endMs: number,
  count = 5,
): Array<{ index: number; startMs: number; endMs: number }> {
  const s = Math.trunc(startMs);
  const e = Math.trunc(endMs);
  if (e <= s) {
    throw new RangeError('Span endMs must be strictly greater than startMs.');
  }
  const dur = e - s;
  const bounds: number[] = [];
  for (let i = 0; i <= count; i++) {
    bounds.push(s + Math.floor((dur * i) / count));
  }
  bounds[count] = e;
  return Array.from({ length: count }, (_, i) => ({
    index: i + 1,
    startMs: bounds[i],
    endMs: bounds[i + 1],
  }));
}

function buildHalfJamams(
  rows: Array<Record<BirdKey, ActivityKey>>,
  startMs: number,
  endMs: number,
  selectedBird: BirdKey,
): JamamSlot[] {
  const spans = computeEqualSpans(startMs, endMs, 5);
  return spans.map((span, idx) => {
    const activities = BIRDS.reduce(
      (acc, bird) => {
        acc[bird] = rows[idx][bird];
        return acc;
      },
      {} as Record<BirdKey, ActivityKey>,
    );
    return {
      index: span.index,
      startMs: span.startMs,
      endMs: span.endMs,
      activities,
      selectedActivity: activities[selectedBird],
    };
  });
}

export function getPanchapakshiSchedule(params: {
  phase: PakshaPhase;
  weekday: number;
  riseMs: number;
  setMs: number;
  nextRiseMs: number;
  bird?: BirdKey | null;
  starIndex1?: number | null;
}): PanchapakshiSchedule {
  const { phase, weekday, riseMs, setMs, nextRiseMs, bird = null, starIndex1 = null } = params;
  if (phase !== 'waxing' && phase !== 'waning') {
    throw new RangeError("phase must be 'waxing' or 'waning'.");
  }
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
    throw new RangeError('weekday must be an integer between 0 (Sun) and 6 (Sat).');
  }
  const rMs = Math.trunc(riseMs);
  const sMs = Math.trunc(setMs);
  const nMs = Math.trunc(nextRiseMs);
  if (!(rMs < sMs && sMs < nMs)) {
    throw new RangeError('Expected strictly increasing riseMs < setMs < nextRiseMs.');
  }

  let selectedBird: BirdKey = 'vulture';
  let resolvedStar: number | null = null;
  if (starIndex1 !== null && starIndex1 !== undefined) {
    selectedBird = birdForStarIndex(starIndex1);
    resolvedStar = starIndex1;
  } else if (bird !== null && bird !== undefined) {
    if (!BIRDS.includes(bird)) {
      throw new RangeError(`Invalid bird key: ${bird}`);
    }
    selectedBird = bird;
  }

  const dayKey = phase === 'waxing' ? 'waxingDay' : 'waningDay';
  const nightKey = phase === 'waxing' ? 'waxingNight' : 'waningNight';
  const dayEntry = DATA.schedule[dayKey].find((row) => row.weekday === weekday);
  const nightEntry = DATA.schedule[nightKey].find((row) => row.weekday === weekday);
  if (!dayEntry || !nightEntry) {
    throw new RangeError(`Missing schedule rows for weekday ${weekday}.`);
  }

  const paduBird = getPaduBird(phase, weekday);
  return {
    schemaVersion: DATA.schemaVersion,
    id: DATA.id,
    phase,
    phaseLabelTa: PHASE_LABELS_TA[phase],
    weekday,
    weekdayLabelTa: WEEKDAY_LABELS_TA[weekday],
    riseMs: rMs,
    setMs: sMs,
    nextRiseMs: nMs,
    selectedBird,
    selectedBirdLabelTa: DATA.birdLabels[selectedBird],
    selectedStarIndex1: resolvedStar,
    paduBird,
    paduBirdLabelTa: DATA.birdLabels[paduBird],
    birdOrder: BIRDS,
    birdLabels: DATA.birdLabels,
    activityLabels: DATA.activityLabels,
    dayJamams: buildHalfJamams(dayEntry.jamam, rMs, sMs, selectedBird),
    nightJamams: buildHalfJamams(nightEntry.jamam, sMs, nMs, selectedBird),
    source: DATA.source,
    scope: DATA.scope,
    validation: DATA.validation,
  };
}

export function computeDailyPanchapakshi(params: {
  iso: string;
  place: Place;
  method: PanchangamMethod;
  phaseOverride?: PhaseOverride;
  bird?: BirdKey | null;
  starIndex1?: number | null;
}): DailyPanchapakshiResult {
  const { iso, place, method, phaseOverride = 'auto', bird = null, starIndex1 = null } = params;
  const plainDate = Temporal.PlainDate.from(iso);
  const weekday = plainDate.dayOfWeek % 7;

  let riseMs: number;
  let setMs: number;
  let nextRiseMs: number;
  let sunriseTithiIndex0: number;
  let sunriseBasisLabelTa: string;

  if (method === 'vakya') {
    const vak = vakyaDailyCalendar(iso, place);
    riseMs = vak.rise;
    setMs = vak.set;
    nextRiseMs = vak.next;
    sunriseTithiIndex0 = vak.initial[0];
    sunriseBasisLabelTa = 'வாக்கிய முறை (உள்ளூர் உதயம்/அஸ்தமனம் + உதய திதி)';
  } else {
    const dc = dailyCalendar(iso, place);
    const sl = solarLunarTimes(iso, place, 'apparent');
    riseMs = sl.rise;
    setMs = sl.set;
    nextRiseMs = sl.nextRise;
    sunriseTithiIndex0 = dc.initial[0];
    sunriseBasisLabelTa =
      sl.mode === 'apparent'
        ? 'திருக்கணிதம் (தோற்ற உதயம்/அஸ்தமனம் + உதய திதி)'
        : 'திருக்கணிதம் (வடிவியல் மைய உதயம்/அஸ்தமனம் — உயர் அட்சரேகை)';
  }

  const derivedPhase = derivePhaseFromTithi(sunriseTithiIndex0);
  const phase: PakshaPhase = phaseOverride === 'auto' ? derivedPhase : phaseOverride;
  const schedule = getPanchapakshiSchedule({
    phase,
    weekday,
    riseMs,
    setMs,
    nextRiseMs,
    bird,
    starIndex1,
  });

  return {
    ...schedule,
    iso,
    placeName: place.name,
    zone: place.zone,
    method,
    derivedPhase,
    phaseOverridden: phaseOverride !== 'auto',
    sunriseTithiIndex0,
    sunriseBasisLabelTa,
  };
}

export function formatTimeInZone(ms: number, zone: string, baseIso: string): string {
  const zdt = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone);
  const hh = String(zdt.hour).padStart(2, '0');
  const mm = String(zdt.minute).padStart(2, '0');
  const base = Temporal.PlainDate.from(baseIso);
  const diffDays = base.until(zdt.toPlainDate()).days;
  if (diffDays > 0) return `${hh}:${mm} (+${diffDays} நாள்)`;
  if (diffDays < 0) return `${hh}:${mm} (${diffDays} நாள்)`;
  return `${hh}:${mm}`;
}

export function formatSpanInZone(startMs: number, endMs: number, zone: string, baseIso: string): string {
  return `${formatTimeInZone(startMs, zone, baseIso)} – ${formatTimeInZone(endMs, zone, baseIso)}`;
}

export function getLocalTodayIso(zone: string): string {
  return Temporal.Now.zonedDateTimeISO(zone).toPlainDate().toString();
}
