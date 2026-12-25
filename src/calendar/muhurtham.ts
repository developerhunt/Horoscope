import { SunPosition } from 'astronomy-engine';
import { getLahiriAyanamsa, NAKSHATRAS } from '../data/astroEngine';
import { vakyaSunMoonAtMs } from './vakya';
import tnHolidaysData from '../../backend/tamil_calendar/data/tn_holidays_2026_2027.json';
import festivalsData from '../../backend/tamil_calendar/data/festivals_reference_2026_2027.json';

const DAY_MS = 86400000;
const wrap360 = (n: number) => ((n % 360) + 360) % 360;

// ---------------------------------------------------------------------------
// 1. Amirthadi Yogam (distinct from 27 Nitya Yogas)
// Source convention: https://navapanchangam.com/learn/muhurtha_rules/amrita-siddha-marana-yogas
// ---------------------------------------------------------------------------

export const AMIRTHADI_SOURCE_URL =
  'https://navapanchangam.com/learn/muhurtha_rules/amrita-siddha-marana-yogas';

export const AMIRTHADI_CONVENTION_NOTE_TA =
  'தமிழ் பஞ்சாங்க மரபு (Nava Panchangam அட்டவணை; அனைத்துப் பாம்புப் பதிப்புகளுக்கும் பொதுவானது என உரிமை கோரப்படவில்லை). இது 27 நித்ய யோகங்களிலிருந்து தனித்தது; பாரம்பரிய வகைப்பாடு மட்டுமே, தனிப்பட்ட பலன் கணிப்பு அல்ல.';

// Indexed by Sunday = 0 .. Saturday = 6; values are 1-based Ashwini(1)..Revati(27)
export const AMIRTHADI_AMRITHA_SETS: readonly (readonly number[])[] = [
  [12, 13, 19, 21, 22, 26, 27], // Sun
  [4, 5, 7, 15, 22],            // Mon
  [4, 12, 19, 26],              // Tue
  [3, 11, 12, 20, 21, 25],      // Wed
  [1, 7, 8, 10, 15],            // Thu
  [1, 13, 19, 27],              // Fri
  [3, 4, 10, 15, 24],           // Sat
];

export const AMIRTHADI_MARANA_SETS: readonly (readonly number[])[] = [
  [10, 16, 17, 18, 23],         // Sun
  [3, 10, 16, 21, 25],          // Mon
  [6, 16, 24, 25],              // Tue
  [1, 13, 19, 23, 27],          // Wed
  [3, 4, 5, 6, 12, 24],         // Thu
  [4, 8, 9, 10, 18, 22],        // Fri
  [9, 12, 13, 14, 25, 27],      // Sat
];

export type AmirthadiKey = 'amirtha' | 'siddha' | 'marana';

export const AMIRTHADI_LABELS_TA: Record<AmirthadiKey, string> = {
  amirtha: 'அமிர்த யோகம்',
  siddha: 'சித்த யோகம்',
  marana: 'மரண யோகம்',
};

export interface AmirthadiSegment {
  start: number;
  end: number;
  nakshatraIndex0: number;
  nakshatra1: number;
  nakshatraTamil: string;
  yogaKey: AmirthadiKey;
  labelTamil: string;
}

export function classifyAmirthadi(weekday0: number, nakshatra1: number): AmirthadiKey {
  const wd = ((weekday0 % 7) + 7) % 7;
  if (AMIRTHADI_AMRITHA_SETS[wd].includes(nakshatra1)) return 'amirtha';
  if (AMIRTHADI_MARANA_SETS[wd].includes(nakshatra1)) return 'marana';
  return 'siddha';
}

