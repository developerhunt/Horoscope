import { Temporal } from '@js-temporal/polyfill';
import { RASI_NAMES_TAMIL } from '../data/astroEngine';
import { dailyCalendar, Place } from './panchangam';
import {
  buildDayLimbTimeline,
  buildDayWindows,
  DayTimeWindow,
  evaluateDayObservances,
  HorizonMode,
  limbAt,
  LimbTimeline,
  ObservanceBadge,
  ObservanceKey,
  ObservanceKind,
  solarLunarTimes,
  SolarLunarTimes,
} from './solarLunar';

export {
  buildDayLimbTimeline,
  buildDayWindows,
  evaluateDayObservances,
  solarLunarTimes,
};
export type {
  DayTimeWindow,
  HorizonMode,
  ObservanceBadge,
  ObservanceKey,
  ObservanceKind,
  SolarLunarTimes,
};

// ---------------------------------------------------------------------------
// 1. Ayanam (Astronomical solar half-year from sidereal solar sign)
// ---------------------------------------------------------------------------
export interface AyanamInfo {
  key: 'uttarayana' | 'dakshinayana';
  labelTamil: string;
  labelEnglish: string;
}

/**
 * Thai (index 9) through Aani (index 2) => Uttarayana (Makaram..Mithunam).
 * Aadi (index 3) through Margazhi (index 8) => Dakshinayana (Kataka..Dhanusu).
 */
export function ayanamForMonth(tamilMonthIndex: number): AyanamInfo {
  const isUttar = tamilMonthIndex >= 9 || tamilMonthIndex <= 2;
  return isUttar
    ? { key: 'uttarayana', labelTamil: 'உத்தராயணம்', labelEnglish: 'Uttarayana' }
    : { key: 'dakshinayana', labelTamil: 'தக்ஷிணாயணம்', labelEnglish: 'Dakshinayana' };
}

// ---------------------------------------------------------------------------
// 2. Soolam & Pariharam (Traditional weekday travel direction table)
// ---------------------------------------------------------------------------
export interface SoolamInfo {
  direction: string;
  directionEnglish: string;
  remedy: string;
  remedyEnglish: string;
}

// Indexed by JS/Temporal Sunday=0 .. Saturday=6
const SOOLAM_TABLE: readonly SoolamInfo[] = [
  { direction: 'மேற்கு', directionEnglish: 'West', remedy: 'வெல்லம்', remedyEnglish: 'Jaggery' },
  { direction: 'கிழக்கு', directionEnglish: 'East', remedy: 'தயிர்', remedyEnglish: 'Curd' },
  { direction: 'வடக்கு', directionEnglish: 'North', remedy: 'பால்', remedyEnglish: 'Milk' },
  { direction: 'வடக்கு', directionEnglish: 'North', remedy: 'பால்', remedyEnglish: 'Milk' },
  { direction: 'தெற்கு', directionEnglish: 'South', remedy: 'நல்லெண்ணெய் / கடுகு', remedyEnglish: 'Sesame oil / Mustard' },
  { direction: 'மேற்கு', directionEnglish: 'West', remedy: 'வெல்லம்', remedyEnglish: 'Jaggery' },
  { direction: 'கிழக்கு', directionEnglish: 'East', remedy: 'தயிர் / எள்', remedyEnglish: 'Curd / Sesame' },
];

export function soolamForWeekday(sundayZeroWeekday: number): SoolamInfo {
  return SOOLAM_TABLE[((sundayZeroWeekday % 7) + 7) % 7];
}

// ---------------------------------------------------------------------------
// 3. Mel / Keel / Sama Nokku Naal (Classical 9+9+9 Nakshatra partition)
// ---------------------------------------------------------------------------
export interface NokkuInfo {
  key: 'mel' | 'keel' | 'sama';
  labelTamil: string;
  summaryTamil: string;
}

const MEL_NOKKU_STARS = new Set([3, 5, 7, 11, 20, 21, 22, 23, 25]);
const KEEL_NOKKU_STARS = new Set([1, 2, 8, 9, 10, 15, 18, 19, 24]);

