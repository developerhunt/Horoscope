import { Temporal } from '@js-temporal/polyfill';
import { Body, Ecliptic, EclipticGeoMoon, GeoVector, SunPosition } from 'astronomy-engine';
import bsJson from '../../backend/tamil_gocara/data/graha-gocara-brihat-samhita-104.json';
import { places, type Place } from '../calendar/panchangam';
import {
  RASI_NAMES_ENGLISH,
  RASI_NAMES_TAMIL,
  formatDegreeDMS,
  getLahiriAyanamsa,
  normalizeAngle,
} from '../data/astroEngine';

export type GocaraPlanetKey =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu';

export type NodeMode = 'mean' | 'true';

export interface GocaraClassification {
  planet: GocaraPlanetKey;
  planetTa: string;
  natalMoonSign0: number;
  natalMoonSignTa: string;
  transitSign0: number;
  transitSignTa: string;
  house: number;
  coveredBySource: boolean;
  favourable: boolean | null;
  classificationTa: string;
  favourableHouses: number[];
}

export interface GocaraPlanetRow extends GocaraClassification {
  rawLon: number;
  degInSign: number;
  dms: string;
  isRetrograde: boolean;
}

export interface SaturnMoonLabels {
  saturnSign0: number;
  saturnSignTa: string;
  houseFromMoon: number;
  isSadeSati: boolean;
  sadeSatiPhaseTa: string | null;
  isAshtamaSaturn: boolean;
  ashtamaLabelTa: string | null;
  noteTa: string;
}

export interface GocaraDailySnapshot {
  epochMs: number;
  dateIso: string;
  timeStr: string;
  placeName: string;
  zone: string;
  natalMoonSign0: number;
  natalMoonSignTa: string;
  nodeMode: NodeMode;
  ayanamsa: number;
  ayanamsaDms: string;
  method: string;
  planets: GocaraPlanetRow[];
  saturnLabels: SaturnMoonLabels;
  source: typeof bsJson.source;
  note: string;
}

export interface GocaraIngressEvent {
  planet: GocaraPlanetKey;
  planetTa: string;
  atMs: number;
  fromSign0: number;
  fromSignTa: string;
  toSign0: number;
  toSignTa: string;
  toHouse: number;
  coveredBySource: boolean;
  favourable: boolean | null;
  classificationTa: string;
  isRetrograde: boolean;
}

export const ALL_PLANETS: readonly GocaraPlanetKey[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Rahu',
  'Ketu',
];

export const PEYARCHI_PLANETS: readonly GocaraPlanetKey[] = [
  'Jupiter',
  'Saturn',
  'Rahu',
  'Ketu',
];

export const PLANET_LABELS_TA: Record<GocaraPlanetKey, string> = {
  Sun: 'சூரியன்',
  Moon: 'சந்திரன்',
  Mars: 'செவ்வாய்',
  Mercury: 'புதன்',
  Jupiter: 'குரு',
  Venus: 'சுக்கிரன்',
  Saturn: 'சனி',
  Rahu: 'ராகு',
  Ketu: 'கேது',
};

const INGRESS_STEP_MS: Record<GocaraPlanetKey, number> = {
  Moon: 6 * 3_600_000,
  Sun: 12 * 3_600_000,
  Mercury: 12 * 3_600_000,
  Venus: 12 * 3_600_000,
  Mars: 24 * 3_600_000,
  Jupiter: 3 * 24 * 3_600_000,
  Saturn: 3 * 24 * 3_600_000,
  Rahu: 3 * 24 * 3_600_000,
  Ketu: 3 * 24 * 3_600_000,
};

const BODY_MAP: Partial<Record<GocaraPlanetKey, Body>> = {
  Mars: Body.Mars,
  Mercury: Body.Mercury,
  Jupiter: Body.Jupiter,
  Venus: Body.Venus,
  Saturn: Body.Saturn,
};

const FAV_HOUSES = bsJson.traditionallyFavourableHouses as Record<string, number[]>;
const MAX_INGRESS_SPAN_MS = 4 * 366 * 24 * 3_600_000;
const DEG_TO_RAD = Math.PI / 180;