export function buildAmirthadiSegments(
  weekday0: number,
  rise: number,
  nextRise: number,
  initialNakshatra0: number,
  nakshatraEvents: readonly { at: number; index: number }[],
): AmirthadiSegment[] {
  const sorted = [...nakshatraEvents]
    .filter((e) => e.at > rise && e.at < nextRise)
    .sort((a, b) => a.at - b.at);

  const segments: AmirthadiSegment[] = [];
  let curStart = rise;
  let curNak0 = initialNakshatra0;

  for (const ev of sorted) {
    if (ev.at > curStart) {
      const nak1 = (curNak0 % 27) + 1;
      const key = classifyAmirthadi(weekday0, nak1);
      segments.push({
        start: curStart,
        end: ev.at,
        nakshatraIndex0: curNak0,
        nakshatra1: nak1,
        nakshatraTamil: NAKSHATRAS[curNak0 % 27],
        yogaKey: key,
        labelTamil: AMIRTHADI_LABELS_TA[key],
      });
    }
    curStart = ev.at;
    curNak0 = ev.index;
  }

  if (nextRise > curStart) {
    const nak1 = (curNak0 % 27) + 1;
    const key = classifyAmirthadi(weekday0, nak1);
    segments.push({
      start: curStart,
      end: nextRise,
      nakshatraIndex0: curNak0,
      nakshatra1: nak1,
      nakshatraTamil: NAKSHATRAS[curNak0 % 27],
      yogaKey: key,
      labelTamil: AMIRTHADI_LABELS_TA[key],
    });
  }

  return segments;
}

// ---------------------------------------------------------------------------
// 2. General Vivaha Candidate Windows (limited documented screen)
// Sources:
//   https://www.epanchang.com/Muhurtham-dates?year=2027
//   https://www.drikpanchang.com/shubh-dates/info/choosing-auspicious-marriage-date.html
// ---------------------------------------------------------------------------

export const VIVAHA_SOURCE_URL = 'https://www.epanchang.com/Muhurtham-dates?year=2027';
export const VIVAHA_REGIONAL_SOURCE_URL =
  'https://www.drikpanchang.com/shubh-dates/info/choosing-auspicious-marriage-date.html';

export const VIVAHA_NAKSHATRAS_1BASED: readonly number[] = [
  4, 5, 10, 12, 13, 15, 17, 19, 21, 26, 27,
];
export const VIVAHA_SOLAR_RASIS_1BASED: readonly number[] = [1, 2, 3, 8, 10, 11];
export const VIVAHA_EXCLUDED_TITHIS_IN_PAKSHA: readonly number[] = [4, 9, 14, 15];
export const VIVAHA_MIN_DURATION_MS = 48 * 60 * 1000;

export const VIVAHA_DISCLAIMER_TA =
  'இது ஆவணப்படுத்தப்பட்ட முதற்கட்டப் பொதுப் பஞ்சாங்க வடிகட்டி மட்டுமே (நட்சத்திரம், சூரிய ராசி, திதி, விஷ்டி கரணம், செவ்வாய்க்கிழமை, ராகு/எமகண்டம் விலக்கி குறைந்தபட்சம் 48 நிமிடம்). தனிப்பட்ட ஜாதகப் பொருத்தம், லக்ன சுத்தி, குரு/சுக்கிர அஸ்தமனம், குடும்ப/பிராந்திய மரபுகள் இதில் அடங்கவில்லை.';

export const isVishtiKarana = (karana60: number): boolean =>
  karana60 >= 1 && karana60 <= 56 && karana60 % 7 === 0;

export interface TimedIndexEvent {
  at: number;
  index: number;
}

export interface VivahaWindow {
  start: number;
  end: number;
  durationMinutes: number;
  paksha: 'valarpirai' | 'theipirai';
  pakshaLabelTamil: string;
}

export interface VivahaEvaluation {
  date: string;
  weekday: number;
  eligible: boolean;
  windows: VivahaWindow[];
  pakshaSummary: 'valarpirai' | 'theipirai' | 'both' | 'none';
  excludedReasons: string[];
  excludedReasonsTa: string[];
}

export interface VivahaInput {
  iso: string;
  weekday0: number;
  rise: number;
  set: number;
  rahu: { start: number; end: number };
  yama: { start: number; end: number };
  initialTithi0: number;
  tithiEvents: readonly TimedIndexEvent[];
  initialNakshatra0: number;
  nakshatraEvents: readonly TimedIndexEvent[];
  initialKarana0: number;
  karanaEvents: readonly TimedIndexEvent[];
  initialSolarSign0: number;
  solarSignEvents: readonly TimedIndexEvent[];
}