export function nokkuForStar(starIndex: number): NokkuInfo {
  const s = ((starIndex % 27) + 27) % 27;
  if (MEL_NOKKU_STARS.has(s)) {
    return {
      key: 'mel',
      labelTamil: 'மேல் நோக்கு நாள்',
      summaryTamil: 'மேல்நோக்கிய பணிகள், கட்டுமானம், மரக்கன்று நடுதல் (பாரம்பரியக் குறிப்பு)',
    };
  }
  if (KEEL_NOKKU_STARS.has(s)) {
    return {
      key: 'keel',
      labelTamil: 'கீழ் நோக்கு நாள்',
      summaryTamil: 'கிணறு/ஆழ்துளை, பூமி தோண்டுதல், கிழங்கு பயிர் (பாரம்பரியக் குறிப்பு)',
    };
  }
  return {
    key: 'sama',
    labelTamil: 'சம நோக்கு நாள்',
    summaryTamil: 'வாகனம் வாங்குதல், சமதளப் பணி, உழவு (பாரம்பரியக் குறிப்பு)',
  };
}

// ---------------------------------------------------------------------------
// 4. Gowri Panchangam (Day & Night 8-part cycle from actual local rise/set)
// Verified against Drik Panchang (e.g., Fri Jan 1 2027 Day/Night sequence).
// ---------------------------------------------------------------------------
export type GowriNameKey =
  | 'uthi'
  | 'amirdham'
  | 'rogam'
  | 'labam'
  | 'dhanam'
  | 'sugam'
  | 'soram'
  | 'visham';

export interface GowriMeta {
  key: GowriNameKey;
  labelTamil: string;
  auspicious: boolean;
  noteTamil: string;
}

export const GOWRI_META: Record<GowriNameKey, GowriMeta> = {
  amirdham: { key: 'amirdham', labelTamil: 'அமிர்தம்', auspicious: true, noteTamil: 'மிகவும் சிறப்பு' },
  dhanam: { key: 'dhanam', labelTamil: 'தனம்', auspicious: true, noteTamil: 'செல்வ வளம்' },
  labam: { key: 'labam', labelTamil: 'லாபம்', auspicious: true, noteTamil: 'ஆதாயம்' },
  sugam: { key: 'sugam', labelTamil: 'சுகம்', auspicious: true, noteTamil: 'நலம் / அமைதி' },
  uthi: { key: 'uthi', labelTamil: 'உதி', auspicious: true, noteTamil: 'நல்ல தொடக்கம்' },
  rogam: { key: 'rogam', labelTamil: 'ரோகம்', auspicious: false, noteTamil: 'தவிர்க்கவும்' },
  soram: { key: 'soram', labelTamil: 'சோரம்', auspicious: false, noteTamil: 'தவிர்க்கவும்' },
  visham: { key: 'visham', labelTamil: 'விஷம்', auspicious: false, noteTamil: 'தவிர்க்கவும்' },
};

// Sunday (0) .. Saturday (6)
export const GOWRI_DAY_SEQUENCES: readonly (readonly GowriNameKey[])[] = [
  ['uthi', 'amirdham', 'rogam', 'labam', 'dhanam', 'sugam', 'soram', 'visham'], // Sun
  ['amirdham', 'visham', 'rogam', 'labam', 'dhanam', 'sugam', 'soram', 'uthi'], // Mon
  ['rogam', 'labam', 'dhanam', 'sugam', 'soram', 'uthi', 'visham', 'amirdham'], // Tue
  ['labam', 'dhanam', 'sugam', 'soram', 'visham', 'uthi', 'amirdham', 'rogam'], // Wed
  ['dhanam', 'sugam', 'soram', 'uthi', 'amirdham', 'visham', 'rogam', 'labam'], // Thu
  ['sugam', 'soram', 'uthi', 'visham', 'amirdham', 'rogam', 'labam', 'dhanam'], // Fri
  ['soram', 'uthi', 'visham', 'amirdham', 'rogam', 'labam', 'dhanam', 'sugam'], // Sat
];