export const GOCARA_META = {
  schemaVersion: bsJson.schemaVersion,
  source: bsJson.source,
  convention: bsJson.convention,
  traditionallyFavourableHouses: FAV_HOUSES,
  note: bsJson.note,
  testCases: bsJson.testCases,
  planets: ALL_PLANETS.map((key) => ({ key, labelTa: PLANET_LABELS_TA[key] })),
  peyarchiPlanets: PEYARCHI_PLANETS,
  rasisTa: RASI_NAMES_TAMIL,
  rasisEn: RASI_NAMES_ENGLISH,
  places,
  method: 'திருக்கணிதம் (Astronomy Engine + Chitrapaksha Lahiri Ayanamsa)',
};

export function houseFromMoon(transitSign0: number, natalMoonSign0: number): number {
  if (!Number.isInteger(transitSign0) || transitSign0 < 0 || transitSign0 > 11) {
    throw new RangeError('transitSign0 must be an integer between 0 and 11.');
  }
  if (!Number.isInteger(natalMoonSign0) || natalMoonSign0 < 0 || natalMoonSign0 > 11) {
    throw new RangeError('natalMoonSign0 must be an integer between 0 and 11.');
  }
  return ((transitSign0 - natalMoonSign0 + 12) % 12) + 1;
}

export function classifyTransit(
  planet: GocaraPlanetKey,
  transitSign0: number,
  natalMoonSign0: number,
): GocaraClassification {
  if (!ALL_PLANETS.includes(planet)) {
    throw new RangeError(`Unsupported planet: ${planet}`);
  }
  const house = houseFromMoon(transitSign0, natalMoonSign0);
  const favList = FAV_HOUSES[planet];
  if (Array.isArray(favList)) {
    const favourable = favList.includes(house);
    return {
      planet,
      planetTa: PLANET_LABELS_TA[planet],
      natalMoonSign0,
      natalMoonSignTa: RASI_NAMES_TAMIL[natalMoonSign0],
      transitSign0,
      transitSignTa: RASI_NAMES_TAMIL[transitSign0],
      house,
      coveredBySource: true,
      favourable,
      classificationTa: favourable ? 'பாரம்பரிய சுபம் (BS 104.4)' : 'மற்ற நிலை (BS 104.4)',
      favourableHouses: [...favList],
    };
  }
  return {
    planet,
    planetTa: PLANET_LABELS_TA[planet],
    natalMoonSign0,
    natalMoonSignTa: RASI_NAMES_TAMIL[natalMoonSign0],
    transitSign0,
    transitSignTa: RASI_NAMES_TAMIL[transitSign0],
    house,
    coveredBySource: false,
    favourable: null,
    classificationTa: 'வகைப்பாடு இல்லை (BS 104.4-இல் ராகு/கேது இல்லை)',
    favourableHouses: [],
  };
}

export function getSaturnMoonLabels(
  saturnSign0: number,
  natalMoonSign0: number,
): SaturnMoonLabels {
  const house = houseFromMoon(saturnSign0, natalMoonSign0);
  const sadeMap: Record<number, string> = {
    12: 'விரயச் சனி (ஏழரைச் சனி — 12-ஆம் இடம்)',
    1: 'ஜென்மச் சனி (ஏழரைச் சனி — 1-ஆம் இடம்)',
    2: 'பாதச் சனி (ஏழரைச் சனி — 2-ஆம் இடம்)',
  };
  const sadeSatiPhaseTa = sadeMap[house] ?? null;
  const isAshtamaSaturn = house === 8;
  return {
    saturnSign0,
    saturnSignTa: RASI_NAMES_TAMIL[saturnSign0],
    houseFromMoon: house,
    isSadeSati: sadeSatiPhaseTa !== null,
    sadeSatiPhaseTa,
    isAshtamaSaturn,
    ashtamaLabelTa: isAshtamaSaturn ? 'அஷ்டமச் சனி (8-ஆம் இடம்)' : null,
    noteTa: 'பாரம்பரிய கலாச்சாரக் குறிப்பு மட்டுமே — விளைவுக் கணிப்பு அல்ல.',
  };
}