const EXCLUSION_REASON_TA: Record<string, string> = {
  tuesday: 'செவ்வாய்க்கிழமை விலக்கப்பட்டுள்ளது',
  solar_rasi: 'சூரிய ராசி தகுதியான பட்டியலில் இல்லை (மேஷம், ரிஷபம், மிதுனம், விருச்சிகம், மகரம், கும்பம்)',
  nakshatra: 'பகல் நட்சத்திரம் விவாஹப் பொதுத் தகுதிப் பட்டியலில் இல்லை',
  tithi: 'திதி 4 / 9 / 14 / 15 (பௌர்ணமி / அமாவாசை உட்பட) விலக்கப்பட்டுள்ளது',
  vishti_karana: 'பத்திரை (விஷ்டி) கரணம் விலக்கப்பட்டுள்ளது',
  rahu_yama: 'ராகு காலம் / எமகண்டம் விலக்கப்பட்டது',
  duration_under_48m: 'தொடர்ச்சியான தகுதியான நேரம் 48 நிமிடங்களுக்கும் குறைவு',
};

function stateAt(
  t: number,
  initial: number,
  events: readonly TimedIndexEvent[],
): number {
  let val = initial;
  for (const ev of events) {
    if (ev.at <= t) val = ev.index;
    else break;
  }
  return val;
}

export function evaluateVivahaCandidates(input: VivahaInput): VivahaEvaluation {
  const {
    iso,
    weekday0,
    rise,
    set,
    rahu,
    yama,
    initialTithi0,
    tithiEvents,
    initialNakshatra0,
    nakshatraEvents,
    initialKarana0,
    karanaEvents,
    initialSolarSign0,
    solarSignEvents,
  } = input;

  const sortedT = [...tithiEvents].sort((a, b) => a.at - b.at);
  const sortedN = [...nakshatraEvents].sort((a, b) => a.at - b.at);
  const sortedK = [...karanaEvents].sort((a, b) => a.at - b.at);
  const sortedS = [...solarSignEvents].sort((a, b) => a.at - b.at);

  const nakSet = new Set(VIVAHA_NAKSHATRAS_1BASED);
  const rasiSet = new Set(VIVAHA_SOLAR_RASIS_1BASED);
  const badTithiSet = new Set(VIVAHA_EXCLUDED_TITHIS_IN_PAKSHA);

  const breakSet = new Set<number>([rise, set]);
  const addBreak = (t: number) => {
    if (t > rise && t < set) breakSet.add(t);
  };
  for (const e of sortedT) addBreak(e.at);
  for (const e of sortedN) addBreak(e.at);
  for (const e of sortedK) addBreak(e.at);
  for (const e of sortedS) addBreak(e.at);
  addBreak(rahu.start);
  addBreak(rahu.end);
  addBreak(yama.start);
  addBreak(yama.end);

  const points = [...breakSet].sort((a, b) => a - b);
  const reasonsSeen = new Set<string>();
  const rawGood: { start: number; end: number; paksha: 'valarpirai' | 'theipirai' }[] = [];

  if (weekday0 === 2) {
    reasonsSeen.add('tuesday');
  }

  let anyPassedAstro = false;
  for (let i = 0; i < points.length - 1; i++) {
    const t0 = points[i];
    const t1 = points[i + 1];
    if (t1 <= t0) continue;

    const mid = (t0 + t1) / 2;
    const solarRasi1 = (stateAt(t0, initialSolarSign0, sortedS) % 12) + 1;
    const nak1 = (stateAt(t0, initialNakshatra0, sortedN) % 27) + 1;
    const tithi0 = stateAt(t0, initialTithi0, sortedT) % 30;
    const tithiInPaksha1 = (tithi0 % 15) + 1;
    const karana60 = stateAt(t0, initialKarana0, sortedK) % 60;

    const okWeekday = weekday0 !== 2;
    const okRasi = rasiSet.has(solarRasi1);
    const okNak = nakSet.has(nak1);
    const okTithi = !badTithiSet.has(tithiInPaksha1);
    const okKarana = !isVishtiKarana(karana60);
    const inRahu = mid >= rahu.start && mid < rahu.end;
    const inYama = mid >= yama.start && mid < yama.end;

    if (!okRasi) reasonsSeen.add('solar_rasi');
    if (!okNak) reasonsSeen.add('nakshatra');
    if (!okTithi) reasonsSeen.add('tithi');
    if (!okKarana) reasonsSeen.add('vishti_karana');
    if (inRahu || inYama) reasonsSeen.add('rahu_yama');

    if (okWeekday && okRasi && okNak && okTithi && okKarana) {
      anyPassedAstro = true;
      if (!inRahu && !inYama) {
        const paksha: 'valarpirai' | 'theipirai' = tithi0 < 15 ? 'valarpirai' : 'theipirai';
        const prev = rawGood[rawGood.length - 1];
        if (prev && prev.end === t0 && prev.paksha === paksha) {
          prev.end = t1;
        } else {
          rawGood.push({ start: t0, end: t1, paksha });
        }
      }
    }
  }

  const qualifying: VivahaWindow[] = rawGood
    .filter((seg) => seg.end - seg.start >= VIVAHA_MIN_DURATION_MS)
    .map((seg) => ({
      start: seg.start,
      end: seg.end,
      durationMinutes: Math.round((seg.end - seg.start) / 60000),
      paksha: seg.paksha,
      pakshaLabelTamil: seg.paksha === 'valarpirai' ? 'வளர்பிறை' : 'தேய்பிறை',
    }));

  if (qualifying.length === 0 && rawGood.length > 0 && anyPassedAstro) {
    reasonsSeen.add('duration_under_48m');
  }

  const hasValar = qualifying.some((w) => w.paksha === 'valarpirai');
  const hasThei = qualifying.some((w) => w.paksha === 'theipirai');
  const pakshaSummary =
    hasValar && hasThei ? 'both' : hasValar ? 'valarpirai' : hasThei ? 'theipirai' : 'none';

  // If Tuesday, list Tuesday first; if qualifying windows exist, keep excludedReasons empty for clarity
  const orderedReasons =
    qualifying.length > 0
      ? []
      : ['tuesday', 'solar_rasi', 'nakshatra', 'tithi', 'vishti_karana', 'rahu_yama', 'duration_under_48m'].filter(
          (k) => reasonsSeen.has(k),
        );

  return {
    date: iso,
    weekday: weekday0,
    eligible: qualifying.length > 0,
    windows: qualifying,
    pakshaSummary,
    excludedReasons: orderedReasons,
    excludedReasonsTa: orderedReasons.map((k) => EXCLUSION_REASON_TA[k]),
  };
}

