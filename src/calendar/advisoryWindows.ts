import { NAKSHATRAS } from '../data/astroEngine';

// ---------------------------------------------------------------------------
// 1. Brahma Muhurtham
// Source: https://navapanchangam.com/learn/muhurthams/brahma-muhurtham
// ---------------------------------------------------------------------------
export const BRAHMA_SOURCE_URL =
  'https://navapanchangam.com/learn/muhurthams/brahma-muhurtham';

export interface BrahmaMuhurtham {
  available: boolean;
  start: number | null;
  end: number | null;
  fixedStart: number | null;
  fixedEnd: number | null;
  nightDurationMinutes: number | null;
  noteTa: string | null;
  sourceUrl: string;
}

export function computeBrahmaMuhurtham(prevSet: number | null, rise: number): BrahmaMuhurtham {
  if (prevSet === null) {
    return {
      available: false,
      start: null,
      end: null,
      fixedStart: rise - 96 * 60000,
      fixedEnd: rise - 48 * 60000,
      nightDurationMinutes: null,
      noteTa: 'முந்தைய நாள் சூரிய மறைவு ஆதரவு எல்லையைத் தாண்டியுள்ளதால் 14/15 பகுதி கணிக்க இயலாது.',
      sourceUrl: BRAHMA_SOURCE_URL,
    };
  }
  const nightMs = rise - prevSet;
  return {
    available: true,
    start: rise - (2 * nightMs) / 15,
    end: rise - nightMs / 15,
    fixedStart: rise - 96 * 60000,
    fixedEnd: rise - 48 * 60000,
    nightDurationMinutes: Math.round(nightMs / 60000),
    noteTa: null,
    sourceUrl: BRAHMA_SOURCE_URL,
  };
}

// ---------------------------------------------------------------------------
// 2. Abhijit Muhurtham
// Source: https://navapanchangam.com/learn/muhurthams/abhijit-muhurtham
// ---------------------------------------------------------------------------
export const ABHIJIT_SOURCE_URL =
  'https://navapanchangam.com/learn/muhurthams/abhijit-muhurtham';

export interface AbhijitMuhurtham {
  available: boolean;
  start: number;
  end: number;
  overlapsRahu: boolean;
  rahuOverlapStart: number | null;
  rahuOverlapEnd: number | null;
  noteTa: string | null;
  sourceUrl: string;
}

export function computeAbhijitMuhurtham(
  weekday0: number,
  rise: number,
  set: number,
  rahu?: { start: number; end: number },
): AbhijitMuhurtham {
  const dayMs = set - rise;
  const start = rise + (7 * dayMs) / 15;
  const end = rise + (8 * dayMs) / 15;

  if (weekday0 === 3) {
    return {
      available: false,
      start,
      end,
      overlapsRahu: false,
      rahuOverlapStart: null,
      rahuOverlapEnd: null,
      noteTa: 'புதன்கிழமை அபிஜித் முகூர்த்தம் பாரம்பரியமாக விலக்கப்படுகிறது.',
      sourceUrl: ABHIJIT_SOURCE_URL,
    };
  }

  let overlapsRahu = false;
  let rahuOverlapStart: number | null = null;
  let rahuOverlapEnd: number | null = null;
  let noteTa: string | null = null;

  if (rahu) {
    const ovS = Math.max(start, rahu.start);
    const ovE = Math.min(end, rahu.end);
    if (ovE > ovS) {
      overlapsRahu = true;
      rahuOverlapStart = ovS;
      rahuOverlapEnd = ovE;
      noteTa =
        weekday0 === 5
          ? 'வெள்ளிக்கிழமை ராகு காலத்துடன் மோதுகிறது (பாரம்பரிய எச்சரிக்கை).'
          : 'ராகு காலத்துடன் பகுதி மோதல் உள்ளது.';
    }
  }

  return {
    available: true,
    start,
    end,
    overlapsRahu,
    rahuOverlapStart,
    rahuOverlapEnd,
    noteTa,
    sourceUrl: ABHIJIT_SOURCE_URL,
  };
}

