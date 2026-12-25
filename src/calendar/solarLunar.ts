import { Body, Observer, SearchRiseSet } from 'astronomy-engine';
import { Temporal } from '@js-temporal/polyfill';
import { dailyCalendar, Place } from './panchangam';

export type HorizonMode = 'apparent' | 'center';

export interface SolarLunarTimes {
  mode: HorizonMode;
  rise: number;
  set: number;
  nextRise: number;
  moonrise: number | null;
  moonset: number | null;
  /** Moonrise falling inside the Panchangam day [rise, nextRise), if any. */
  dayMoonrise: number | null;
}

export interface DayTimeWindow {
  name: string;
  start: number;
  end: number;
}

function localMidnightUtc(date: Temporal.PlainDate, zone: string): Date {
  return new Date(date.toZonedDateTime({ timeZone: zone, plainTime: '00:00' }).epochMilliseconds);
}

/**
 * Computes apparent upper-limb sunrise/sunset with standard atmospheric refraction
 * (-50 arcmin, via Astronomy Engine SearchRiseSet) plus moonrise/moonset.
 * Does NOT modify src/calendar/panchangam.ts or DE421/Mandi geometric-center fixtures.
 */
export function solarLunarTimes(
  iso: string,
  place: Place,
  mode: HorizonMode = 'apparent',
): SolarLunarTimes {
  const date = Temporal.PlainDate.from(iso);
  const obs = new Observer(place.lat, place.lon, 0);
  const midnight = localMidnightUtc(date, place.zone);
  const nextMidnight = localMidnightUtc(date.add({ days: 1 }), place.zone);
  const dayStartMs = midnight.getTime();
  const nextDayStartMs = nextMidnight.getTime();

  const moonriseToday = SearchRiseSet(Body.Moon, obs, +1, midnight, 1.2)?.date.getTime() ?? null;
  const moonriseNext = SearchRiseSet(Body.Moon, obs, +1, nextMidnight, 1.2)?.date.getTime() ?? null;
  const moonsetToday = SearchRiseSet(Body.Moon, obs, -1, midnight, 1.2)?.date.getTime() ?? null;

  const civilMoonrise =
    moonriseToday !== null && moonriseToday >= dayStartMs && moonriseToday < nextDayStartMs
      ? moonriseToday
      : null;
  const civilMoonset =
    moonsetToday !== null && moonsetToday >= dayStartMs && moonsetToday < nextDayStartMs
      ? moonsetToday
      : null;

  if (mode === 'center') {
    const geom = dailyCalendar(iso, place);
    const dayMoonrise = [moonriseToday, moonriseNext].find(
      (t) => t !== null && t >= geom.rise && t < geom.next,
    ) ?? null;
    return {
      mode,
      rise: geom.rise,
      set: geom.set,
      nextRise: geom.next,
      moonrise: civilMoonrise,
      moonset: civilMoonset,
      dayMoonrise,
    };
  }

  const rise = SearchRiseSet(Body.Sun, obs, +1, midnight, 1.2)?.date.getTime() ?? null;
  const set = SearchRiseSet(Body.Sun, obs, -1, midnight, 1.2)?.date.getTime() ?? null;
  const nextRise = SearchRiseSet(Body.Sun, obs, +1, nextMidnight, 1.2)?.date.getTime() ?? null;

  if (rise === null || set === null || nextRise === null || set <= rise || nextRise <= set) {
    // High-latitude fallback if apparent horizon crossing unavailable
    const geom = dailyCalendar(iso, place);
    return {
      mode: 'center',
      rise: geom.rise,
      set: geom.set,
      nextRise: geom.next,
      moonrise: civilMoonrise,
      moonset: civilMoonset,
      dayMoonrise: null,
    };
  }

  const dayMoonrise =
    [moonriseToday, moonriseNext].find(
      (t): t is number => t !== null && t >= rise && t < nextRise,
    ) ?? null;

  return {
    mode: 'apparent',
    rise,
    set,
    nextRise,
    moonrise: civilMoonrise,
    moonset: civilMoonset,
    dayMoonrise,
  };
}