export const GOWRI_NIGHT_SEQUENCES: readonly (readonly GowriNameKey[])[] = [
  ['dhanam', 'sugam', 'soram', 'visham', 'uthi', 'amirdham', 'rogam', 'labam'], // Sun Night
  ['sugam', 'soram', 'uthi', 'amirdham', 'visham', 'rogam', 'labam', 'dhanam'], // Mon Night
  ['soram', 'uthi', 'visham', 'amirdham', 'rogam', 'labam', 'dhanam', 'sugam'], // Tue Night
  ['uthi', 'amirdham', 'rogam', 'labam', 'dhanam', 'sugam', 'soram', 'visham'], // Wed Night
  ['amirdham', 'visham', 'rogam', 'labam', 'dhanam', 'sugam', 'soram', 'uthi'], // Thu Night
  ['rogam', 'labam', 'dhanam', 'sugam', 'soram', 'uthi', 'visham', 'amirdham'], // Fri Night
  ['labam', 'dhanam', 'sugam', 'soram', 'visham', 'uthi', 'amirdham', 'rogam'], // Sat Night
];

export interface GowriSlot {
  part: number; // 1..8
  key: GowriNameKey;
  labelTamil: string;
  noteTamil: string;
  auspicious: boolean;
  start: number;
  end: number;
  overlapsRahuOrYama: boolean;
  conflictName: string | null;
}

export interface TimeWindow {
  name: string;
  start: number;
  end: number;
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return Math.min(aEnd, bEnd) - Math.max(aStart, bStart) > 1000;
}

export function gowriSchedule(
  sundayZeroWeekday: number,
  rise: number,
  set: number,
  nextRise: number,
  avoidWindows: readonly TimeWindow[],
): {
  day: GowriSlot[];
  night: GowriSlot[];
  nallaNeram: GowriSlot[];
} {
  const wd = ((sundayZeroWeekday % 7) + 7) % 7;
  const build = (seq: readonly GowriNameKey[], startMs: number, endMs: number, checkAvoid: boolean): GowriSlot[] =>
    seq.map((key, idx) => {
      const slotStart = startMs + ((endMs - startMs) * idx) / 8;
      const slotEnd = startMs + ((endMs - startMs) * (idx + 1)) / 8;
      const meta = GOWRI_META[key];
      const conflict = checkAvoid
        ? avoidWindows.find((w) => overlaps(slotStart, slotEnd, w.start, w.end)) ?? null
        : null;
      return {
        part: idx + 1,
        key,
        labelTamil: meta.labelTamil,
        noteTamil: meta.noteTamil,
        auspicious: meta.auspicious,
        start: slotStart,
        end: slotEnd,
        overlapsRahuOrYama: conflict !== null,
        conflictName: conflict?.name ?? null,
      };
    });

  const day = build(GOWRI_DAY_SEQUENCES[wd], rise, set, true);
  const night = build(GOWRI_NIGHT_SEQUENCES[wd], set, nextRise, false);
  const nallaNeram = day.filter((s) => s.auspicious && !s.overlapsRahuOrYama);
  return { day, night, nallaNeram };
}

// ---------------------------------------------------------------------------
// 5. Planetary Horai (Chaldean 24-hour cycle from local rise/set/nextRise)
// ---------------------------------------------------------------------------
const CHALDEAN_ORDER = ['சனி', 'குரு', 'செவ்வாய்', 'சூரியன்', 'சுக்கிரன்', 'புதன்', 'சந்திரன்'] as const;
const WEEKDAY_HORA_START_INDEX = [3, 6, 2, 5, 1, 4, 0] as const; // Sun=சூரியன் .. Sat=சனி

export interface HoraSlot {
  hour: number; // 1..24
  period: 'day' | 'night';
  lord: string;
  start: number;
  end: number;
}