// Piecewise solar sign helpers (leaves panchangam.ts and vakya.ts untouched)
export function getSolarSignAtMs(method: 'drik' | 'vakya', ms: number): number {
  if (method === 'vakya') {
    return Math.floor(vakyaSunMoonAtMs(ms).sunDeg / 30) % 12;
  }
  const aya = getLahiriAyanamsa(ms / DAY_MS + 2440587.5);
  return Math.floor(wrap360(SunPosition(new Date(ms)).elon - aya) / 30) % 12;
}

export function findSolarSignTransitions(
  method: 'drik' | 'vakya',
  start: number,
  end: number,
): { initial: number; events: TimedIndexEvent[] } {
  const initial = getSolarSignAtMs(method, start);
  const events: TimedIndexEvent[] = [];
  const after = getSolarSignAtMs(method, end);
  if (after === initial) return { initial, events };

  let lo = start;
  let hi = end;
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (getSolarSignAtMs(method, mid) === initial) lo = mid;
    else hi = mid;
  }
  events.push({ at: hi, index: after });
  return { initial, events };
}

// ---------------------------------------------------------------------------
// 3. Tamil Nadu Government Holidays (shared authoritative JSON dataset)
// ---------------------------------------------------------------------------

export interface TnHolidayEntry {
  date: string;
  id: string;
  nameTa: string;
  nameEn: string;
  scope: 'public' | 'bank_only' | 'govt_education_only';
  provisional?: boolean;
  goRef: string;
  compensatingWorkingDay?: string;
  noteTa?: string;
  sourceUrl?: string;
}

export interface TnHolidayYearResult {
  year: number;
  available: boolean;
  messageTa?: string;
  disclaimerTa: string;
  source?: { goRef: string; labelTa: string; url: string };
  holidays: TnHolidayEntry[];
  amendments: TnHolidayEntry[];
}

export const TN_HOLIDAYS_SUPPORTED_YEARS: readonly number[] = tnHolidaysData.supportedYears;
export const TN_HOLIDAYS_UNAVAILABLE_TA: string = tnHolidaysData.unavailableMessageTa;
export const TN_HOLIDAYS_DISCLAIMER_TA: string = tnHolidaysData.disclaimerTa;