/** Recompute Rahu Kalam, Yamagandam, and Kuligai from the active sunrise/sunset interval. */
export function buildDayWindows(
  sundayZeroWeekday: number,
  rise: number,
  set: number,
): DayTimeWindow[] {
  const wd = ((sundayZeroWeekday % 7) + 7) % 7;
  return [
    { name: 'ராகு காலம்', part: [8, 2, 7, 5, 6, 4, 3][wd] },
    { name: 'எமகண்டம்', part: [5, 4, 3, 2, 1, 7, 6][wd] },
    { name: 'குளிகை', part: [7, 6, 5, 4, 3, 2, 1][wd] },
  ].map(({ name, part }) => ({
    name,
    start: rise + ((set - rise) * (part - 1)) / 8,
    end: rise + ((set - rise) * part) / 8,
  }));
}

// ---------------------------------------------------------------------------
// Limb lookup helpers (combining prev/current/next day events cleanly for
// apparent sunrise windows that start ~3-4 min before geometric-center rise).
// ---------------------------------------------------------------------------
export interface LimbTimeline {
  initial: number;
  events: { at: number; index: number }[];
}

function buildTimeline(
  prev: ReturnType<typeof dailyCalendar>,
  cur: ReturnType<typeof dailyCalendar>,
  next: ReturnType<typeof dailyCalendar>,
  limbIdx: number,
): LimbTimeline {
  const events = [...prev.events[limbIdx], ...cur.events[limbIdx], ...next.events[limbIdx]].sort(
    (a, b) => a.at - b.at,
  );
  return { initial: prev.initial[limbIdx], events };
}

export function limbAt(timeline: LimbTimeline, atMs: number): number {
  let val = timeline.initial;
  for (const ev of timeline.events) {
    if (ev.at <= atMs) val = ev.index;
    else break;
  }
  return val;
}

export function limbOverlaps(
  timeline: LimbTimeline,
  targetIndex: number,
  winStart: number,
  winEnd: number,
): boolean {
  if (limbAt(timeline, winStart) === targetIndex) return true;
  return timeline.events.some(
    (ev) => ev.index === targetIndex && ev.at > winStart && ev.at < winEnd,
  );
}

function limbStartsIn(
  timeline: LimbTimeline,
  targetIndex: number,
  winStart: number,
  winEnd: number,
): boolean {
  return timeline.events.some(
    (ev) => ev.index === targetIndex && ev.at >= winStart && ev.at <= winEnd,
  );
}