export function planetaryHorai(
  sundayZeroWeekday: number,
  rise: number,
  set: number,
  nextRise: number,
): HoraSlot[] {
  const wd = ((sundayZeroWeekday % 7) + 7) % 7;
  const startIdx = WEEKDAY_HORA_START_INDEX[wd];
  const slots: HoraSlot[] = [];
  for (let i = 0; i < 12; i++) {
    slots.push({
      hour: i + 1,
      period: 'day',
      lord: CHALDEAN_ORDER[(startIdx + i) % 7],
      start: rise + ((set - rise) * i) / 12,
      end: rise + ((set - rise) * (i + 1)) / 12,
    });
  }
  for (let i = 0; i < 12; i++) {
    slots.push({
      hour: i + 13,
      period: 'night',
      lord: CHALDEAN_ORDER[(startIdx + 12 + i) % 7],
      start: set + ((nextRise - set) * i) / 12,
      end: set + ((nextRise - set) * (i + 1)) / 12,
    });
  }
  return slots;
}

// ---------------------------------------------------------------------------
// 6. Chandrashtamam (Natal Rasi where transiting Moon occupies 8th sign)
// Derived directly from exact pada crossings (1 Rasi = 9 padas).
// ---------------------------------------------------------------------------
export interface ChandrashtamamWindow {
  moonSignIndex: number;
  moonSignTamil: string;
  affectedRasiIndex: number;
  affectedRasiTamil: string;
  start: number;
  end: number;
}

export function affectedRasiForMoonSign(moonSignIndex: number): number {
  return ((moonSignIndex - 7) % 12 + 12) % 12;
}

export function chandrashtamamWindows(
  rise: number,
  nextRise: number,
  initialPada: number,
  padaEvents: readonly { at: number; index: number }[],
): ChandrashtamamWindow[] {
  const segments: ChandrashtamamWindow[] = [];
  let currentSign = Math.floor(initialPada / 9) % 12;
  let segStart = rise;

  for (const ev of padaEvents) {
    const sign = Math.floor(ev.index / 9) % 12;
    if (sign !== currentSign) {
      const affected = affectedRasiForMoonSign(currentSign);
      segments.push({
        moonSignIndex: currentSign,
        moonSignTamil: RASI_NAMES_TAMIL[currentSign],
        affectedRasiIndex: affected,
        affectedRasiTamil: RASI_NAMES_TAMIL[affected],
        start: segStart,
        end: ev.at,
      });
      currentSign = sign;
      segStart = ev.at;
    }
  }
  const affected = affectedRasiForMoonSign(currentSign);
  segments.push({
    moonSignIndex: currentSign,
    moonSignTamil: RASI_NAMES_TAMIL[currentSign],
    affectedRasiIndex: affected,
    affectedRasiTamil: RASI_NAMES_TAMIL[affected],
    start: segStart,
    end: nextRise,
  });
  return segments;
}

/**
 * Computes Chandrashtamam segments over an arbitrary [rise, nextRise) interval
 * (including apparent-horizon sunrise starting a few minutes before geometric rise).
 */
export function chandrashtamamForTimeline(
  timeline: LimbTimeline,
  rise: number,
  nextRise: number,
): ChandrashtamamWindow[] {
  const initialPada = limbAt(timeline, rise);
  const eventsInWindow = timeline.events.filter((ev) => ev.at > rise && ev.at < nextRise);
  return chandrashtamamWindows(rise, nextRise, initialPada, eventsInWindow);
}

// ---------------------------------------------------------------------------
// 7. Grid Priority & Legend (Ritual / Festival / Solar markers ONLY —
//    astronomical-only notes like Dec 24 Pournami end or Dec 29 Krishna Sashti
//    never occupy compact Vratam grid badges).
// ---------------------------------------------------------------------------
export const GRID_SYMBOL_PRIORITY: readonly ObservanceKey[] = [
  'tamil_new_year',
  'thai_poosam',
  'arudra',
  'vaikunta_ekadashi',
  'amavasai',
  'pournami_vrat',
  'pradosham',
  'ekadashi',
  'skanda_sashti',
  'sankatahara_chaturthi',
  'vinayaka_chaturthi',
  'sivarathiri',
  'karthigai',
  'thiruvonam',
  'tamil_month_start',
  'gregorian_new_year',
];