export function getTnHolidaysForYear(year: number): TnHolidayYearResult {
  const yKey = String(year) as keyof typeof tnHolidaysData.years;
  const available = TN_HOLIDAYS_SUPPORTED_YEARS.includes(year);
  if (!available) {
    return {
      year,
      available: false,
      messageTa: tnHolidaysData.unavailableMessageTa,
      disclaimerTa: tnHolidaysData.disclaimerTa,
      holidays: [],
      amendments: [],
    };
  }
  const source = tnHolidaysData.sources[yKey];
  const holidays = (tnHolidaysData.years[yKey] ?? []) as TnHolidayEntry[];
  const amendments = ((tnHolidaysData.amendments as Record<string, TnHolidayEntry[]>)[yKey] ?? []);
  return {
    year,
    available: true,
    disclaimerTa: tnHolidaysData.disclaimerTa,
    source,
    holidays,
    amendments,
  };
}

export function getTnHolidaysForDate(iso: string): TnHolidayEntry[] {
  const year = Number(iso.slice(0, 4));
  const data = getTnHolidaysForYear(year);
  if (!data.available) return [];
  return [...data.holidays, ...data.amendments].filter((h) => h.date === iso);
}

export function getTnHolidaysForRange(startIso: string, endIso: string): TnHolidayEntry[] {
  const startY = Number(startIso.slice(0, 4));
  const endY = Number(endIso.slice(0, 4));
  const out: TnHolidayEntry[] = [];
  for (let y = startY; y <= endY; y++) {
    const data = getTnHolidaysForYear(y);
    if (!data.available) continue;
    for (const h of [...data.holidays, ...data.amendments]) {
      if (h.date >= startIso && h.date < endIso) out.push(h);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 4. Festival Reference List (Pambu-style Chennai published reference)
// ---------------------------------------------------------------------------

export interface FestivalReferenceEntry {
  date: string;
  id: string;
  nameTa: string;
  nameEn: string;
  category: string;
  tradition: string;
  civilDateNoteTa?: string;
  sourceLabelTa: string;
  sourceUrl: string;
}

export const FESTIVAL_REF_SUPPORTED_YEARS: readonly number[] = festivalsData.supportedYears;
export const FESTIVAL_REF_SOURCE_LABEL_TA: string = festivalsData.sourceLabelTa;
export const FESTIVAL_REF_SOURCE_URL: string = festivalsData.sourceUrl;
export const FESTIVAL_REF_DISCLAIMER_TA: string = festivalsData.disclaimerTa;

export function getFestivalReferencesForYear(year: number): {
  year: number;
  available: boolean;
  sourceLabelTa: string;
  sourceUrl: string;
  disclaimerTa: string;
  festivals: FestivalReferenceEntry[];
} {
  const yKey = String(year) as keyof typeof festivalsData.years;
  const available = FESTIVAL_REF_SUPPORTED_YEARS.includes(year);
  if (!available) {
    return {
      year,
      available: false,
      sourceLabelTa: festivalsData.sourceLabelTa,
      sourceUrl: festivalsData.sourceUrl,
      disclaimerTa: festivalsData.disclaimerTa,
      festivals: [],
    };
  }
  const rows = (festivalsData.years[yKey] ?? []).map((item) => ({
    ...item,
    sourceLabelTa: festivalsData.sourceLabelTa,
    sourceUrl: festivalsData.sourceUrl,
  })) as FestivalReferenceEntry[];
  return {
    year,
    available: true,
    sourceLabelTa: festivalsData.sourceLabelTa,
    sourceUrl: festivalsData.sourceUrl,
    disclaimerTa: festivalsData.disclaimerTa,
    festivals: rows,
  };
}

export function getFestivalReferencesForDate(iso: string): FestivalReferenceEntry[] {
  const year = Number(iso.slice(0, 4));
  const data = getFestivalReferencesForYear(year);
  if (!data.available) return [];
  return data.festivals.filter((f) => f.date === iso);
}

export function getFestivalReferencesForRange(
  startIso: string,
  endIso: string,
): FestivalReferenceEntry[] {
  const startY = Number(startIso.slice(0, 4));
  const endY = Number(endIso.slice(0, 4));
  const out: FestivalReferenceEntry[] = [];
  for (let y = startY; y <= endY; y++) {
    const data = getFestivalReferencesForYear(y);
    if (!data.available) continue;
    for (const f of data.festivals) {
      if (f.date >= startIso && f.date < endIso) out.push(f);
    }
  }
  return out;
}