function limbEndTimeIn(
  timeline: LimbTimeline,
  targetIndex: number,
  winStart: number,
  winEnd: number,
): number | null {
  for (let i = 0; i < timeline.events.length; i++) {
    const ev = timeline.events[i];
    if (ev.at <= winStart || ev.at > winEnd) continue;
    const prevVal = i === 0 ? timeline.initial : timeline.events[i - 1].index;
    if (prevVal === targetIndex) return ev.at;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Classical Ritual Day-Selection Rules (Dharmasindhu / Drik Panchang)
// Explicitly distinguishes Ritual Vratam/Festival days from Astronomical notes.
// ---------------------------------------------------------------------------
export type ObservanceKind = 'vrat' | 'festival' | 'solar' | 'civil' | 'astro';

export type ObservanceKey =
  | 'amavasai'
  | 'pournami_vrat'
  | 'pournami_astro'
  | 'pradosham'
  | 'ekadashi'
  | 'vaikunta_ekadashi'
  | 'skanda_sashti'
  | 'krishna_sashti_astro'
  | 'vinayaka_chaturthi'
  | 'sankatahara_chaturthi'
  | 'sivarathiri'
  | 'karthigai'
  | 'karthigai_astro'
  | 'thiruvonam'
  | 'thiruvonam_astro'
  | 'arudra'
  | 'thai_poosam'
  | 'ashtami_astro'
  | 'navami_astro'
  | 'tamil_month_start'
  | 'tamil_new_year'
  | 'gregorian_new_year';

export interface ObservanceBadge {
  key: ObservanceKey;
  labelTamil: string;
  symbol: string;
  kind: ObservanceKind;
  category: 'lunar' | 'star' | 'solar' | 'civil';
  ruleNoteTamil: string;
}

const PRADOSHA_WEEKDAY_NAMES = [
  'ரவிப் பிரதோஷம்',
  'சோம பிரதோஷம்',
  'பௌம பிரதோஷம்',
  'புத பிரதோஷம்',
  'குரு பிரதோஷம்',
  'சுக்கிர பிரதோஷம்',
  'சனிப் பிரதோஷம்',
] as const;

const MIN_ISO = '2000-01-01';
const MAX_ISO = '2049-12-31';

// Simple per-session cache to keep monthly grid scans instant
const calCache = new Map<string, ReturnType<typeof dailyCalendar>>();
const slCache = new Map<string, SolarLunarTimes>();

function getCachedCal(iso: string, place: Place): ReturnType<typeof dailyCalendar> {
  const key = `${iso}|${place.name}`;
  let v = calCache.get(key);
  if (!v) {
    v = dailyCalendar(iso, place);
    calCache.set(key, v);
  }
  return v;
}

function getCachedSL(iso: string, place: Place): SolarLunarTimes {
  const key = `${iso}|${place.name}`;
  let v = slCache.get(key);
  if (!v) {
    v = solarLunarTimes(iso, place, 'apparent');
    slCache.set(key, v);
  }
  return v;
}

/**
 * Builds a continuous prev+current+next limb timeline for `iso` so callers using
 * apparent-horizon sunrise (~3-4 min before geometric sunrise) never miss a boundary crossing.
 */
export function buildDayLimbTimeline(iso: string, place: Place, limbIdx: number): LimbTimeline {
  const date = Temporal.PlainDate.from(iso);
  const prevIso = date.subtract({ days: 1 }).toString();
  const nextIso = date.add({ days: 1 }).toString();
  const cur = getCachedCal(iso, place);
  const prev = prevIso >= MIN_ISO ? getCachedCal(prevIso, place) : cur;
  const next = nextIso <= MAX_ISO ? getCachedCal(nextIso, place) : cur;
  return buildTimeline(prev, cur, next, limbIdx);
}

function formatShortClock(ms: number, zone: string): string {
  return Temporal.Instant.fromEpochMilliseconds(ms)
    .toZonedDateTimeISO(zone)
    .toPlainTime()
    .toString({ smallestUnit: 'minute' });
}

export interface RitualCalendarInfo {
  tamil: {
    index: number;
    day: number;
  };
}

export interface DayRitualState {
  iso: string;
  sr: number;
  ss: number;
  nsr: number;
  madhyahna: number;
  madhyahnaStart: number;
  madhyahnaEnd: number;
  aparahna: number;
  pradoshaEnd: number;
  nishitaMid: number;
  dayMoonrise: number | null;
  tithiTL: LimbTimeline;
  starTL: LimbTimeline;
  tSR: number;
  tMadhya: number;
  tApara: number;
  tSS: number;
  tNishita: number;
  sSR: number;
  sMadhya: number;
  sSS: number;
  cal: RitualCalendarInfo;
}

export function makeRitualState(
  iso: string,
  cal: RitualCalendarInfo,
  sl: Pick<SolarLunarTimes, 'rise' | 'set' | 'nextRise' | 'dayMoonrise'>,
  tithiTL: LimbTimeline,
  starTL: LimbTimeline,
): DayRitualState {
  const dayLen = sl.set - sl.rise;
  const madhyahna = sl.rise + dayLen * 0.5;
  const madhyahnaStart = sl.rise + dayLen * 0.4; // 3rd fifth (Madhyahna Kala start)
  const madhyahnaEnd = sl.rise + dayLen * 0.6;   // 3rd fifth (Madhyahna Kala end)
  const aparahna = sl.rise + dayLen * 0.65;
  const pradoshaEnd = sl.set + 144 * 60000;
  const nishitaMid = (sl.set + sl.nextRise) / 2;
  return {
    iso,
    sr: sl.rise,
    ss: sl.set,
    nsr: sl.nextRise,
    madhyahna,
    madhyahnaStart,
    madhyahnaEnd,
    aparahna,
    pradoshaEnd,
    nishitaMid,
    dayMoonrise: sl.dayMoonrise,
    tithiTL,
    starTL,
    tSR: limbAt(tithiTL, sl.rise),
    tMadhya: limbAt(tithiTL, madhyahna),
    tApara: limbAt(tithiTL, aparahna),
    tSS: limbAt(tithiTL, sl.set),
    tNishita: limbAt(tithiTL, nishitaMid),
    sSR: limbAt(starTL, sl.rise),
    sMadhya: limbAt(starTL, madhyahna),
    sSS: limbAt(starTL, sl.set),
    cal,
  };
}

function loadRitualState(iso: string, place: Place): DayRitualState | null {
  if (iso < MIN_ISO || iso > MAX_ISO) return null;
  const date = Temporal.PlainDate.from(iso);
  const prevIso = date.subtract({ days: 1 }).toString();
  const nextIso = date.add({ days: 1 }).toString();
  const cur = getCachedCal(iso, place);
  const prev = prevIso >= MIN_ISO ? getCachedCal(prevIso, place) : cur;
  const next = nextIso <= MAX_ISO ? getCachedCal(nextIso, place) : cur;
  const sl = getCachedSL(iso, place);
  const tithiTL = buildTimeline(prev, cur, next, 0);
  const starTL = buildTimeline(prev, cur, next, 1);
  return makeRitualState(iso, cur, sl, tithiTL, starTL);
}

function isSkandaSashtiDay(
  state: DayRitualState,
  prevState: DayRitualState | null,
): { match: boolean; rule: string } {
  // Dharmasindhu: Shukla Panchami -> Shashthi conjunction during local daytime (rise..set)
  if (limbStartsIn(state.tithiTL, 5, state.sr, state.ss)) {
    return {
      match: true,
      rule: 'தர்மசிந்து விதி: பகல் நேரத்தில் வளர்பிறை பஞ்சமி–சஷ்டி சேர்க்கை',
    };
  }
  if (state.tSR === 5) {
    const prevHadDayConj =
      prevState !== null && limbStartsIn(prevState.tithiTL, 5, prevState.sr, prevState.ss);
    if (!prevHadDayConj) {
      return {
        match: true,
        rule: 'வளர்பிறை சஷ்டி சூரிய உதய வியாபினி',
      };
    }
  }
  return { match: false, rule: '' };
}

function isPradoshamDay(
  state: DayRitualState,
  prevState: DayRitualState | null,
): { paksha: 'shukla' | 'krishna' | null; rule: string } {
  const checkOverlap = (s: DayRitualState, t: number) =>
    limbOverlaps(s.tithiTL, t, s.ss, s.pradoshaEnd);

  for (const [idx, paksha] of [
    [12, 'shukla'],
    [27, 'krishna'],
  ] as const) {
    if (checkOverlap(state, idx)) {
      // Purva-viddha: when two consecutive evenings overlap Pradosha, first day wins
      if (prevState && checkOverlap(prevState, idx)) continue;
      return {
        paksha,
        rule: 'சூரிய மறைவு முதல் 2 மணி 24 நிமிடம் (பிரதோஷ காலம்) திரயோதசி வியாபினி',
      };
    }
  }
  return { paksha: null, rule: '' };
}

function isPournamiVratDay(
  state: DayRitualState,
  prevState: DayRitualState | null,
  nextState: DayRitualState | null,
): boolean {
  if (state.tSS === 14) {
    // When Pournami spans two consecutive sunsets (vriddhi, e.g. July 28-29 2026),
    // prefer the second day which also holds Pournami at sunrise and Madhyahna.
    if (nextState && nextState.tSS === 14 && nextState.tSR === 14) return false;
    return true;
  }
  if (state.tMadhya === 14) {
    return !(prevState && prevState.tSS === 14);
  }
  return false;
}

function isEkadashiDay(
  state: DayRitualState,
  prevState: DayRitualState | null,
  nextState: DayRitualState | null,
): { idx: 10 | 25 | null; rule: string; vaishnavaNote: boolean } {
  for (const idx of [10, 25] as const) {
    const dashami = idx - 1;
    const arunodaya = state.sr - 96 * 60000;
    const isDashamiViddha = limbAt(state.tithiTL, arunodaya) === dashami;

    // Smarta / general Tamil Panchangam:
    if (state.tSR === idx) {
      const todayEnd = limbEndTimeIn(state.tithiTL, idx, state.sr, state.nsr);
      const prevPicked =
        prevState !== null &&
        prevState.tMadhya === idx &&
        todayEnd !== null &&
        todayEnd - state.sr < 3 * 3600000;
      if (!prevPicked) {
        return {
          idx,
          rule: 'உதய வியாபினி ஏகாதசி (ஸ்மார்த்த முறை)',
          vaishnavaNote: isDashamiViddha,
        };
      }
    } else if (state.tMadhya === idx && nextState !== null) {
      if (nextState.tSR !== idx) {
        // Kshaya Ekadashi wholly inside this Panchangam day (never touches sunrise)
        return {
          idx,
          rule: 'க்ஷய ஏகாதசி (இரு உதயங்களுக்கு இடையில் முழுமையாக அமைவது)',
          vaishnavaNote: false,
        };
      }
      const nextEnd = limbEndTimeIn(nextState.tithiTL, idx, nextState.sr, nextState.nsr);
      if (nextEnd !== null && nextEnd - nextState.sr < 3 * 3600000) {
        return {
          idx,
          rule: 'ஸ்மார்த்த முறை: பெரும்பகுதி ஏகாதசி இன்று (வைணவ முறை மறுநாள் பார்க்கவும்)',
          vaishnavaNote: true,
        };
      }
    }
  }
  return { idx: null, rule: '', vaishnavaNote: false };
}

export type RitualStateLoader = (iso: string, place: Place) => DayRitualState | null;

/**
 * Evaluates both Ritual Vratam/Festival days and separate Astronomical Tithi/Star notes
 * using an arbitrary day-state provider (Drik apparent-horizon or Vakya true-horizon).
 */
export function evaluateDayObservancesWith(
  iso: string,
  place: Place,
  loadState: RitualStateLoader,
): ObservanceBadge[] {
  const state = loadState(iso, place);
  if (!state) return [];
  const d = Temporal.PlainDate.from(iso);
  const prevState = loadState(d.subtract({ days: 1 }).toString(), place);
  const nextState = loadState(d.add({ days: 1 }).toString(), place);

  const out: ObservanceBadge[] = [];
  const { cal } = state;

  // 1. Solar & civil markers
  if (cal.tamil.index === 0 && cal.tamil.day === 1) {
    out.push({
      key: 'tamil_new_year',
      labelTamil: 'தமிழ் புத்தாண்டு',
      symbol: '✦',
      kind: 'festival',
      category: 'solar',
      ruleNoteTamil: 'சித்திரை 1 (சூரியப் பெயர்ச்சி)',
    });
  } else if (cal.tamil.index === 9 && cal.tamil.day === 1) {
    out.push({
      key: 'tamil_month_start',
      labelTamil: 'தைப்பொங்கல் · தை 1',
      symbol: '★',
      kind: 'festival',
      category: 'solar',
      ruleNoteTamil: 'மகர சங்கராந்தி / தை மாதப் பிறப்பு',
    });
  } else if (cal.tamil.day === 1) {
    out.push({
      key: 'tamil_month_start',
      labelTamil: 'மாதப் பிறப்பு',
      symbol: '★',
      kind: 'solar',
      category: 'solar',
      ruleNoteTamil: 'தமிழ் மாத முதல் நாள் (சூரியப் பெயர்ச்சி)',
    });
  }

  if (d.month === 1 && d.day === 1) {
    out.push({
      key: 'gregorian_new_year',
      labelTamil: 'ஆங்கிலப் புத்தாண்டு',
      symbol: '◆',
      kind: 'civil',
      category: 'civil',
      ruleNoteTamil: 'ஜனவரி 1',
    });
  }

  // 2. Amavasai (Aparahna vyapini)
  if (state.tApara === 29) {
    out.push({
      key: 'amavasai',
      labelTamil: 'அமாவாசை',
      symbol: '●',
      kind: 'vrat',
      category: 'lunar',
      ruleNoteTamil: 'அபராஹ்ண (பிற்பகல்) வியாபினி அமாவாசை',
    });
  }

  // 3. Pournami Vratam vs Astronomical Pournami end note
  if (isPournamiVratDay(state, prevState, nextState)) {
    out.push({
      key: 'pournami_vrat',
      labelTamil: 'பௌர்ணமி விரதம்',
      symbol: '○',
      kind: 'vrat',
      category: 'lunar',
      ruleNoteTamil: 'மாலை / மத்யாஹ்ன வியாபினி பௌர்ணமி விரத நாள்',
    });
  } else if (state.tSR === 14) {
    const endMs = limbEndTimeIn(state.tithiTL, 14, state.sr, state.nsr);
    const endStr = endMs ? ` (${formatShortClock(endMs, place.zone)} வரை)` : '';
    out.push({
      key: 'pournami_astro',
      labelTamil: `பௌர்ணமி திதி${endStr}`,
      symbol: '○',
      kind: 'astro',
      category: 'lunar',
      ruleNoteTamil: 'உதயத்தில் உள்ள வானியல் பௌர்ணமி திதி (விரத நாள் முந்தைய தினம்)',
    });
  }

  // 4. Pradosham (Trayodashi overlapping Pradosha kaalam, purva-viddha)
  const pradosham = isPradoshamDay(state, prevState);
  if (pradosham.paksha !== null) {
    const wdName = PRADOSHA_WEEKDAY_NAMES[d.dayOfWeek % 7];
    out.push({
      key: 'pradosham',
      labelTamil: `${wdName} (${pradosham.paksha === 'shukla' ? 'வளர்பிறை' : 'தேய்பிறை'})`,
      symbol: '◈',
      kind: 'vrat',
      category: 'lunar',
      ruleNoteTamil: pradosham.rule,
    });
  }

  // 5. Ekadashi (Smarta + Vaikunta Ekadashi in Margazhi Shukla)
  const ekadashi = isEkadashiDay(state, prevState, nextState);
  if (ekadashi.idx !== null) {
    const isShukla = ekadashi.idx === 10;
    const isVaikunta = isShukla && cal.tamil.index === 8;
    const vaishnavaSuffix = ekadashi.vaishnavaNote
      ? ' · அருணோதய தசமி குறிப்பு (வைணவ முறை மாறுபடலாம்)'
      : '';
    out.push({
      key: isVaikunta ? 'vaikunta_ekadashi' : 'ekadashi',
      labelTamil: isVaikunta
        ? 'வைகுண்ட ஏகாதசி'
        : isShukla
          ? 'ஏகாதசி (வளர்பிறை)'
          : 'ஏகாதசி (தேய்பிறை)',
      symbol: '✧',
      kind: isVaikunta ? 'festival' : 'vrat',
      category: 'lunar',
      ruleNoteTamil: ekadashi.rule + vaishnavaSuffix,
    });
  }

  // 6. Skanda Sashti (Shukla ONLY, Dharmasindhu daytime conjunction rule)
  const skanda = isSkandaSashtiDay(state, prevState);
  if (skanda.match) {
    out.push({
      key: 'skanda_sashti',
      labelTamil: 'கந்த சஷ்டி விரதம்',
      symbol: '△',
      kind: 'vrat',
      category: 'lunar',
      ruleNoteTamil: skanda.rule,
    });
  } else if (state.tSR === 20) {
    out.push({
      key: 'krishna_sashti_astro',
      labelTamil: 'தேய்பிறை சஷ்டி',
      symbol: '△',
      kind: 'astro',
      category: 'lunar',
      ruleNoteTamil: 'வானியல் திதி குறிப்பு மட்டும் (மாத கந்த சஷ்டி வளர்பிறைக்கு மட்டுமே)',
    });
  }

  // 7. Vinayaka Chaturthi (Shukla Chaturthi overlapping Madhyahna Kala [2/5..3/5 of day])
  if (limbOverlaps(state.tithiTL, 3, state.madhyahnaStart, state.madhyahnaEnd)) {
    const prevHad =
      prevState !== null &&
      limbOverlaps(prevState.tithiTL, 3, prevState.madhyahnaStart, prevState.madhyahnaEnd);
    if (!prevHad) {
      out.push({
        key: 'vinayaka_chaturthi',
        labelTamil: 'விநாயகர் சதுர்த்தி',
        symbol: '◇',
        kind: 'vrat',
        category: 'lunar',
        ruleNoteTamil: 'மத்யாஹ்ன காலம் (பகல் 2/5–3/5 பகுதி) வளர்பிறை சதுர்த்தி வியாபினி',
      });
    }
  }

  // 8. Sankatahara Chaturthi (Krishna Chaturthi at ACTUAL local Moonrise!)
  if (
    state.dayMoonrise !== null &&
    limbAt(state.tithiTL, state.dayMoonrise) === 18
  ) {
    const mrStr = formatShortClock(state.dayMoonrise, place.zone);
    out.push({
      key: 'sankatahara_chaturthi',
      labelTamil: 'சங்கடஹர சதுர்த்தி',
      symbol: '◇',
      kind: 'vrat',
      category: 'lunar',
      ruleNoteTamil: `சந்திரோதய நேரம் (${mrStr}) தேய்பிறை சதுர்த்தி`,
    });
  }

  // 9. Masa Shivaratri (Nishita kaalam Krishna Chaturdashi)
  if (state.tNishita === 28) {
    out.push({
      key: 'sivarathiri',
      labelTamil: 'மாத சிவராத்திரி',
      symbol: '☽',
      kind: 'vrat',
      category: 'lunar',
      ruleNoteTamil: 'நிஷீத காலம் (நள்ளிரவு) தேய்பிறை சதுர்தசி',
    });
  }

  // 10. Masik Karthigai (Krittika overlapping Sayahna / Pradosha window)
  if (limbOverlaps(state.starTL, 2, state.ss, state.pradoshaEnd)) {
    const prevHad =
      prevState !== null &&
      limbOverlaps(prevState.starTL, 2, prevState.ss, prevState.pradoshaEnd);
    if (!prevHad) {
      out.push({
        key: 'karthigai',
        labelTamil:
          cal.tamil.index === 7 ? 'கார்த்திகை தீபம்' : 'மாதக் கார்த்திகை விரதம்',
        symbol: '✶',
        kind: cal.tamil.index === 7 ? 'festival' : 'vrat',
        category: 'star',
        ruleNoteTamil: 'மாலை / பிரதோஷ காலத்தில் கார்த்திகை நட்சத்திரம் வியாபினி',
      });
    }
  } else if (state.sSR === 2) {
    const endMs = limbEndTimeIn(state.starTL, 2, state.sr, state.nsr);
    const endStr = endMs ? ` (${formatShortClock(endMs, place.zone)} வரை)` : '';
    out.push({
      key: 'karthigai_astro',
      labelTamil: `கார்த்திகை நட்சத்திரம்${endStr}`,
      symbol: '✶',
      kind: 'astro',
      category: 'star',
      ruleNoteTamil: 'உதயத்தில் உள்ள கார்த்திகை நட்சத்திரம் (மாலை விரதம் முந்தைய தினம்)',
    });
  }

  // 11. Thiruvonam Vratam (Shravana at Madhyahna; when spanning two consecutive
  //     Madhyahnas, prefer the sunrise+Madhyahna day)
  const isThiruvonamVrat =
    state.sMadhya === 21 &&
    !(nextState !== null && nextState.sSR === 21 && nextState.sMadhya === 21);
  if (isThiruvonamVrat) {
    out.push({
      key: 'thiruvonam',
      labelTamil: 'திருவோணம் விரதம்',
      symbol: '✹',
      kind: 'vrat',
      category: 'star',
      ruleNoteTamil: 'மத்யாஹ்ன (நண்பகல்) வியாபினி திருவோணம் நட்சத்திரம்',
    });
  } else if (state.sSR === 21) {
    const endMs = limbEndTimeIn(state.starTL, 21, state.sr, state.nsr);
    const endStr = endMs ? ` (${formatShortClock(endMs, place.zone)} வரை)` : '';
    out.push({
      key: 'thiruvonam_astro',
      labelTamil: `திருவோணம் நட்சத்திரம்${endStr}`,
      symbol: '✹',
      kind: 'astro',
      category: 'star',
      ruleNoteTamil: 'உதயத்தில் உள்ள திருவோணம் நட்சத்திரம் (நண்பகல் விரதம் முந்தைய தினம்)',
    });
  }

  // 12. Arudra Darisanam (Margazhi + Thiruvathirai at sunrise)
  if (cal.tamil.index === 8 && state.sSR === 5) {
    out.push({
      key: 'arudra',
      labelTamil: 'ஆருத்ரா தரிசனம்',
      symbol: '✺',
      kind: 'festival',
      category: 'star',
      ruleNoteTamil: 'மார்கழி மாத உதய திருவாதிரை நட்சத்திரம்',
    });
  }

  // 13. Thai Poosam (Thai + Poosam at Madhyahna or Sunset)
  if (cal.tamil.index === 9 && (state.sMadhya === 7 || state.sSS === 7)) {
    const prevHad =
      prevState !== null &&
      prevState.cal.tamil.index === 9 &&
      (prevState.sMadhya === 7 || prevState.sSS === 7);
    if (!prevHad) {
      out.push({
        key: 'thai_poosam',
        labelTamil: 'தைப்பூசம்',
        symbol: '✺',
        kind: 'festival',
        category: 'star',
        ruleNoteTamil: 'தை மாத பூச நட்சத்திரம் (நண்பகல் / மாலை வியாபினி)',
      });
    }
  }

  // 14. Astronomical Ashtami / Navami notes (never Vratam badges)
  if (state.tSR === 7 || state.tSR === 22) {
    out.push({
      key: 'ashtami_astro',
      labelTamil: 'அஷ்டமி',
      symbol: '⑧',
      kind: 'astro',
      category: 'lunar',
      ruleNoteTamil: 'உதய வியாபினி அஷ்டமி திதி',
    });
  }
  if (state.tSR === 8 || state.tSR === 23) {
    out.push({
      key: 'navami_astro',
      labelTamil: 'நவமி',
      symbol: '⑨',
      kind: 'astro',
      category: 'lunar',
      ruleNoteTamil: 'உதய வியாபினி நவமி திதி',
    });
  }

  return out;
}

/**
 * Evaluates both Ritual Vratam/Festival days and separate Astronomical Tithi/Star notes
 * using apparent upper-limb local sunrise/sunset and actual Moonrise (Drik mode).
 */
export function evaluateDayObservances(iso: string, place: Place): ObservanceBadge[] {
  return evaluateDayObservancesWith(iso, place, loadRitualState);
}