export const OBSERVANCE_LEGEND: readonly { symbol: string; label: string }[] = [
  { symbol: '●', label: 'அமாவாசை' },
  { symbol: '○', label: 'பௌர்ணமி விரதம்' },
  { symbol: '◈', label: 'பிரதோஷம்' },
  { symbol: '✧', label: 'ஏகாதசி' },
  { symbol: '△', label: 'கந்த சஷ்டி' },
  { symbol: '◇', label: 'சதுர்த்தி' },
  { symbol: '☽', label: 'சிவராத்திரி' },
  { symbol: '✶', label: 'கார்த்திகை விரதம்' },
  { symbol: '✹', label: 'திருவோணம் விரதம்' },
  { symbol: '✺', label: 'ஆருத்ரா / தைப்பூசம்' },
  { symbol: '★', label: 'மாதப் பிறப்பு' },
  { symbol: '◆', label: 'ஆங்கிலப் புத்தாண்டு' },
];

export interface GridDaySummary {
  iso: string;
  tamilDay: number;
  tamilMonthIndex: number;
  badges: ObservanceBadge[];
  /** All distinct non-astro ritual/festival/solar/civil badges sorted by GRID_SYMBOL_PRIORITY. */
  ritualBadges: ObservanceBadge[];
  primaryBadge: ObservanceBadge | null;
}

export interface MonthEventEntry {
  iso: string;
  badge: ObservanceBadge;
}

function ritualPriorityRank(key: ObservanceKey): number {
  const idx = GRID_SYMBOL_PRIORITY.indexOf(key);
  return idx === -1 ? GRID_SYMBOL_PRIORITY.length : idx;
}

function orderDistinctRitualBadges(badges: readonly ObservanceBadge[]): ObservanceBadge[] {
  const seen = new Set<ObservanceKey>();
  const ritual: ObservanceBadge[] = [];
  for (const b of badges) {
    if (b.kind === 'astro' || seen.has(b.key)) continue;
    seen.add(b.key);
    ritual.push(b);
  }
  return ritual.sort((a, b) => ritualPriorityRank(a.key) - ritualPriorityRank(b.key));
}

export function formatDayGridAriaLabel(iso: string, ritualBadges: readonly ObservanceBadge[]): string {
  return ritualBadges.length > 0
    ? `${iso} ${ritualBadges.map((b) => b.labelTamil).join(', ')}`
    : iso;
}

export function formatDayGridTitle(ritualBadges: readonly ObservanceBadge[]): string | undefined {
  return ritualBadges.length > 0
    ? ritualBadges.map((b) => b.labelTamil).join(' · ')
    : undefined;
}

export function buildMonthEventList(
  monthSummaries: Record<string, GridDaySummary>,
): MonthEventEntry[] {
  const entries: MonthEventEntry[] = [];
  const sortedDays = Object.values(monthSummaries).sort((a, b) => a.iso.localeCompare(b.iso));
  for (const day of sortedDays) {
    const ritual = day.ritualBadges ?? orderDistinctRitualBadges(day.badges);
    for (const badge of ritual) {
      entries.push({ iso: day.iso, badge });
    }
  }
  return entries;
}

export function buildMonthGridSummaries(
  start: Temporal.PlainDate,
  end: Temporal.PlainDate,
  place: Place,
  minIso: string,
  maxIso: string,
): Record<string, GridDaySummary> {
  const result: Record<string, GridDaySummary> = {};
  const totalDays = start.until(end).days;
  for (let i = 0; i < totalDays; i++) {
    const d = start.add({ days: i });
    const iso = d.toString();
    if (iso < minIso || iso > maxIso) continue;
    const cal = dailyCalendar(iso, place);
    const badges = evaluateDayObservances(iso, place);
    const ritualBadges = orderDistinctRitualBadges(badges);
    result[iso] = {
      iso,
      tamilDay: cal.tamil.day,
      tamilMonthIndex: cal.tamil.index,
      badges,
      ritualBadges,
      primaryBadge: ritualBadges[0] ?? null,
    };
  }
  return result;
}