// ---------------------------------------------------------------------------
// 3. Durmuhurtham (Telugu / South Indian almanac convention)
// Source: https://thetelugucalendar.com/durmuhurtham/
// ---------------------------------------------------------------------------
export const DURMUHURTHAM_SOURCE_URL = 'https://thetelugucalendar.com/durmuhurtham/';
export const DURMUHURTHAM_CONVENTION_TA =
  'தெலுங்கு / தென்னிந்திய பஞ்சாங்க மரபு (அனைத்துப் பதிப்புகளுக்கும் பொதுவானது அல்ல).';

export const DURMUHURTHAM_DAY_INDICES: readonly (readonly number[])[] = [
  [14],    // Sun
  [9, 12], // Mon
  [4],     // Tue (+ night 7th)
  [8],     // Wed
  [6, 12], // Thu
  [4, 9],  // Fri
  [1, 2],  // Sat
];

export const DURMUHURTHAM_NIGHT_INDICES: readonly (readonly number[])[] = [
  [],  // Sun
  [],  // Mon
  [7], // Tue night 7th
  [],  // Wed
  [],  // Thu
  [],  // Fri
  [],  // Sat
];

export interface DurmuhurthamSlot {
  period: 'day' | 'night';
  index1: number;
  start: number;
  end: number;
}

export function computeDurmuhurtham(
  weekday0: number,
  rise: number,
  set: number,
  nextRise: number,
): DurmuhurthamSlot[] {
  const wd = ((weekday0 % 7) + 7) % 7;
  const dayMs = set - rise;
  const nightMs = nextRise - set;
  const slots: DurmuhurthamSlot[] = [];

  for (const idx1 of DURMUHURTHAM_DAY_INDICES[wd]) {
    slots.push({
      period: 'day',
      index1: idx1,
      start: rise + ((idx1 - 1) * dayMs) / 15,
      end: rise + (idx1 * dayMs) / 15,
    });
  }
  for (const idx1 of DURMUHURTHAM_NIGHT_INDICES[wd]) {
    slots.push({
      period: 'night',
      index1: idx1,
      start: set + ((idx1 - 1) * nightMs) / 15,
      end: set + (idx1 * nightMs) / 15,
    });
  }
  return slots;
}

// ---------------------------------------------------------------------------
// 4. Star Thyajyam / Varjyam (Nava Panchangam convention)
// Source: https://navapanchangam.com/learn/muhurtha_rules/thyajyam-varjyam-in-depth
// ---------------------------------------------------------------------------
export const THYAJYAM_SOURCE_URL =
  'https://navapanchangam.com/learn/muhurtha_rules/thyajyam-varjyam-in-depth';
export const THYAJYAM_CONVENTION_TA =
  'நவ பஞ்சாங்க மரபு: 27 நட்சத்திரங்களுக்கும் கணிக்கப்படுகிறது (7 பாரம்பரிய விலக்குகள் உள்ள மரபுகளிலும் இங்கு அனைத்தும் காட்டப்படுகின்றன). மூலம்=56 (1917 காலப்பிரகாசிகா 20 எனவும் அச்சிடுகிறது), பூரட்டாதி=16 (மூல வேறுபாடு). இது அமிர்தாதி / அமிர்த காலத்திலிருந்து முற்றிலும் தனித்தது.';

// 1-based Ashwini(1)..Revati(27) offsets out of 60 parts (duration = 4/60)
export const THYAJYAM_OFFSETS: readonly number[] = [
  50, 24, 30, 40, 14, 21, 30, 20, 32,
  30, 20, 18, 21, 20, 14, 14, 10, 14,
  56, 24, 20, 10, 10, 18, 16, 24, 30,
];

export interface FullNakshatraSpan {
  nakshatraIndex0: number;
  start: number | null;
  end: number | null;
  unavailableReasonTa?: string;
}

export interface ThyajyamWindow {
  nakshatraIndex0: number;
  nakshatra1: number;
  nakshatraTamil: string;
  offsetGhatis: number;
  rawStart: number;
  rawEnd: number;
  displayStart: number;
  displayEnd: number;
  clipped: boolean;
  noteTa: string | null;
}