function julianDayFromMs(epochMs: number): number {
  return epochMs / 86_400_000 + 2_440_587.5;
}

/** Read-only sidereal Lahiri longitude using astronomy-engine + Meeus lunar node formula. */
export function siderealLongitudeAtMs(
  planet: GocaraPlanetKey,
  epochMs: number,
  nodeMode: NodeMode = 'mean',
): number {
  const jd = julianDayFromMs(epochMs);
  const ayan = getLahiriAyanamsa(jd);
  const date = new Date(epochMs);

  if (planet === 'Sun') {
    return normalizeAngle(SunPosition(date).elon - ayan);
  }
  if (planet === 'Moon') {
    return normalizeAngle(EclipticGeoMoon(date).lon - ayan);
  }
  if (planet === 'Rahu' || planet === 'Ketu') {
    const T = (jd - 2_451_545.0) / 36_525.0;
    const meanNode = normalizeAngle(125.04452 - 1934.136261 * T + 0.0020708 * T * T);
    let tropRahu = meanNode;
    if (nodeMode === 'true') {
      // Meeus Ch. 47 major periodic terms (identical to existing astroEngine.ts convention)
      const D = normalizeAngle(297.8501921 + 445267.1114034 * T) * DEG_TO_RAD;
      const M = normalizeAngle(357.5291092 + 35999.0502909 * T) * DEG_TO_RAD;
      const Mp = normalizeAngle(134.9633964 + 477198.8675055 * T) * DEG_TO_RAD;
      const F = normalizeAngle(93.272095 + 483202.0175233 * T) * DEG_TO_RAD;
      const corr =
        -1.4979 * Math.sin(2 * (D - F)) -
        0.15 * Math.sin(M) -
        0.1226 * Math.sin(2 * D) +
        0.1176 * Math.sin(2 * Mp) -
        0.0801 * Math.sin(2 * (Mp - F));
      tropRahu = normalizeAngle(meanNode + corr);
    }
    const sidRahu = normalizeAngle(tropRahu - ayan);
    return planet === 'Rahu' ? sidRahu : normalizeAngle(sidRahu + 180);
  }

  const body = BODY_MAP[planet];
  if (!body) {
    throw new RangeError(`Unsupported planet: ${planet}`);
  }
  const tropLon = Ecliptic(GeoVector(body, date, true)).elon;
  return normalizeAngle(tropLon - ayan);
}

export function localDateTimeToEpochMs(dateIso: string, timeHHMM: string, zone: string): number {
  const safeTime = /^\d{2}:\d{2}$/.test(timeHHMM) ? timeHHMM : '06:00';
  return Temporal.PlainDate.from(dateIso).toZonedDateTime({
    timeZone: zone,
    plainTime: safeTime,
  }).epochMilliseconds;
}

export function computeDailyGocara(params: {
  dateIso: string;
  timeStr: string;
  place: Place;
  natalMoonSign0: number;
  nodeMode?: NodeMode;
}): GocaraDailySnapshot {
  const { dateIso, timeStr, place, natalMoonSign0, nodeMode = 'mean' } = params;
  const epochMs = localDateTimeToEpochMs(dateIso, timeStr, place.zone);
  const jd = julianDayFromMs(epochMs);
  const ayan = getLahiriAyanamsa(jd);
  const deltaMs = 20 * 60_000;

  let saturnSign0 = 0;
  const rows: GocaraPlanetRow[] = ALL_PLANETS.map((planet) => {
    const rawLon = siderealLongitudeAtMs(planet, epochMs, nodeMode);
    let isRetrograde = false;
    if (planet === 'Rahu' || planet === 'Ketu') {
      isRetrograde = true;
    } else if (planet !== 'Sun' && planet !== 'Moon') {
      const nextLon = siderealLongitudeAtMs(planet, epochMs + deltaMs, nodeMode);
      const dLon = ((nextLon - rawLon + 540) % 360) - 180;
      isRetrograde = dLon < 0;
    }
    const sign0 = Math.floor(rawLon / 30) % 12;
    if (planet === 'Saturn') saturnSign0 = sign0;
    const cls = classifyTransit(planet, sign0, natalMoonSign0);
    return {
      ...cls,
      rawLon,
      degInSign: rawLon % 30,
      dms: formatDegreeDMS(rawLon),
      isRetrograde,
    };
  });

  return {
    epochMs,
    dateIso,
    timeStr,
    placeName: place.name,
    zone: place.zone,
    natalMoonSign0,
    natalMoonSignTa: RASI_NAMES_TAMIL[natalMoonSign0],
    nodeMode,
    ayanamsa: ayan,
    ayanamsaDms: formatDegreeDMS(ayan),
    method: GOCARA_META.method,
    planets: rows,
    saturnLabels: getSaturnMoonLabels(saturnSign0, natalMoonSign0),
    source: bsJson.source,
    note: bsJson.note,
  };
}

export function findSignIngresses(params: {
  startMs: number;
  endMs: number;
  natalMoonSign0: number;
  planets?: readonly GocaraPlanetKey[];
  nodeMode?: NodeMode;
}): GocaraIngressEvent[] {
  const { startMs, endMs, natalMoonSign0, planets = ALL_PLANETS, nodeMode = 'mean' } = params;
  if (endMs <= startMs) {
    throw new RangeError('endMs must be strictly greater than startMs.');
  }
  if (endMs - startMs > MAX_INGRESS_SPAN_MS) {
    throw new RangeError('Ingress scan window must be at most 4 years.');
  }
  houseFromMoon(0, natalMoonSign0);

  const events: GocaraIngressEvent[] = [];
  for (const planet of planets) {
    const step = INGRESS_STEP_MS[planet];
    let t0 = startMs;
    let s0 = Math.floor(siderealLongitudeAtMs(planet, t0, nodeMode) / 30) % 12;
    while (t0 < endMs) {
      const t1 = Math.min(t0 + step, endMs);
      const s1 = Math.floor(siderealLongitudeAtMs(planet, t1, nodeMode) / 30) % 12;
      if (s1 !== s0) {
        let lo = t0;
        let hi = t1;
        while (hi - lo > 1000) {
          const mid = Math.floor((lo + hi) / 2);
          const sMid = Math.floor(siderealLongitudeAtMs(planet, mid, nodeMode) / 30) % 12;
          if (sMid === s0) lo = mid;
          else hi = mid;
        }
        let isRetrograde = false;
        if (planet === 'Rahu' || planet === 'Ketu') {
          isRetrograde = true;
        } else if (planet !== 'Sun' && planet !== 'Moon') {
          const la = siderealLongitudeAtMs(planet, hi - 300_000, nodeMode);
          const lb = siderealLongitudeAtMs(planet, hi + 300_000, nodeMode);
          isRetrograde = ((lb - la + 540) % 360) - 180 < 0;
        }
        const cls = classifyTransit(planet, s1, natalMoonSign0);
        events.push({
          planet,
          planetTa: PLANET_LABELS_TA[planet],
          atMs: Math.round(hi),
          fromSign0: s0,
          fromSignTa: RASI_NAMES_TAMIL[s0],
          toSign0: s1,
          toSignTa: RASI_NAMES_TAMIL[s1],
          toHouse: cls.house,
          coveredBySource: cls.coveredBySource,
          favourable: cls.favourable,
          classificationTa: cls.classificationTa,
          isRetrograde,
        });
      }
      t0 = t1;
      s0 = s1;
    }
  }

  events.sort((a, b) => a.atMs - b.atMs);
  return events;
}

export function formatIngressDateTime(ms: number, zone: string): string {
  const zdt = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone);
  const datePart = zdt.toPlainDate().toString();
  const hh = String(zdt.hour).padStart(2, '0');
  const mm = String(zdt.minute).padStart(2, '0');
  return `${datePart} ${hh}:${mm}`;
}

export function getLocalNowParts(zone: string): { dateIso: string; timeStr: string } {
  const zdt = Temporal.Now.zonedDateTimeISO(zone);
  return {
    dateIso: zdt.toPlainDate().toString(),
    timeStr: `${String(zdt.hour).padStart(2, '0')}:${String(zdt.minute).padStart(2, '0')}`,
  };
}