export function computeThyajyamWindows(
  rise: number,
  nextRise: number,
  fullSpans: readonly FullNakshatraSpan[],
): ThyajyamWindow[] {
  const out: ThyajyamWindow[] = [];
  for (const span of fullSpans) {
    // Never fabricate a nakshatra duration when start or end transition is outside supported range.
    if (span.start === null || span.end === null) continue;
    const dur = span.end - span.start;
    if (dur <= 0) continue;
    const nak0 = ((span.nakshatraIndex0 % 27) + 27) % 27;
    const nak1 = nak0 + 1;
    const offset = THYAJYAM_OFFSETS[nak0];
    const rawStart = span.start + (dur * offset) / 60;
    const rawEnd = span.start + (dur * (offset + 4)) / 60;
    if (rawEnd > rise && rawStart < nextRise) {
      let noteTa: string | null = null;
      if (nak1 === 19) {
        noteTa = 'மூலம் = 56 (நவ பஞ்சாங்கத் தேர்வு; 1917 காலப்பிரகாசிகா 20 எனவும் அச்சிடுகிறது).';
      } else if (nak1 === 25) {
        noteTa = 'பூரட்டாதி = 16 (மூல அட்டவணை வேறுபாடு குறிப்பு).';
      }
      out.push({
        nakshatraIndex0: nak0,
        nakshatra1: nak1,
        nakshatraTamil: NAKSHATRAS[nak0],
        offsetGhatis: offset,
        rawStart,
        rawEnd,
        displayStart: Math.max(rawStart, rise),
        displayEnd: Math.min(rawEnd, nextRise),
        clipped: rawStart < rise || rawEnd > nextRise,
        noteTa,
      });
    }
  }
  return out.sort((a, b) => a.rawStart - b.rawStart);
}

// ---------------------------------------------------------------------------
// 5. Kari Naal (34-day Tamil solar month/day Varushadi list)
// Source: https://myiyer.com/kari-naal/
// ---------------------------------------------------------------------------
export const KARI_NAAL_SOURCE_URL = 'https://myiyer.com/kari-naal/';

// Indexed by Tamil month 0=Chithirai .. 11=Panguni
export const KARI_NAAL_DAYS_BY_MONTH: readonly (readonly number[])[] = [
  [6, 15],            // Chithirai
  [7, 16, 17],        // Vaikasi
  [1, 6],             // Aani
  [2, 10, 20],        // Aadi
  [2, 9, 28],         // Aavani
  [16, 29],           // Purattasi
  [6, 20],            // Aippasi (20 has Varushadi variant)
  [1, 10, 17],        // Karthigai
  [6, 9, 11],         // Margazhi
  [1, 2, 3, 11, 17],  // Thai
  [15, 16, 17],       // Masi
  [6, 15, 19],        // Panguni
];

export interface KariNaalInfo {
  isKariNaal: boolean;
  monthIndex: number;
  day: number;
  hasVariantNote: boolean;
  variantNoteTa: string | null;
  sourceUrl: string;
}

export function evaluateKariNaal(monthIndex: number, day: number): KariNaalInfo {
  const m = ((monthIndex % 12) + 12) % 12;
  const isKari = KARI_NAAL_DAYS_BY_MONTH[m].includes(day);
  const isAippasi20 = m === 6 && day === 20;
  return {
    isKariNaal: isKari,
    monthIndex: m,
    day,
    hasVariantNote: isAippasi20,
    variantNoteTa: isAippasi20
      ? 'வருஷாதி மரபு மாறுபாடு: சில பஞ்சாங்கங்களில் ஐப்பசி 20 வேறுபடலாம்.'
      : null,
    sourceUrl: KARI_NAAL_SOURCE_URL,
  };
}

export const ADVISORY_FAITH_DISCLAIMER_TA =
  'இவை பாரம்பரிய நம்பிக்கை அடிப்படையிலான குறிப்புகள் மட்டுமே. அவசியமான மருத்துவ, சட்ட அல்லது நிதி சார்ந்த நடவடிக்கைகளை ஒருபோதும் தாமதப்படுத்த வேண்டாம்.';
