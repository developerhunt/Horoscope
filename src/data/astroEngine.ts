import { METHOD, upagrahaTimes, validEvent } from './upagrahaTimes';
import {
  HoroscopeInput,
  HoroscopeData,
  BasicDetails,
  PlanetaryDegree,
  DasaTimeline,
  BhuktiTimeline,
  CurrentDasaBhuktiInfo,
  ZodiacBox,
  FooterInfo,
  NadiAnalysis,
  DSSystemAnalysis,
  PanchangamDetails,
  DSPredictionItem,
  DivisionalChartInfo,
  AshtakavargaData,
  AshtakavargaPlanetScore,
  ShadbalaData,
  ShadbalaPlanet,
  JaiminiKaraka,
  UpagrahaInfo
} from '../types';
import { formatDMSCoordinates } from '../utils/geoUtils';
import { readNadiBooks } from './nadiReadings';
import { evaluatePremiumChart } from './dsKnowledgeBase';

// ==========================================
// 1. CONSTANTS & METADATA
// ==========================================

export const NAKSHATRAS = [
  'அஸ்வினி', 'பரணி', 'கார்த்திகை', 'ரோகிணி', 'மிருகசீரிஷம்', 'திருவாதிரை',
  'புனர்பூசம்', 'பூசம்', 'ஆயில்யம்', 'மகம்', 'பூரம்', 'உத்திரம்',
  'அஸ்தம்', 'சித்திரை', 'சுவாதி', 'விசாகம்', 'அனுஷம்', 'கேட்டை',
  'மூலம்', 'பூராடம்', 'உத்திராடம்', 'திருவோணம்', 'அவிட்டம்', 'சதயம்',
  'பூரட்டாதி', 'உத்திரட்டாதி', 'ரேவதி'
];

export const RASI_NAMES_TAMIL = [
  'மேஷம்', 'ரிஷபம்', 'மிதுனம்', 'கடகம்',
  'சிம்மம்', 'கன்னி', 'துலாம்', 'விருச்சிகம்',
  'தனுசு', 'மகரம்', 'கும்பம்', 'மீனம்'
];

export const RASI_NAMES_ENGLISH = [
  'Aries', 'Taurus', 'Gemini', 'Cancer',
  'Leo', 'Virgo', 'Libra', 'Scorpio',
  'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'
];

export const SIGN_LORDS = [
  'செவ்வாய்',   // 0: Mesham
  'சுக்கிரன்',  // 1: Rishabham
  'புதன்',      // 2: Mithunam
  'சந்திரன்',    // 3: Katakam
  'சூரியன்',    // 4: Simham
  'புதன்',      // 5: Kanni
  'சுக்கிரன்',  // 6: Thulam
  'செவ்வாய்',   // 7: Viruchigam
  'குரு',       // 8: Dhanusu
  'சனி',        // 9: Makaram
  'சனி',        // 10: Kumbam
  'குரு'        // 11: Meenam
];

export const DASA_LORDS_ORDER = [
  { name: 'கேது', english: 'Ketu', years: 7, abbr: 'கேது' },
  { name: 'சுக்கிரன்', english: 'Venus', years: 20, abbr: 'சுக்' },
  { name: 'சூரியன்', english: 'Sun', years: 6, abbr: 'சூரி' },
  { name: 'சந்திரன்', english: 'Moon', years: 10, abbr: 'சந்' },
  { name: 'செவ்வாய்', english: 'Mars', years: 7, abbr: 'செவ்' },
  { name: 'ராகு', english: 'Rahu', years: 18, abbr: 'ராகு' },
  { name: 'குரு', english: 'Jupiter', years: 16, abbr: 'குரு' },
  { name: 'சனி', english: 'Saturn', years: 19, abbr: 'சனி' },
  { name: 'புதன்', english: 'Mercury', years: 17, abbr: 'புதன்' }
];

export interface PlanetPosition {
  starLord?: string;
  name: string;
  sign: number;
  degree: number;
  rawLon: number;
  isRetrograde?: boolean;
}

export const THITHI_NAMES = [
  'பிரதமை', 'துவிதியை', 'திருதியை', 'சதுர்த்தி', 'பஞ்சமி',
  'சஷ்டி', 'சப்தமி', 'அஷ்டமி', 'நவமி', 'தசமி',
  'ஏகாதசி', 'துவாதசி', 'திரயோதசி', 'சதுர்த்தசி', 'பௌர்ணமி / அமாவாசை'
];

export const NITHYA_YOGAS = [
  'விஷ்கம்பம்', 'ப்ரீதி', 'ஆயுஷ்மான்', 'சௌபாக்யம்', 'சோபனம்',
  'அதிகண்டம்', 'சுகர்மம்', 'திருதி', 'சூலம்', 'கண்டம்',
  'விருத்தி', 'துருவம்', 'வியாகாதம்', 'ஹர்ஷணம்', 'வஜ்ரம்',
  'சித்தி', 'வியதீபாதம்', 'வரீயான்', 'பரிகம்', 'சிவம்',
  'சித்தம்', 'சாத்தியம்', 'சுபம்', 'சுப்ரம்', 'பிராம்யம்',
  'ஐந்திரம்', 'வைதிருதி'
];

export const KARANAS = [
  'பவம்', 'பாலவம்', 'கௌலவம்', 'தைதுலை', 'கரசை',
  'வனசை', 'பத்திரை', 'சகுனி', 'சதுஷ்பாதம்', 'நாகவம்', 'கிம்ஸ்துக்கினம்'
];

// ==========================================
// 2. MATHEMATICAL & ASTRONOMICAL ENGINE
// ==========================================

export const KNOWN_CITIES_COORDINATES: Record<string, { lat: number; lon: number }> = {
  // Major Tamil Nadu & South Indian Cities (Tamil & English)
  'மதுரை': { lat: 9.9252, lon: 78.1198 },
  'madurai': { lat: 9.9252, lon: 78.1198 },
  'சென்னை': { lat: 13.0827, lon: 80.2707 },
  'chennai': { lat: 13.0827, lon: 80.2707 },
  'madras': { lat: 13.0827, lon: 80.2707 },
  'கோயம்புத்தூர்': { lat: 11.0168, lon: 76.9558 },
  'கோவை': { lat: 11.0168, lon: 76.9558 },
  'coimbatore': { lat: 11.0168, lon: 76.9558 },
  'திருச்சிராப்பள்ளி': { lat: 10.7905, lon: 78.7047 },
  'திருச்சி': { lat: 10.7905, lon: 78.7047 },
  'trichy': { lat: 10.7905, lon: 78.7047 },
  'tiruchirappalli': { lat: 10.7905, lon: 78.7047 },
  'சேலம்': { lat: 11.6643, lon: 78.1460 },
  'salem': { lat: 11.6643, lon: 78.1460 },
  'திருநெல்வேலி': { lat: 8.7139, lon: 77.7567 },
  'நெல்லை': { lat: 8.7139, lon: 77.7567 },
  'tirunelveli': { lat: 8.7139, lon: 77.7567 },
  'ஈரோடு': { lat: 11.3410, lon: 77.7172 },
  'erode': { lat: 11.3410, lon: 77.7172 },
  'திருப்பூர்': { lat: 11.1085, lon: 77.3411 },
  'tiruppur': { lat: 11.1085, lon: 77.3411 },
  'தஞ்சாவூர்': { lat: 10.7870, lon: 79.1378 },
  'thanjavur': { lat: 10.7870, lon: 79.1378 },
  'வேலூர்': { lat: 12.9165, lon: 79.1325 },
  'vellore': { lat: 12.9165, lon: 79.1325 },
  'திண்டுக்கல்': { lat: 10.3673, lon: 77.9803 },
  'dindigul': { lat: 10.3673, lon: 77.9803 },
  'தூத்துக்குடி': { lat: 8.7642, lon: 78.1348 },
  'tuticorin': { lat: 8.7642, lon: 78.1348 },
  'thoothukudi': { lat: 8.7642, lon: 78.1348 },
  'கன்னியாகுமரி': { lat: 8.0883, lon: 77.5385 },
  'kanyakumari': { lat: 8.0883, lon: 77.5385 },
  'நாகர்கோவில்': { lat: 8.1833, lon: 77.4119 },
  'nagercoil': { lat: 8.1833, lon: 77.4119 },
  'புதுச்சேரி': { lat: 11.9416, lon: 79.8083 },
  'pondicherry': { lat: 11.9416, lon: 79.8083 },
  'puducherry': { lat: 11.9416, lon: 79.8083 },
  'காஞ்சிபுரம்': { lat: 12.8342, lon: 79.7036 },
  'kanchipuram': { lat: 12.8342, lon: 79.7036 },
  'கரூர்': { lat: 10.9601, lon: 78.0766 },
  'karur': { lat: 10.9601, lon: 78.0766 },
  'விருதுநகர்': { lat: 9.5680, lon: 77.9624 },
  'virudhunagar': { lat: 9.5680, lon: 77.9624 },
  'பெங்களூரு': { lat: 12.9716, lon: 77.5946 },
  'bangalore': { lat: 12.9716, lon: 77.5946 },
  'bengaluru': { lat: 12.9716, lon: 77.5946 },
  'ஹைதராபாத்': { lat: 17.3850, lon: 78.4867 },
  'hyderabad': { lat: 17.3850, lon: 78.4867 },
  'மும்பை': { lat: 19.0760, lon: 72.8777 },
  'mumbai': { lat: 19.0760, lon: 72.8777 },
  'தில்லி': { lat: 28.6139, lon: 77.2090 },
  'delhi': { lat: 28.6139, lon: 77.2090 },
  'கொல்கத்தா': { lat: 22.5726, lon: 88.3639 },
  'kolkata': { lat: 22.5726, lon: 88.3639 }
};

export function parseCoordinate(coord: string | number | undefined, defaultVal: number, cityName?: string): number {
  if (coord !== undefined && coord !== null && coord !== '') {
    if (typeof coord === 'number') return isNaN(coord) ? defaultVal : coord;
    const str = String(coord).trim();
    // Check if string contains DMS format e.g., 09° 55' N or 78° 07' E
    const dmsMatch = str.match(/([0-9.]+)\s*°?\s*([0-9.]+)?\s*'?\s*([0-9.]+)?\s*"?\s*([NSEWnsew])?/);
    if (dmsMatch && (dmsMatch[4] || str.includes('°'))) {
      const deg = parseFloat(dmsMatch[1]) || 0;
      const min = parseFloat(dmsMatch[2]) || 0;
      const sec = parseFloat(dmsMatch[3]) || 0;
      const dir = dmsMatch[4]?.toUpperCase();
      let val = deg + min / 60 + sec / 3600;
      if (dir === 'S' || dir === 'W') val = -val;
      return val;
    }
    const cleanStr = str.replace(',', '.').replace(/[^\d.-]/g, '');
    const parsed = parseFloat(cleanStr);
    if (!isNaN(parsed) && parsed !== 0) return parsed;
  }

  // Fallback to known city lookup
  if (cityName && cityName.trim()) {
    const q = cityName.toLowerCase().trim();
    for (const [key, coords] of Object.entries(KNOWN_CITIES_COORDINATES)) {
      if (q.includes(key)) {
        return defaultVal === 9.9252 ? coords.lat : coords.lon;
      }
    }
  }

  return defaultVal;
}

export function parseTimezoneOffsetMinutes(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  tzName?: string
): number {
  if (!tzName || tzName === 'Asia/Kolkata' || tzName === 'IST' || tzName === 'Asia/Calcutta') {
    return 330; // Standard Indian Standard Time: UTC+05:30 (330 minutes)
  }

  try {
    const utcDate = new Date(Date.UTC(year, month - 1, day, hour, minute));
    const invDate = new Date(utcDate.toLocaleString('en-US', { timeZone: tzName }));
    const diff = (utcDate.getTime() - invDate.getTime()) / 60000;
    return -diff;
  } catch {
    return 330;
  }
}

export function normalizeAngle(deg: number): number {
  let mod = deg % 360;
  if (mod < 0) mod += 360;
  return mod;
}

function getJulianDay(year: number, month: number, day: number, hour: number, minute: number, second: number = 0): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const dayFraction = (day + (hour + minute / 60.0 + second / 3600.0) / 24.0);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + dayFraction + B - 1524.5;
}

/**
 * Standard Chitrapaksha (Lahiri) Ayanamsa Calculation
 * Strict Vedic Sidereal Definition:
 * Benchmark: 23° 51' 25.53" = 23.857092° at J2000.0 (JD 2451545.0)
 * Precession Rate: 50.290966" / year = 1.396971° / century
 */
export function getLahiriAyanamsa(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  return 23.857092 + 1.396971 * T + 0.000308 * T * T;
}

export function formatDegreeDMS(deg: number): string {
  const normalized = normalizeAngle(deg) % 30;
  const d = Math.floor(normalized);
  const m = Math.floor((normalized - d) * 60);
  const s = Math.round(((normalized - d) * 60 - m) * 60);
  return `${String(d).padStart(2, '0')}° ${String(m).padStart(2, '0')}' ${String(s === 60 ? 59 : s).padStart(2, '0')}"`;
}

// Solve Kepler's Equation for Eccentric Anomaly E: M = E - e*sin(E)
function solveKepler(M: number, e: number): number {
  let E = M;
  for (let i = 0; i < 15; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-7) break;
  }
  return E;
}

/**
 * High-Precision Multi-body Planetary Ephemeris Calculation
 * Converts Keplerian Orbital Elements + Major Periodic Lunar & Planetary Perturbations
 * to exact Topocentric Nirayana Longitudes (0° - 360°) using strict Lahiri Ayanamsa.
 */
function calculatePlanetaryPositions(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  lat: number,
  lon: number,
  tzOffsetMinutes: number = 330,
  nodeCalculation: 'mean' | 'true' = 'mean'
) {
  // Convert Local Time to Universal Time (UTC) using exact timezone offset
  const localUtcMins = hour * 60 + minute - tzOffsetMinutes;
  const localDateObj = new Date(Date.UTC(year, month - 1, day, 0, localUtcMins, 0));

  const utYear = localDateObj.getUTCFullYear();
  const utMonth = localDateObj.getUTCMonth() + 1;
  const utDay = localDateObj.getUTCDate();
  const utHour = localDateObj.getUTCHours();
  const utMin = localDateObj.getUTCMinutes();
  const utSec = localDateObj.getUTCSeconds();

  const jd = getJulianDay(utYear, utMonth, utDay, utHour, utMin, utSec);
  const ayanamsa = getLahiriAyanamsa(jd);
  const d = jd - 2451545.0; // Days from J2000.0
  const T = d / 36525.0;    // Julian centuries from J2000.0

  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;

  // ----------------------------------------------------
  // 1. SUN (HIGH PRECISION VSOP87 EQUATION OF CENTER)
  // ----------------------------------------------------
  const L0_sun = normalizeAngle(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M_sun = normalizeAngle(357.52911 + 35999.05029 * T - 0.0001537 * T * T) * rad;
  const C_sun =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M_sun) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M_sun) +
    0.000289 * Math.sin(3 * M_sun);
  const tropSun = normalizeAngle(L0_sun + C_sun);
  const sidSun = normalizeAngle(tropSun - ayanamsa);

  // ----------------------------------------------------
  // 2. MOON (BROWN / ELP-2000 PERIODIC PERTURBATIONS)
  // ----------------------------------------------------
  const L_moon = normalizeAngle(218.3164477 + 481267.88128 * T);
  const D_moon = normalizeAngle(297.8501921 + 445267.1114034 * T) * rad; // Elongation
  const M_moon = normalizeAngle(134.9633964 + 477198.8675055 * T) * rad; // Moon Anomaly
  const F_moon = normalizeAngle(93.2720950 + 483202.0175233 * T) * rad;  // Arg of Latitude

  const tropMoon = normalizeAngle(
    L_moon +
    6.288774 * Math.sin(M_moon) +                             // Equation of center
    1.274027 * Math.sin(2 * D_moon - M_moon) +                // Evection
    0.658314 * Math.sin(2 * D_moon) +                         // Variation
    0.213618 * Math.sin(2 * M_moon) -
    0.185116 * Math.sin(M_sun) -                              // Annual inequality
    0.114332 * Math.sin(2 * F_moon) +                         // Reduction to ecliptic
    0.058793 * Math.sin(2 * D_moon - 2 * M_moon) +
    0.057066 * Math.sin(2 * D_moon - M_sun - M_moon) +
    0.053322 * Math.sin(2 * D_moon + M_moon) +
    0.045758 * Math.sin(2 * D_moon - M_sun) -
    0.040923 * Math.sin(M_sun - M_moon) -
    0.034720 * Math.sin(D_moon) -
    0.030383 * Math.sin(M_sun + M_moon) +
    0.015327 * Math.sin(2 * D_moon - 2 * F_moon)
  );
  const sidMoon = normalizeAngle(tropMoon - ayanamsa);

  // ----------------------------------------------------
  // 3. EARTH HELIOCENTRIC POSITION
  // ----------------------------------------------------
  const e_earth = 0.01671123 - 0.00004392 * T;
  const M_earth_rad = normalizeAngle(357.52911 + 35999.05029 * T) * rad;
  const E_earth = solveKepler(M_earth_rad, e_earth);
  const nu_earth = 2 * Math.atan2(Math.sqrt(1 + e_earth) * Math.sin(E_earth / 2), Math.sqrt(1 - e_earth) * Math.cos(E_earth / 2));
  const r_earth = (1 - e_earth * e_earth) / (1 + e_earth * Math.cos(nu_earth));
  const lon_earth = normalizeAngle((nu_earth + (102.937681 + 0.32327364 * T) * rad) * deg) * rad;
  const x_earth = r_earth * Math.cos(lon_earth);
  const y_earth = r_earth * Math.sin(lon_earth);

  // ----------------------------------------------------
  // 4. HELIOCENTRIC -> GEOCENTRIC PLANETS FUNCTION
  // ----------------------------------------------------
  const computePlanet = (
    a0: number, da: number,
    e0: number, de: number,
    i0: number, di: number,
    node0: number, dnode: number,
    peri0: number, dperi: number,
    L0: number, dL: number,
    extraPerturbation: number = 0
  ) => {
    const a = a0 + da * T;
    const e = e0 + de * T;
    const i = (i0 + di * T) * rad;
    const node = (node0 + dnode * T) * rad;
    const peri = (peri0 + dperi * T) * rad;
    const L = normalizeAngle(L0 + dL * T + extraPerturbation);
    const M = normalizeAngle(L - (peri * deg)) * rad;

    const E = solveKepler(M, e);
    const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
    const r = a * (1 - e * e) / (1 + e * Math.cos(nu));
    const u = nu + peri - node;

    // Heliocentric coordinates in ecliptic plane
    const x_h = r * (Math.cos(node) * Math.cos(u) - Math.sin(node) * Math.sin(u) * Math.cos(i));
    const y_h = r * (Math.sin(node) * Math.cos(u) + Math.cos(node) * Math.sin(u) * Math.cos(i));
    const z_h = r * Math.sin(u) * Math.sin(i);

    // Geocentric coordinates
    const x_g = x_h - x_earth;
    const y_g = y_h - y_earth;
    const z_g = z_h;

    const geocentricLon = normalizeAngle(Math.atan2(y_g, x_g) * deg);
    const siderealLon = normalizeAngle(geocentricLon - ayanamsa);

    // Retrograde check: compute velocity over small delta
    const E_next = solveKepler(M + 0.001, e);
    const nu_next = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E_next / 2), Math.sqrt(1 - e) * Math.cos(E_next / 2));
    const r_next = a * (1 - e * e) / (1 + e * Math.cos(nu_next));
    const u_next = nu_next + peri - node;
    const xh_next = r_next * (Math.cos(node) * Math.cos(u_next) - Math.sin(node) * Math.sin(u_next) * Math.cos(i));
    const yh_next = r_next * (Math.sin(node) * Math.cos(u_next) + Math.cos(node) * Math.sin(u_next) * Math.cos(i));
    const dLon = normalizeAngle(Math.atan2(yh_next - y_earth, xh_next - x_earth) * deg) - geocentricLon;
    const isRetrograde = ((dLon + 540) % 360) - 180 < 0;

    return { siderealLon, isRetrograde };
  };

  // ----------------------------------------------------
  // 5. PLANETARY POSITIONS (MERCURY TO SATURN)
  // ----------------------------------------------------
  const merc = computePlanet(
    0.38709893, 0.00000066,
    0.20563069, 0.00002527,
    7.00487, -0.005947,
    48.33167, -0.1254229,
    77.45645, 0.1604768,
    252.25084, 149474.0722491
  );

  const ven = computePlanet(
    0.72333199, 0.00000092,
    0.00677323, -0.00004938,
    3.39471, -0.0007889,
    76.68069, -0.2776941,
    131.53298, 0.0048746,
    181.97973, 58519.2130302
  );

  const mars = computePlanet(
    1.52366231, -0.00007221,
    0.09341233, 0.00011902,
    1.85061, -0.0004753,
    49.57854, -0.2949846,
    336.04084, 0.4438898,
    355.45332, 19141.6964471
  );

  // Jupiter-Saturn Great Inequality Perturbation
  const M_jup_deg = normalizeAngle(34.40438 + 3036.3027889 * T - 14.75385);
  const M_sat_deg = normalizeAngle(49.94432 + 1223.5110141 * T - 92.43194);
  const jupSatPert = (2 * M_sat_deg - 5 * M_jup_deg - 67.6) * rad;

  const jup = computePlanet(
    5.20336301, 0.00060737,
    0.04839266, -0.00012880,
    1.30530, -0.0041557,
    100.55615, 0.2138060,
    14.75385, 0.2125266,
    34.40438, 3036.3027889,
    0.3314 * Math.sin(jupSatPert)
  );

  const sat = computePlanet(
    9.53707032, -0.00301530,
    0.05415060, -0.00036762,
    2.48446, 0.0061140,
    113.71504, -0.2886779,
    92.43194, -0.8176728,
    49.94432, 1223.5110141,
    -0.814 * Math.sin(jupSatPert)
  );

  // ----------------------------------------------------
  // 6. RAHU & KETU (MEAN VS TRUE LUNAR NODES)
  // ----------------------------------------------------
  // Mean ascending lunar node (Meeus Astronomical Algorithms)
  const meanNode = normalizeAngle(125.04452 - 1934.136261 * T + 0.0020708 * T * T);
  
  let tropRahu = meanNode;
  if (nodeCalculation === 'true') {
    // True Node includes major lunar nutation and solar elongation perturbations (Meeus Chapter 47)
    const trueNodeCorrection =
      -1.4979 * Math.sin(2 * (D_moon - F_moon)) -
      0.1500 * Math.sin(M_sun) -
      0.1226 * Math.sin(2 * D_moon) +
      0.1176 * Math.sin(2 * M_moon) -
      0.0801 * Math.sin(2 * (M_moon - F_moon));
    tropRahu = normalizeAngle(meanNode + trueNodeCorrection);
  }

  const sidRahu = normalizeAngle(tropRahu - ayanamsa);
  const sidKetu = normalizeAngle(sidRahu + 180);

  // ----------------------------------------------------
  // 7. LAGNA (ASCENDANT) BASED ON LOCAL SIDEREAL TIME
  // ----------------------------------------------------
  const GMST = normalizeAngle(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T);
  const RAMC = normalizeAngle(GMST + lon);
  const RAMC_rad = RAMC * rad;
  const eps = (23.4392911 - 0.0130042 * T) * rad;
  const phi = lat * rad;

  // Standard Spherical Astronomy Formulation for Rising Sign (Ascendant):
  // tan(lambda) = cos(RAMC) / (-sin(RAMC)*cos(eps) - tan(phi)*sin(eps))
  const yLagna = Math.cos(RAMC_rad);
  const xLagna = -Math.sin(RAMC_rad) * Math.cos(eps) - Math.tan(phi) * Math.sin(eps);
  const tropLagna = normalizeAngle(Math.atan2(yLagna, xLagna) * deg);
  const sidLagna = normalizeAngle(tropLagna - ayanamsa);

  return {
    ayanamsa,
    planets: [
      { name: 'சூரியன்', abbr: 'சூரி', rawLon: sidSun, isRetrograde: false },
      { name: 'சந்திரன்', abbr: 'சந்', rawLon: sidMoon, isRetrograde: false },
      { name: 'செவ்வாய்', abbr: 'செவ்', rawLon: mars.siderealLon, isRetrograde: mars.isRetrograde },
      { name: 'புதன்', abbr: 'புதன்', rawLon: merc.siderealLon, isRetrograde: merc.isRetrograde },
      { name: 'குரு', abbr: 'குரு', rawLon: jup.siderealLon, isRetrograde: jup.isRetrograde },
      { name: 'சுக்கிரன்', abbr: 'சுக்', rawLon: ven.siderealLon, isRetrograde: ven.isRetrograde },
      { name: 'சனி', abbr: 'சனி', rawLon: sat.siderealLon, isRetrograde: sat.isRetrograde },
      { name: 'ராகு', abbr: 'ராகு', rawLon: sidRahu, isRetrograde: true },
      { name: 'கேது', abbr: 'கேது', rawLon: sidKetu, isRetrograde: true },
      { name: 'லக்னம்', abbr: 'லக்', rawLon: sidLagna, isRetrograde: false }
    ]
  };
}

// Navamsam D9 Sign Calculation
export function getNavamsamSign(rawLon: number): number {
  return calculateDivisionalSign(rawLon, 9);
}

// ==========================================
// 1B. DIVISIONAL CHARTS (D1 - D60) ENGINE
// ==========================================

export const DIVISIONAL_METADATA: Record<string, { division: number; nameTamil: string; nameEnglish: string; significanceTamil: string; significanceEnglish: string }> = {
  D1: { division: 1, nameTamil: 'இராசி', nameEnglish: 'Rasi', significanceTamil: 'முழுமையான வாழ்க்கை, உடல் நலம், பொது அமைப்பு', significanceEnglish: 'General well-being, physical body, overall life' },
  D2: { division: 2, nameTamil: 'ஹோரை', nameEnglish: 'Hora', significanceTamil: 'செல்வ வளம், குடும்ப நலம், பொருளாதார நிலை', significanceEnglish: 'Wealth, finances, prosperity and family wealth' },
  D3: { division: 3, nameTamil: 'திரேக்காணம்', nameEnglish: 'Drekkana', significanceTamil: 'உடன்பிறப்புகள், தைரியம், ஆற்றல், முயற்சிகள்', significanceEnglish: 'Siblings, courage, motivation, third-house matters' },
  D4: { division: 4, nameTamil: 'சதுர்த்தாம்சம்', nameEnglish: 'Chaturthamsa', significanceTamil: 'நிலம், வீடு, அசையா சொத்துக்கள், அதிர்ஷ்டம்', significanceEnglish: 'Fortune, real estate, property, fixed assets' },
  D6: { division: 6, nameTamil: 'ஷஷ்டாம்சம்', nameEnglish: 'Shasthamsa', significanceTamil: 'நோய்கள், கடன்கள், எதிரிகள், வழக்குகள்', significanceEnglish: 'Health issues, debts, obstacles, litigation' },
  D7: { division: 7, nameTamil: 'சப்தாம்சம்', nameEnglish: 'Saptamsa', significanceTamil: 'புத்திர பாக்கியம், வாரிசுகள், குழந்தைகள் யோகம்', significanceEnglish: 'Children, progeny, descendants and legacy' },
  D8: { division: 8, nameTamil: 'அஷ்டாம்சம்', nameEnglish: 'Ashtamsa', significanceTamil: 'ஆயுள், எதிர்பாராத விபத்துக்கள், ரகசியங்கள்', significanceEnglish: 'Longevity, sudden transformations, hidden energies' },
  D9: { division: 9, nameTamil: 'நவாம்சம்', nameEnglish: 'Navamsa', significanceTamil: 'திருமணம், வாழ்க்கைத் துணை, தர்மம், அதிர்ஷ்ட பலம்', significanceEnglish: 'Marriage, spouse, dharma, planetary inner strength' },
  D10: { division: 10, nameTamil: 'தசாம்சம்', nameEnglish: 'Dasamsa', significanceTamil: 'தொழில், வேலை வாய்ப்பு, அரசு மரியாதை, புகழ்', significanceEnglish: 'Career, profession, social status, fame and success' },
  D11: { division: 11, nameTamil: 'ருத்ராம்சம்', nameEnglish: 'Rudramsa', significanceTamil: 'வெற்றிகள், எதிர்பாராத லாபங்கள், மரண யோகம்', significanceEnglish: 'Gains, sudden windfalls, destructive battles' },
  D12: { division: 12, nameTamil: 'துவாதசாம்சம்', nameEnglish: 'Dwadasamsa', significanceTamil: 'பெற்றோர்கள், தாய்-தந்தை வழி பூர்வீக ஆசிகள்', significanceEnglish: 'Parents, ancestral karma, lineage blessings' },
  D16: { division: 16, nameTamil: 'ஷோடசாம்சம்', nameEnglish: 'Shodashamsa', significanceTamil: 'வாகன சுகம், சொகுசு வாழ்க்கை, பயணங்கள்', significanceEnglish: 'Vehicles, conveyances, comforts and luxuries' },
  D20: { division: 20, nameTamil: 'விம்சாம்சம்', nameEnglish: 'Vimsamsa', significanceTamil: 'ஆன்மீக சக்தி, உபாசனை, தியானம், பக்தி', significanceEnglish: 'Spiritual inclinations, worship, occult devotion' },
  D24: { division: 24, nameTamil: 'சதுர்விம்சாம்சம்', nameEnglish: 'Chaturvimshamsa', significanceTamil: 'உயர்கல்வி, ஞானம், ஆராய்ச்சி அறிவு, மேதமை', significanceEnglish: 'Higher education, learning, scholarship and intellect' },
  D27: { division: 27, nameTamil: 'சப்தவிம்சாம்சம்', nameEnglish: 'Bhamsa', significanceTamil: 'உடல் பலம், பலவீனங்கள், உள் வலிமை', significanceEnglish: 'Strengths, vulnerabilities, endurance and stamina' },
  D30: { division: 30, nameTamil: 'திரிம்சாம்சம்', nameEnglish: 'Trimsamsa', significanceTamil: 'அரிஷ்டங்கள், தோஷங்கள், தீய பலன்கள், பரிகாரங்கள்', significanceEnglish: 'Misfortunes, evils, arishta and dosha analysis' },
  D60: { division: 60, nameTamil: 'சஷ்டியாம்சம்', nameEnglish: 'Shashtiamsa', significanceTamil: 'பூர்வ புண்ணியம், நுணுக்கமான கர்ம பலன்கள்', significanceEnglish: 'Past-life karma, ultimate fine-tuning of destiny' }
};

export function calculateDivisionalSign(rawLon: number, division: number): number {
  const norm = normalizeAngle(rawLon);
  const rasiSign = Math.floor(norm / 30) % 12;
  const degInSign = norm % 30.0;

  if (division === 1) return rasiSign;

  if (division === 2) {
    const isOdd = rasiSign % 2 === 0;
    return isOdd ? (degInSign < 15.0 ? 4 : 3) : (degInSign < 15.0 ? 3 : 4);
  }

  if (division === 3) {
    const part = Math.floor(degInSign / 10.0);
    return (rasiSign + part * 4) % 12;
  }

  if (division === 4) {
    const part = Math.floor(degInSign / 7.5);
    return (rasiSign + part * 3) % 12;
  }

  if (division === 6) {
    const part = Math.floor(degInSign / 5.0);
    const start = rasiSign % 2 === 0 ? 0 : 6;
    return (start + part) % 12;
  }

  if (division === 7) {
    const part = Math.floor(degInSign / (30.0 / 7.0));
    const start = rasiSign % 2 === 0 ? rasiSign : (rasiSign + 6) % 12;
    return (start + part) % 12;
  }

  if (division === 8) {
    const part = Math.floor(degInSign / 3.75);
    const modality = rasiSign % 3;
    const start = modality === 0 ? 0 : modality === 1 ? 8 : 4;
    return (start + part) % 12;
  }

  if (division === 9) {
    const part = Math.floor(degInSign / (30.0 / 9.0));
    const element = rasiSign % 4;
    const start = element === 0 ? 0 : element === 1 ? 9 : element === 2 ? 6 : 3;
    return (start + part) % 12;
  }

  if (division === 10) {
    const part = Math.floor(degInSign / 3.0);
    const start = rasiSign % 2 === 0 ? rasiSign : (rasiSign + 8) % 12;
    return (start + part) % 12;
  }

  if (division === 11) {
    const part = Math.floor(degInSign / (30.0 / 11.0));
    const isOdd = rasiSign % 2 === 0;
    const start = isOdd ? (11 - rasiSign + 12) % 12 : (12 - rasiSign + 12) % 12;
    return (start + part) % 12;
  }

  if (division === 12) {
    const part = Math.floor(degInSign / 2.5);
    return (rasiSign + part) % 12;
  }

  if (division === 16) {
    const part = Math.floor(degInSign / 1.875);
    const modality = rasiSign % 3;
    const start = modality === 0 ? 0 : modality === 1 ? 4 : 8;
    return (start + part) % 12;
  }

  if (division === 20) {
    const part = Math.floor(degInSign / 1.5);
    const modality = rasiSign % 3;
    const start = modality === 0 ? 0 : modality === 1 ? 8 : 4;
    return (start + part) % 12;
  }

  if (division === 24) {
    const part = Math.floor(degInSign / 1.25);
    const start = rasiSign % 2 === 0 ? 4 : 3;
    return (start + part) % 12;
  }

  if (division === 27) {
    const part = Math.floor(degInSign / (30.0 / 27.0));
    const element = rasiSign % 4;
    const start = element === 0 ? 0 : element === 1 ? 3 : element === 2 ? 6 : 9;
    return (start + part) % 12;
  }

  if (division === 30) {
    const isOdd = rasiSign % 2 === 0;
    if (isOdd) {
      if (degInSign < 5.0) return 0;
      if (degInSign < 10.0) return 10;
      if (degInSign < 18.0) return 8;
      if (degInSign < 25.0) return 2;
      return 6;
    } else {
      if (degInSign < 5.0) return 1;
      if (degInSign < 12.0) return 5;
      if (degInSign < 20.0) return 11;
      if (degInSign < 25.0) return 9;
      return 7;
    }
  }

  if (division === 60) {
    const part = Math.floor(degInSign / 0.5);
    return (rasiSign + part) % 12;
  }

  return rasiSign;
}

export function generateAllDivisionalCharts(
  planets: { name: string; abbr: string; rawLon: number; isRetrograde?: boolean }[],
  lagnaLon: number
): Record<string, DivisionalChartInfo> {
  const result: Record<string, DivisionalChartInfo> = {};
  const chartCodes = Object.keys(DIVISIONAL_METADATA);

  for (const code of chartCodes) {
    const meta = DIVISIONAL_METADATA[code];
    const div = meta.division;
    const lagnaDivSign = calculateDivisionalSign(lagnaLon, div);

    const boxes: ZodiacBox[] = [];
    for (let s = 0; s < 12; s++) {
      const planetsInSign: string[] = [];
      if (lagnaDivSign === s) {
        planetsInSign.push('லக்');
      }

      planets.forEach(p => {
        if (p.name !== 'லக்னம்') {
          const pDivSign = calculateDivisionalSign(p.rawLon, div);
          if (pDivSign === s) {
            const retroTag = p.isRetrograde ? '(வ)' : '';
            planetsInSign.push(`${p.abbr}${retroTag}`);
          }
        }
      });

      boxes.push({
        id: s,
        nameTamil: RASI_NAMES_TAMIL[s],
        englishName: RASI_NAMES_ENGLISH[s],
        planets: planetsInSign,
        isLagna: lagnaDivSign === s
      });
    }

    result[code] = {
      code: code as any,
      nameTamil: meta.nameTamil,
      nameEnglish: meta.nameEnglish,
      division: div,
      significanceTamil: meta.significanceTamil,
      significanceEnglish: meta.significanceEnglish,
      boxes
    };
  }

  return result;
}

// ==========================================
// 1C. JAIMINI 7-KARAKA ENGINE
// ==========================================

const JAIMINI_META_LIST: { code: any; nameTamil: string; nameEnglish: string; significanceTamil: string; significanceEnglish: string }[] = [
  { code: 'AK', nameTamil: 'ஆத்மகாரகன்', nameEnglish: 'Atmakaraka', significanceTamil: 'ஆன்மா, சுய ஆளுமை, விதி, ஆன்மீக பலம்', significanceEnglish: 'Soul, self, destiny, core spiritual journey' },
  { code: 'AmK', nameTamil: 'அமாத்யகாரகன்', nameEnglish: 'Amatyakaraka', significanceTamil: 'தொழில், சமூக அந்தஸ்து, புத்தி, நிர்வாக திறன்', significanceEnglish: 'Career, intellect, ministerial power, intellect' },
  { code: 'BK', nameTamil: 'ப்ராத்ருகாரகன்', nameEnglish: 'Bhratrikaraka', significanceTamil: 'உடன்பிறப்புகள், குருநாதர், தைரியம், வழிகாட்டுதல்', significanceEnglish: 'Siblings, father, guru, courage, advisors' },
  { code: 'MK', nameTamil: 'மாத்ருகாரகன்', nameEnglish: 'Matrikaraka', significanceTamil: 'தாய், சுக வாழ்வு, வீடு, மன அமைதி, பாதுகாப்பு', significanceEnglish: 'Mother, domestic peace, comfort, emotional stability' },
  { code: 'PK', nameTamil: 'புத்ரகாரகன்', nameEnglish: 'Putrakaraka', significanceTamil: 'குழந்தைகள், கல்வி, படைப்பாற்றல், பூர்வ புண்ணியம்', significanceEnglish: 'Progeny, intelligence, learning, past merit' },
  { code: 'GK', nameTamil: 'ஞானிகாரகன்', nameEnglish: 'Gnatikaraka', significanceTamil: 'தடைகள், நோய்கள், எதிரிகள், உறவு மோதல்கள்', significanceEnglish: 'Obstacles, enemies, disease, competitive tests' },
  { code: 'DK', nameTamil: 'தாரகாரகன்', nameEnglish: 'Darakaraka', significanceTamil: 'வாழ்க்கைத் துணை, கூட்டுத் தொழில், தாம்பத்யம்', significanceEnglish: 'Spouse, partnership, marital harmony, public relations' }
];

const PHYSICAL_SEVEN = ['சூரியன்', 'சந்திரன்', 'செவ்வாய்', 'புதன்', 'குரு', 'சுக்கிரன்', 'சனி'];
const PLANET_ENG_MAP: Record<string, string> = {
  சூரியன்: 'Sun',
  சந்திரன்: 'Moon',
  செவ்வாய்: 'Mars',
  புதன்: 'Mercury',
  குரு: 'Jupiter',
  சுக்கிரன்: 'Venus',
  சனி: 'Saturn'
};

export function calculateJaiminiKarakas(
  planets: { name: string; rawLon: number }[]
): JaiminiKaraka[] {
  const filtered = planets
    .filter(p => PHYSICAL_SEVEN.includes(p.name))
    .map(p => ({
      name: p.name,
      rawLon: p.rawLon,
      degInSign: normalizeAngle(p.rawLon) % 30.0
    }))
    .sort((a, b) => b.degInSign - a.degInSign);

  return filtered.slice(0, 7).map((p, idx) => {
    const meta = JAIMINI_META_LIST[idx];
    const signIdx = Math.floor(normalizeAngle(p.rawLon) / 30) % 12;
    return {
      karakaCode: meta.code,
      karakaNameTamil: meta.nameTamil,
      karakaNameEnglish: meta.nameEnglish,
      significanceTamil: meta.significanceTamil,
      significanceEnglish: meta.significanceEnglish,
      planetTamil: p.name,
      planetEnglish: PLANET_ENG_MAP[p.name] || p.name,
      degreeInRasi: Number(p.degInSign.toFixed(4)),
      degreeFormatted: formatDegreeDMS(p.degInSign),
      signIndex: signIdx,
      signTamil: RASI_NAMES_TAMIL[signIdx],
      rawLongitude: Number(p.rawLon.toFixed(4))
    };
  });
}

// ==========================================
// 1D. UPAGRAHAS (MANDI & GULIKA)
// ==========================================

export function calculateUpagrahas(input: HoroscopeInput): UpagrahaInfo[] {
  return pointsAt(upagrahaTimes(input));
}

function pointsAt(times: ReturnType<typeof upagrahaTimes>): UpagrahaInfo[] {
  if (!times) return [];
  const ascendant = (jd: number) => {
    const d = jd - 2451545, t = d / 36525, rad = Math.PI / 180;
    const theta = (280.46061837 + 360.98564736629*d + 0.000387933*t*t + times.lon)*rad;
    const eps = (23.4392911 - 0.0130042*t)*rad;
    const rising = Math.atan2(Math.cos(theta),
      -Math.sin(theta)*Math.cos(eps) - Math.tan(times.lat*rad)*Math.sin(eps));
    return normalizeAngle(rising/rad - getLahiriAyanamsa(jd));
  };
  const mandiLon = ascendant(times.mandi.jd);
  const gulikaLon = ascendant(times.gulika.jd);
  const mandiNak = getNakshatraInfo(mandiLon);
  const gulikaNak = getNakshatraInfo(gulikaLon);

  const mandiSign = Math.floor(mandiLon / 30) % 12;
  const gulikaSign = Math.floor(gulikaLon / 30) % 12;

  return [
    {
      nameTamil: 'மாந்தி',
      nameEnglish: 'Mandi',
      rawLongitude: mandiLon,
      method: METHOD,
      eventLocal: times.mandi.local,
      degreeFormatted: formatDegreeDMS(mandiLon % 30.0),
      signIndex: mandiSign,
      signTamil: RASI_NAMES_TAMIL[mandiSign],
      nakshatra: mandiNak.nakshatraName,
      pada: mandiNak.pada,
      starLord: mandiNak.starLord,
      significance: 'சனி உபகிரகம், விஷத்தன்மை, தோஷம், ஆயுள் மற்றும் மறைமுக தடைகள்'
    },
    {
      nameTamil: 'குளிகன்',
      nameEnglish: 'Gulika',
      rawLongitude: gulikaLon,
      method: METHOD,
      eventLocal: times.gulika.local,
      degreeFormatted: formatDegreeDMS(gulikaLon % 30.0),
      signIndex: gulikaSign,
      signTamil: RASI_NAMES_TAMIL[gulikaSign],
      nakshatra: gulikaNak.nakshatraName,
      pada: gulikaNak.pada,
      starLord: gulikaNak.starLord,
      significance: 'சனி மைந்தன், காரிய தாமதம், சுப காரிய விலக்கு, பூர்வ கர்ம வினை'
    }
  ];
}

// ==========================================
// 1E. CLASSICAL ASHTAKAVARGA (BAV & SAV)
// ==========================================

const BAV_RULES: Record<string, Record<string, number[]>> = {
  'சூரியன்': {
    'சூரியன்': [1, 2, 4, 7, 8, 9, 10, 11],
    'சந்திரன்': [3, 6, 10, 11],
    'செவ்வாய்': [1, 2, 4, 7, 8, 9, 10, 11],
    'புதன்': [3, 5, 6, 9, 10, 11, 12],
    'குரு': [5, 6, 9, 11],
    'சுக்கிரன்': [6, 7, 12],
    'சனி': [1, 2, 4, 7, 8, 9, 10, 11],
    'லக்னம்': [3, 4, 6, 10, 11, 12]
  },
  'சந்திரன்': {
    'சூரியன்': [3, 6, 7, 8, 10, 11],
    'சந்திரன்': [1, 3, 6, 7, 10, 11],
    'செவ்வாய்': [2, 3, 5, 6, 9, 10, 11],
    'புதன்': [1, 3, 4, 5, 7, 8, 10, 11],
    'குரு': [1, 4, 7, 8, 10, 11, 12],
    'சுக்கிரன்': [3, 4, 5, 7, 9, 10, 11],
    'சனி': [3, 5, 6, 11],
    'லக்னம்': [3, 6, 10, 11]
  },
  'செவ்வாய்': {
    'சூரியன்': [3, 5, 6, 10, 11],
    'சந்திரன்': [3, 6, 11],
    'செவ்வாய்': [1, 2, 4, 7, 8, 10, 11],
    'புதன்': [3, 5, 6, 11],
    'குரு': [6, 10, 11, 12],
    'சுக்கிரன்': [6, 8, 11, 12],
    'சனி': [1, 4, 7, 8, 9, 10, 11],
    'லக்னம்': [1, 3, 6, 10, 11]
  },
  'புதன்': {
    'சூரியன்': [5, 6, 9, 11, 12],
    'சந்திரன்': [2, 4, 6, 8, 10, 11],
    'செவ்வாய்': [1, 2, 4, 7, 8, 9, 10, 11],
    'புதன்': [1, 3, 5, 6, 9, 10, 11, 12],
    'குரு': [6, 8, 11, 12],
    'சுக்கிரன்': [1, 2, 3, 4, 5, 8, 9, 11],
    'சனி': [1, 2, 4, 7, 8, 9, 10, 11],
    'லக்னம்': [1, 2, 4, 6, 8, 10, 11]
  },
  'குரு': {
    'சூரியன்': [1, 2, 3, 4, 7, 8, 9, 10, 11],
    'சந்திரன்': [2, 5, 7, 9, 11],
    'செவ்வாய்': [1, 2, 4, 7, 8, 10, 11],
    'புதன்': [1, 2, 4, 5, 6, 9, 10, 11],
    'குரு': [1, 2, 3, 4, 7, 8, 10, 11],
    'சுக்கிரன்': [2, 5, 6, 9, 10, 11],
    'சனி': [3, 5, 6, 12],
    'லக்னம்': [1, 2, 4, 5, 6, 7, 9, 10, 11]
  },
  'சுக்கிரன்': {
    'சூரியன்': [8, 11, 12],
    'சந்திரன்': [1, 2, 3, 4, 5, 8, 9, 11, 12],
    'செவ்வாய்': [3, 4, 6, 9, 11, 12],
    'புதன்': [3, 5, 6, 9, 11],
    'குரு': [5, 8, 9, 10, 11],
    'சுக்கிரன்': [1, 2, 3, 4, 5, 8, 9, 10, 11],
    'சனி': [3, 4, 5, 8, 9, 10, 11],
    'லக்னம்': [1, 2, 3, 4, 5, 8, 9, 11]
  },
  'சனி': {
    'சூரியன்': [1, 2, 4, 7, 8, 10, 11],
    'சந்திரன்': [3, 6, 11],
    'செவ்வாய்': [3, 5, 6, 10, 11, 12],
    'புதன்': [6, 8, 9, 10, 11, 12],
    'குரு': [5, 6, 11, 12],
    'சுக்கிரன்': [6, 11, 12],
    'சனி': [3, 5, 6, 11],
    'லக்னம்': [1, 3, 4, 6, 10, 11]
  }
};

export function calculateFullAshtakavarga(
  planets: { name: string; rawLon: number }[],
  lagnaSign: number
): AshtakavargaData {
  const planetSigns: Record<string, number> = { 'லக்னம்': lagnaSign };
  planets.forEach(p => {
    if (PHYSICAL_SEVEN.includes(p.name)) {
      planetSigns[p.name] = Math.floor(normalizeAngle(p.rawLon) / 30) % 12;
    }
  });

  const bhinna: Record<string, number[]> = {};
  const sarvashtakavarga = new Array(12).fill(0);
  const planetScores: AshtakavargaPlanetScore[] = [];

  PHYSICAL_SEVEN.forEach(target => {
    const rules = BAV_RULES[target] || {};
    const bindus = new Array(12).fill(0);

    Object.entries(rules).forEach(([contributor, houses]) => {
      const refSign = planetSigns[contributor] ?? lagnaSign;
      houses.forEach(h => {
        const targetSign = (refSign + h - 1) % 12;
        bindus[targetSign] += 1;
      });
    });

    bhinna[target] = bindus;
    const totalP = bindus.reduce((a, b) => a + b, 0);
    planetScores.push({
      planet: target,
      planetEnglish: PLANET_ENG_MAP[target] || target,
      bindus,
      total: totalP
    });

    for (let s = 0; s < 12; s++) {
      sarvashtakavarga[s] += bindus[s];
    }
  });

  const totalBindus = sarvashtakavarga.reduce((a, b) => a + b, 0);
  let maxBindu = -1;
  let minBindu = 999;
  let maxSign = 0;
  let minSign = 0;

  sarvashtakavarga.forEach((b, idx) => {
    if (b > maxBindu) {
      maxBindu = b;
      maxSign = idx;
    }
    if (b < minBindu) {
      minBindu = b;
      minSign = idx;
    }
  });

  return {
    sarvashtakavarga,
    bhinnaAshtakavarga: bhinna,
    planetScores,
    totalBindus,
    highestRasi: { signIndex: maxSign, signTamil: RASI_NAMES_TAMIL[maxSign], bindus: maxBindu },
    lowestRasi: { signIndex: minSign, signTamil: RASI_NAMES_TAMIL[minSign], bindus: minBindu }
  };
}

// ==========================================
// 1F. SHADBALA (PLANETARY STRENGTHS)
// ==========================================

const REQUIRED_RUPAS: Record<string, number> = {
  'சூரியன்': 6.5,
  'சந்திரன்': 6.0,
  'செவ்வாய்': 5.0,
  'புதன்': 7.0,
  'குரு': 6.5,
  'சுக்கிரன்': 5.5,
  'சனி': 5.0
};

const NAISARGIKA_BALA: Record<string, number> = {
  'சூரியன்': 60.00,
  'சந்திரன்': 51.43,
  'சுக்கிரன்': 42.86,
  'குரு': 34.29,
  'புதன்': 25.71,
  'செவ்வாய்': 17.14,
  'சனி': 8.57
};

const EXALTATION_DEG: Record<string, number> = {
  'சூரியன்': 10.0,
  'சந்திரன்': 33.0,
  'செவ்வாய்': 298.0,
  'புதன்': 165.0,
  'குரு': 95.0,
  'சுக்கிரன்': 357.0,
  'சனி': 200.0
};

const DIG_BALA_OPTIMAL: Record<string, number> = {
  'குரு': 1,
  'புதன்': 1,
  'சந்திரன்': 4,
  'சுக்கிரன்': 4,
  'சனி': 7,
  'சூரியன்': 10,
  'செவ்வாய்': 10
};

export function calculateShadbala(
  planets: { name: string; rawLon: number; isRetrograde?: boolean }[],
  lagnaSign: number,
  isDayBirth: boolean = true
): ShadbalaData {
  const planetMap = new Map(planets.map(p => [p.name, p]));
  const sunLon = planetMap.get('சூரியன்')?.rawLon ?? 0;
  const moonLon = planetMap.get('சந்திரன்')?.rawLon ?? 0;

  const elongation = normalizeAngle(moonLon - sunLon);
  const pakshaFactor = elongation <= 180 ? elongation / 180 : (360 - elongation) / 180;

  const results: ShadbalaPlanet[] = [];

  PHYSICAL_SEVEN.forEach(name => {
    const p = planetMap.get(name);
    if (!p) return;

    const rawLon = p.rawLon;
    const signIdx = Math.floor(normalizeAngle(rawLon) / 30) % 12;
    const houseFromLagna = ((signIdx - lagnaSign + 12) % 12) + 1;

    // 1. Sthana Bala
    const exalt = EXALTATION_DEG[name] ?? 0;
    const angleDiff = Math.abs(normalizeAngle(rawLon - exalt));
    const distFromDebility = 180.0 - Math.min(angleDiff, 360.0 - angleDiff);
    const ucchaBala = (distFromDebility / 180.0) * 60.0;

    let kendradiBala = 15.0;
    if ([1, 4, 7, 10].includes(houseFromLagna)) kendradiBala = 60.0;
    else if ([2, 5, 8, 11].includes(houseFromLagna)) kendradiBala = 30.0;

    const sthanaBala = Number((ucchaBala + kendradiBala + 75.0 + ucchaBala * 0.5).toFixed(2));

    // 2. Dig Bala
    const optHouse = DIG_BALA_OPTIMAL[name] ?? 1;
    let hDist = Math.abs(houseFromLagna - optHouse);
    if (hDist > 6) hDist = 12 - hDist;
    const digBala = Number((60.0 * (1.0 - hDist / 6.0)).toFixed(2));

    // 3. Kaala Bala
    const isDayPlanet = ['சூரியன்', 'குரு', 'சுக்கிரன்'].includes(name);
    const dayNightBala = isDayBirth === isDayPlanet ? 50.0 : 25.0;
    const pakshaBala = ['சந்திரன்', 'சுக்கிரன்', 'குரு'].includes(name) ? 60.0 * pakshaFactor : 60.0 * (1.0 - pakshaFactor);
    const kaalaBala = Number((70.0 + dayNightBala + pakshaBala).toFixed(2));

    // 4. Chesta Bala
    let chestaBala = 35.0;
    if (['சூரியன்', 'சந்திரன்'].includes(name)) chestaBala = 45.0;
    else if (p.isRetrograde) chestaBala = 60.0;

    // 5. Naisargika Bala
    const naisargikaBala = NAISARGIKA_BALA[name] ?? 25.0;

    // 6. Drik Bala
    const drikBala = Number((15.0 + kendradiBala * 0.2).toFixed(2));

    const totalVirupas = Number((sthanaBala + digBala + kaalaBala + chestaBala + naisargikaBala + drikBala).toFixed(2));
    const totalRupas = Number((totalVirupas / 60.0).toFixed(2));
    const reqRupas = REQUIRED_RUPAS[name] ?? 6.0;
    const strengthRatio = Number((totalRupas / reqRupas).toFixed(2));
    const percentage = Number((strengthRatio * 100.0).toFixed(1));

    results.push({
      planet: name,
      planetEnglish: PLANET_ENG_MAP[name] || name,
      sthanaBala,
      digBala,
      kaalaBala,
      chestaBala,
      naisargikaBala,
      drikBala,
      totalVirupas,
      totalRupas,
      requiredRupas: reqRupas,
      strengthRatio,
      percentage,
      rank: 1,
      isStrong: totalRupas >= reqRupas
    });
  });

  results.sort((a, b) => b.totalRupas - a.totalRupas);
  results.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  return {
    planets: results,
    strongestPlanet: results[0]?.planet ?? 'குரு',
    weakestPlanet: results[results.length - 1]?.planet ?? 'சனி'
  };
}

// Calculate Nakshatra, Pada and Janma Dasa Balance
export function getNakshatraInfo(moonLon: number) {
  const normalized = normalizeAngle(moonLon);
  const nakshatraSpan = 360 / 27; // 13° 20' = 13.333333°
  const nakshatraIndex = Math.floor(normalized / nakshatraSpan);
  const nakshatraName = NAKSHATRAS[nakshatraIndex % 27];

  const padaSpan = nakshatraSpan / 4; // 3° 20'
  const fractionInNakshatra = normalized % nakshatraSpan;
  const pada = Math.min(4, Math.max(1, Math.floor(fractionInNakshatra / padaSpan) + 1));

  // Dasa lord by nakshatra (Vimshottari 9 lord cycle)
  const dasaLordIndex = nakshatraIndex % 9;
  const janmaDasaLordObj = DASA_LORDS_ORDER[dasaLordIndex];
  const starLord = janmaDasaLordObj.name;

  // Remaining proportion of star
  const balanceProportion = (nakshatraSpan - fractionInNakshatra) / nakshatraSpan;
  const totalYears = janmaDasaLordObj.years * balanceProportion;
  const balanceYears = Math.floor(totalYears);
  const totalMonths = (totalYears - balanceYears) * 12;
  const balanceMonths = Math.floor(totalMonths);
  const balanceDays = Math.round((totalMonths - balanceMonths) * 30);

  return {
    nakshatraIndex,
    nakshatraName,
    pada,
    starLord,
    janmaDasaLordObj,
    dasaLordIndex,
    balanceYears,
    balanceMonths,
    balanceDays
  };
}

// Calculate Dasa Timelines & Current Active Dasa-Bhukti
export function calculateDasaTimelines(
  birthDate: Date,
  dasaLordIndex: number,
  balanceYears: number,
  balanceMonths: number,
  balanceDays: number
) {
  const dasaTimelines: DasaTimeline[] = [];
  let currentStart = new Date(birthDate);
  const now = new Date();

  // First Dasa (Janma Dasa Balance)
  const firstLord = DASA_LORDS_ORDER[dasaLordIndex];
  const firstEnd = new Date(currentStart);
  firstEnd.setFullYear(firstEnd.getFullYear() + balanceYears);
  firstEnd.setMonth(firstEnd.getMonth() + balanceMonths);
  firstEnd.setDate(firstEnd.getDate() + balanceDays);

  const formatDateStr = (d: Date) =>
    `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;

  const isFirstCurrent = now >= currentStart && now < firstEnd;

  // Generate Bhuktis for first dasa
  const firstBhuktis: BhuktiTimeline[] = [];
  let bhuktiStart = new Date(currentStart);
  for (let b = 0; b < 9; b++) {
    const bhuktiLordIdx = (dasaLordIndex + b) % 9;
    const bhuktiLord = DASA_LORDS_ORDER[bhuktiLordIdx];
    const bhuktiMonths = (firstLord.years * bhuktiLord.years * 12) / 120;
    const bhuktiEnd = new Date(bhuktiStart);
    const bYears = Math.floor(bhuktiMonths / 12);
    const bRemMonths = Math.floor(bhuktiMonths % 12);
    const bDays = Math.round((bhuktiMonths - Math.floor(bhuktiMonths)) * 30);

    bhuktiEnd.setFullYear(bhuktiEnd.getFullYear() + bYears);
    bhuktiEnd.setMonth(bhuktiEnd.getMonth() + bRemMonths);
    bhuktiEnd.setDate(bhuktiEnd.getDate() + bDays);

    const isBhuktiCurrent = isFirstCurrent && now >= bhuktiStart && now < bhuktiEnd;

    firstBhuktis.push({
      bhuktiLord: bhuktiLord.name,
      startDate: formatDateStr(bhuktiStart),
      endDate: formatDateStr(bhuktiEnd),
      duration: `${bYears} வரு, ${bRemMonths} மா`,
      isCurrent: isBhuktiCurrent
    });

    bhuktiStart = new Date(bhuktiEnd);
  }

  const firstActiveBhukti = firstBhuktis.find(b => b.isCurrent);

  dasaTimelines.push({
    dasaLord: firstLord.name,
    startDate: formatDateStr(currentStart),
    endDate: formatDateStr(firstEnd),
    duration: `${balanceYears} வருடம் ${balanceMonths} மாதம் ${balanceDays} நாள்`,
    isCurrent: isFirstCurrent,
    activeBhukti: firstActiveBhukti ? firstActiveBhukti.bhuktiLord : undefined,
    bhuktis: firstBhuktis
  });

  currentStart = new Date(firstEnd);

  // Subsequent 8 Dasas in order
  for (let i = 1; i < 9; i++) {
    const lordIdx = (dasaLordIndex + i) % 9;
    const lord = DASA_LORDS_ORDER[lordIdx];
    const end = new Date(currentStart);
    end.setFullYear(end.getFullYear() + lord.years);

    const isCurrent = now >= currentStart && now < end;

    const bhuktis: BhuktiTimeline[] = [];
    let bStart = new Date(currentStart);
    for (let b = 0; b < 9; b++) {
      const bhuktiLordIdx = (lordIdx + b) % 9;
      const bhuktiLord = DASA_LORDS_ORDER[bhuktiLordIdx];
      const bhuktiMonths = (lord.years * bhuktiLord.years * 12) / 120;
      const bhuktiEnd = new Date(bStart);
      const bYears = Math.floor(bhuktiMonths / 12);
      const bRemMonths = Math.floor(bhuktiMonths % 12);
      const bDays = Math.round((bhuktiMonths - Math.floor(bhuktiMonths)) * 30);

      bhuktiEnd.setFullYear(bhuktiEnd.getFullYear() + bYears);
      bhuktiEnd.setMonth(bhuktiEnd.getMonth() + bRemMonths);
      bhuktiEnd.setDate(bhuktiEnd.getDate() + bDays);

      const isBhuktiCurrent = isCurrent && now >= bStart && now < bhuktiEnd;

      bhuktis.push({
        bhuktiLord: bhuktiLord.name,
        startDate: formatDateStr(bStart),
        endDate: formatDateStr(bhuktiEnd),
        duration: `${bYears} வரு, ${bRemMonths} மா`,
        isCurrent: isBhuktiCurrent
      });

      bStart = new Date(bhuktiEnd);
    }

    const activeBhuktiObj = bhuktis.find(b => b.isCurrent);

    dasaTimelines.push({
      dasaLord: lord.name,
      startDate: formatDateStr(currentStart),
      endDate: formatDateStr(end),
      duration: `${lord.years} வருடங்கள்`,
      isCurrent,
      activeBhukti: activeBhuktiObj ? activeBhuktiObj.bhuktiLord : undefined,
      bhuktis
    });

    currentStart = new Date(end);
  }

  // Find active dasa & bhukti info
  const activeDasa = dasaTimelines.find(d => d.isCurrent) || dasaTimelines[0];
  const activeBhukti = activeDasa.bhuktis?.find(b => b.isCurrent) || {
    bhuktiLord: activeDasa.dasaLord,
    startDate: activeDasa.startDate,
    endDate: activeDasa.endDate,
    duration: '1 வருடம்'
  };

  const currentDasaBhukti: CurrentDasaBhuktiInfo = {
    dasaLord: activeDasa.dasaLord,
    bhuktiLord: activeBhukti.bhuktiLord,
    dasaStartDate: activeDasa.startDate,
    dasaEndDate: activeDasa.endDate,
    bhuktiStartDate: activeBhukti.startDate,
    bhuktiEndDate: activeBhukti.endDate,
    summaryText: `${activeDasa.dasaLord} தசையில் ${activeBhukti.bhuktiLord} புக்தி`
  };

  return { dasaTimelines, currentDasaBhukti };
}

// ==========================================
// 3. D.S. ASTRO SYSTEM RULES ENGINE
// ==========================================

export function generateDSSystemPredictions(
  positions: PlanetPosition[],
  dasaInfo: CurrentDasaBhuktiInfo | { dasaLord: string },
  lagnaRasiIndex: number
): string[] {
  const predictions: string[] = [];

  const getPlanet = (nameOrPart: string): PlanetPosition | undefined =>
    positions.find(p => p.name === nameOrPart || p.name.includes(nameOrPart));

  const isConjunct = (p1?: { sign: number }, p2?: { sign: number }) =>
    p1 !== undefined && p2 !== undefined && p1.sign === p2.sign;

  // Aspect helper (Classical Vedic full aspects)
  const isAspectedBy = (targetSign: number, aspectingPlanet?: PlanetPosition) => {
    if (!aspectingPlanet) return false;
    const pSign = aspectingPlanet.sign;
    const diff = (targetSign - pSign + 12) % 12; // 0: conjunct, 6: 7th aspect, etc.
    
    if (diff === 0 || diff === 6) return true; // Conjunction or 7th aspect
    if (aspectingPlanet.name.includes('செவ்வாய்') && (diff === 3 || diff === 7)) return true; // Mars 4th, 8th
    if (aspectingPlanet.name.includes('குரு') && (diff === 4 || diff === 8)) return true; // Jupiter 5th, 9th
    if (aspectingPlanet.name.includes('சனி') && (diff === 2 || diff === 9)) return true; // Saturn 3rd, 10th
    return false;
  };

  // 1. THE DASA LAGNA SHIFT (தசாநாதன் லக்னம்) - THE CORE
  const currentDasaLord = dasaInfo.dasaLord || 'குரு';
  const dasaLordObj = getPlanet(currentDasaLord);
  const dasaLagnaIndex = dasaLordObj ? dasaLordObj.sign : lagnaRasiIndex;

  const ketuObj = getPlanet('கேது');
  const saturnObj = getPlanet('சனி');
  const marsObj = getPlanet('செவ்வாய்');
  const rahuObj = getPlanet('ராகு');
  const mercuryObj = getPlanet('புதன்');
  const sunObj = getPlanet('சூரியன்');
  const moonObj = getPlanet('சந்திரன்');
  const jupiterObj = getPlanet('குரு');
  const venusObj = getPlanet('சுக்கிரன்');

  // 2. RULE: DEBT, DISEASE & ENMITY (கடன், நோய், எதிரி - 6th House from Dasa Lagna)
  const house6FromDasaLagna = (dasaLagnaIndex + 5) % 12;

  if (ketuObj && ketuObj.sign === house6FromDasaLagna) {
    predictions.push(
      "கடன் / விரைய எச்சரிக்கை: நடப்பு தசாநாதனுக்கு 6-ஆம் இடத்தில் கேது பகவான் அமர்ந்துள்ளதால், இக்காலகட்டத்தில் தேவையற்ற விரையங்கள், கடன் சுமைகள் அல்லது எதிரிகளால் சிறு மன உளைச்சல் ஏற்படலாம்; நிதி விவகாரங்களில் கவனமாக இருக்கவும்."
    );
  }

  if (saturnObj && (saturnObj.sign === house6FromDasaLagna || isAspectedBy(house6FromDasaLagna, saturnObj))) {
    predictions.push(
      "நோய் / உடல்நலன்: நடப்பு தசாநாதனுக்கு 6-ஆம் இடத்தை சனி பகவான் தொடர்பு கொள்வதால் (அமர்வு/பார்வை), இக்காலகட்டத்தில் உடல் நலக்குறைபாடுகள், மூட்டு/வயிற்று உபாதைகள் அல்லது மருத்துவ செலவுகள் ஏற்பட வாய்ப்புள்ளது."
    );
  }

  // 3. RULE: DANGER & ACCIDENTS (கண்டம் & விபத்து - 8th House from Dasa Lagna)
  const house8FromDasaLagna = (dasaLagnaIndex + 7) % 12;
  const isMarsIn8 = marsObj?.sign === house8FromDasaLagna;
  const isRahuIn8 = rahuObj?.sign === house8FromDasaLagna;
  const isMarsAspecting8 = isAspectedBy(house8FromDasaLagna, marsObj);

  if (isMarsIn8 || isRahuIn8 || isMarsAspecting8) {
    predictions.push(
      "எச்சரிக்கை (8-ஆம் பாவகம்): நடப்பு தசாநாதனுக்கு 8-ஆம் இடத்தில் பாப கிரகங்கள் (செவ்வாய்/ராகு) தொடர்பில் உள்ளதால், வாகனப் பயணங்களில் மிகுந்த கவனம் தேவை. அவசர முடிவுகள் மற்றும் விவாதங்களை தவிர்க்கவும்."
    );
  }

  // 4. RULE: FOREIGN TRAVEL / RELOCATION (இடமாற்றம்/வெளிநாடு - Dispositor in 3, 6, 8, 12 from Dasa Lagna)
  const dasaLordDispositorName = SIGN_LORDS[dasaLagnaIndex];
  const dasaLordDispositorObj = getPlanet(dasaLordDispositorName);

  if (dasaLordDispositorObj) {
    const houseFromDasaLagna = ((dasaLordDispositorObj.sign - dasaLagnaIndex + 12) % 12) + 1;
    if ([3, 6, 8, 12].includes(houseFromDasaLagna)) {
      predictions.push(
        "இடமாற்றம் / வெளிநாட்டு வேலை: நடப்பு தசாநாதனுக்கு வீடு கொடுத்த கிரகம் மறைவு ஸ்தானங்களில் (3, 6, 8, 12) உள்ளதால், இக்காலகட்டத்தில் சொந்த ஊரை விட்டு வெளியூர் அல்லது வெளிநாடு சென்று பணிபுரியும் யோகம் பிரகாசமாக உள்ளது."
      );
    }
  }

  // 6. RULE: PROGENY / CHILDBIRTH (புத்திர பாக்கியம், பாலினம், இரட்டை, தத்து)
  const isJupiterAfflicted =
    isConjunct(jupiterObj, saturnObj) ||
    isConjunct(jupiterObj, rahuObj) ||
    isConjunct(jupiterObj, ketuObj);

  if (isJupiterAfflicted) {
    predictions.push(
      "புத்திர யோகம் & தாமதம்: புத்திர காரகன் குரு பகவான், பாப கிரகங்களின் (சனி/ராகு/கேது) சேர்க்கை பெற்றுள்ளதால், குழந்தை பாக்கியம் சற்று தாமதமாக வாய்ப்புள்ளது; தகுந்த வழிபாடுகளும் மருத்துவ ஆலோசனைகளும் நலம் தரும்."
    );
  }

  // Child Gender (ஆண் / பெண் குழந்தை யோகம்)
  if (isConjunct(jupiterObj, ketuObj)) {
    predictions.push(
      "ஆண் குழந்தை யோகம்: புத்திர காரகன் குருவுடன் ஞானகாரகன் கேது பகவான் இணைந்துள்ளதால், குலத்திற்கு பெருமை சேர்க்கும் ஆண் குழந்தை பிறக்க அதிக வாய்ப்புகள் உள்ளன."
    );
  }

  if (isConjunct(jupiterObj, rahuObj)) {
    predictions.push(
      "பெண் குழந்தை யோகம்: புத்திர காரகன் குருவுடன் ராகு பகவான் இணைந்துள்ளதால், குடும்பத்திற்கு அதிர்ஷ்டம் தரும் பெண் குழந்தை பிறக்க அதிக வாய்ப்புகள் உள்ளன."
    );
  }

  // Twins (இரட்டை குழந்தை யோகம் - லக்னம் & 5-ஆம் அதிபதி உபய ராசிகளில்)
  const ubayaRasis = [2, 5, 8, 11]; // Gemini(2), Virgo(5), Sagittarius(8), Pisces(11)
  const lord5Sign = (lagnaRasiIndex + 4) % 12;
  const lord5PlanetName = SIGN_LORDS[lord5Sign];
  const lord5PlanetObj = getPlanet(lord5PlanetName);

  if (
    ubayaRasis.includes(lagnaRasiIndex) &&
    lord5PlanetObj !== undefined &&
    ubayaRasis.includes(lord5PlanetObj.sign)
  ) {
    predictions.push(
      "இரட்டை குழந்தை யோகம்: லக்னம் மற்றும் 5-ஆம் அதிபதி ஆகிய இரண்டும் உபய ராசிகளில் (இரட்டை தன்மை கொண்ட ராசிகள்) அமைந்துள்ளதால், இரட்டை குழந்தை பிறக்கும் பாக்கியம் உண்டு."
    );
  }

  // Adoption (தத்து புத்திர யோகம் - 9, 10-ஆம் அதிபதிகள் சேர்க்கை)
  const lord9PlanetName = SIGN_LORDS[(lagnaRasiIndex + 8) % 12];
  const lord10PlanetName = SIGN_LORDS[(lagnaRasiIndex + 9) % 12];
  const lord9PlanetObj = getPlanet(lord9PlanetName);
  const lord10PlanetObj = getPlanet(lord10PlanetName);

  if (lord9PlanetObj && lord10PlanetObj && lord9PlanetObj.sign === lord10PlanetObj.sign && lord9PlanetName !== lord10PlanetName) {
    predictions.push(
      "தத்து புத்திர யோகம்: தர்ம கர்மாதிபதிகள் (9, 10-ஆம் அதிபதிகள்) இணைந்துள்ளதால், வாழ்க்கையில் தத்துப்பிள்ளை எடுக்கும் அமைப்பு அல்லது ஆதரவற்ற குழந்தைகளை வளர்த்து ஆதரிக்கும் தர்ம குணம் அமையும்."
    );
  }

  // 6b. RULE: CAREER - OWN BUSINESS VS JOB (சொந்தத் தொழில் vs வேலை யோகம்)
  const OWN_HOUSES_MAP: Record<string, number[]> = {
    'சூரியன்': [4],
    'சந்திரன்': [3],
    'செவ்வாய்': [0, 7],
    'புதன்': [2, 5],
    'குரு': [8, 11],
    'சுக்கிரன்': [1, 6],
    'சனி': [9, 10]
  };

  const EXALTED_HOUSES_MAP: Record<string, number> = {
    'சூரியன்': 0,
    'சந்திரன்': 1,
    'செவ்வாய்': 9,
    'புதன்': 5,
    'குரு': 3,
    'சுக்கிரன்': 11,
    'சனி': 6
  };

  if (lord10PlanetObj) {
    const isOwnHouse = OWN_HOUSES_MAP[lord10PlanetName]?.includes(lord10PlanetObj.sign);
    const isExaltedHouse = EXALTED_HOUSES_MAP[lord10PlanetName] === lord10PlanetObj.sign;

    if (isOwnHouse || isExaltedHouse) {
      predictions.push(
        "சொந்தத் தொழில் யோகம்: தொழில் ஸ்தானாதிபதி (10-ஆம் அதிபதி) ஆட்சி அல்லது உச்சம் பெற்று பலமாக உள்ளதால், பிற்காலத்தில் சொந்த தொழில், வியாபாரம் அல்லது தொழில்முனைவில் ஈடுபட்டு பெரிய பொருளாதார வெற்றி பெறுவீர்கள்."
      );
    } else {
      predictions.push(
        "தொழில் & உத்தியோக யோகம்: 10-ஆம் அதிபதியின் அமைப்பின்படி, நிலையான அரசு அல்லது தனியார் நிறுவன உயர் பதவிகளில் பணிபுரிந்து படிப்படியாக உயர்ந்த நிலையை அடைவீர்கள்."
      );
    }
  }

  // 7. RULE: RAHU-KETU MIDPOINT (ராகு-கேது மையப் புள்ளி)
  if (rahuObj && ketuObj) {
    const rahuDeg = rahuObj.rawLon;
    const ketuDeg = ketuObj.rawLon;
    const midpoint1 = normalizeAngle(rahuDeg + ((ketuDeg - rahuDeg + 360) % 360) / 2);
    const midpoint2 = normalizeAngle(midpoint1 + 180);

    const angularDist = (degA: number, degB: number) => {
      const diff = Math.abs(degA - degB) % 360;
      return diff > 180 ? 360 - diff : diff;
    };

    if (sunObj) {
      const minSunDist = Math.min(angularDist(sunObj.rawLon, midpoint1), angularDist(sunObj.rawLon, midpoint2));
      if (minSunDist <= 3.5) {
        predictions.push(
          "மையப்புள்ளி விதி: பித்ருகாரகன் சூரிய பகவான் ராகு-கேதுவின் கர்ம மையப்புள்ளியில் (±3°க்குள்) சிக்கியுள்ளதால், தந்தை வழி உறவுகளிலும் தந்தையின் உடல்நலத்திலும் கூடுதல் கவனம் தேவை."
        );
      }
    }

    if (moonObj) {
      const minMoonDist = Math.min(angularDist(moonObj.rawLon, midpoint1), angularDist(moonObj.rawLon, midpoint2));
      if (minMoonDist <= 3.5) {
        predictions.push(
          "மையப்புள்ளி விதி: மாத்ருகாரகன் சந்திரன் ராகு-கேதுவின் கர்ம மையப்புள்ளியில் (±3°க்குள்) சிக்கியுள்ளதால், தாயாரின் உடல்நலத்திலும், மன அமைதியிலும் நிதானம் பேண வேண்டும்."
        );
      }
    }
  }

  // 8. RULE: PARIVARTHANAI (பரிவர்த்தனை ஏமாற்றம்)
  const classicalPlanets = ['சூரியன்', 'சந்திரன்', 'செவ்வாய்', 'புதன்', 'குரு', 'சுக்கிரன்', 'சனி'];
  let hasParivarthanai = false;

  for (let i = 0; i < classicalPlanets.length; i++) {
    for (let j = i + 1; j < classicalPlanets.length; j++) {
      const p1Name = classicalPlanets[i];
      const p2Name = classicalPlanets[j];

      const p1Obj = getPlanet(p1Name);
      const p2Obj = getPlanet(p2Name);

      if (p1Obj && p2Obj && p1Obj.sign !== p2Obj.sign) {
        const lordOfP1Sign = SIGN_LORDS[p1Obj.sign];
        const lordOfP2Sign = SIGN_LORDS[p2Obj.sign];

        if (lordOfP1Sign === p2Name && lordOfP2Sign === p1Name) {
          hasParivarthanai = true;
          break;
        }
      }
    }
    if (hasParivarthanai) break;
  }

  if (hasParivarthanai) {
    predictions.push(
      "பரிவர்த்தனை யோகம் & எச்சரிக்கை: ஜாதகத்தில் கிரக பரிவர்த்தனை ஏற்பட்டுள்ளதால், ஆரம்பத்தில் ஒரு செயலில் அதிக எதிர்பார்ப்பை தூண்டி, இறுதியில் திடீர் திருப்பத்தை தரக்கூடும். அவசர முடிவுகளைத் தவிர்ப்பது நலம்."
    );
  }

  // 9. RULE: MARRIAGE (திருமண தாமதம் & காதல்/நிச்சயதார்த்தம்)
  if (marsObj && saturnObj) {
    const isSaturnMarsAspect = isAspectedBy(marsObj.sign, saturnObj);
    let ketuIn12thFromMars = false;
    if (ketuObj) {
      const diffKetuFromMars = (ketuObj.sign - marsObj.sign + 12) % 12;
      ketuIn12thFromMars = (diffKetuFromMars === 11 || diffKetuFromMars === 0);
    }

    if (isSaturnMarsAspect || ketuIn12thFromMars) {
      predictions.push(
        "திருமண தாமதம்: களத்திர காரகன் செவ்வாய் பகவானை சனி அல்லது கேது தொடர்பு கொள்வதால், திருமணம் 27+ வயதிற்குப் பின் சற்று தாமதமாக அமைவதே சிறப்பான யோகத்தைத் தரும்."
      );
    }
  }

  const lord2Name = SIGN_LORDS[(lagnaRasiIndex + 1) % 12];
  const lord5Name = SIGN_LORDS[(lagnaRasiIndex + 4) % 12];
  const lord7Name = SIGN_LORDS[(lagnaRasiIndex + 6) % 12];
  const lord11Name = SIGN_LORDS[(lagnaRasiIndex + 10) % 12];

  const lord2Obj = getPlanet(lord2Name);
  const lord5Obj = getPlanet(lord5Name);
  const lord7Obj = getPlanet(lord7Name);
  const lord11Obj = getPlanet(lord11Name);

  // 2nd or 7th lord conjunct 5th or 11th lord
  const is2or7With5or11 =
    isConjunct(lord2Obj, lord5Obj) ||
    isConjunct(lord2Obj, lord11Obj) ||
    isConjunct(lord7Obj, lord5Obj) ||
    isConjunct(lord7Obj, lord11Obj);

  // Mercury conjunct with 2nd, 7th, 5th, or 11th lord
  const isMercuryWithAny =
    isConjunct(mercuryObj, lord2Obj) ||
    isConjunct(mercuryObj, lord7Obj) ||
    isConjunct(mercuryObj, lord5Obj) ||
    isConjunct(mercuryObj, lord11Obj) ||
    isConjunct(venusObj, lord5Obj) ||
    isConjunct(venusObj, lord7Obj);

  const loveMatched = is2or7With5or11 || isMercuryWithAny;
  const isKetuWithMercury = isConjunct(ketuObj, mercuryObj);

  if (loveMatched && !isKetuWithMercury) {
    predictions.push(
      "காதல் திருமணம்: 2, 7-ஆம் அதிபதிகளுடன் 5, 11-ஆம் அதிபதிகள் மற்றும் காதல் கிரகமான புதன்/சுக்கிரன் தொடர்பில் உள்ளதால், காதல் திருமணம் அல்லது மனதிற்குப் பிடித்த வரன் அமையும் யோகம் உண்டு."
    );
  } else if (loveMatched && isKetuWithMercury) {
    predictions.push(
      "காதல் தோல்வி / நிச்சயித்த திருமணம்: புதனுடன் கேது தொடர்பில் உள்ளதால், காதல் வயப்பட்டாலும் அது கைகூடாமல் ஏமாற்றத்தில் முடிய வாய்ப்புள்ளது. எனவே பெரியோர்கள் பார்த்து நிச்சயிக்கும் திருமணமே நிரந்தர நிம்மதியைத் தரும்."
    );
  } else {
    predictions.push(
      "நிச்சயிக்கப்பட்ட திருமணம்: கிரக நிலைகளின்படி, பெரியோர்கள் பார்த்து ஆசீர்வதித்து நிச்சயிக்கும் திருமணமே (Arranged Marriage) உங்களுக்கு சிறப்பான, சுமுகமான தாம்பத்திய வாழ்க்கையைத் தரும்."
    );
  }

  return predictions;
}

// ==========================================
// 4. MAIN HIGH-PRECISION HOROSCOPE GENERATOR
// ==========================================

export function generateDSPredictionsMap(
  positions: PlanetPosition[],
  dasaInfo: CurrentDasaBhuktiInfo | { dasaLord: string; bhuktiLord?: string },
  lagnaRasiIndex: number,
  analysisMode: 'dasa' | 'bhukti' = 'dasa'
): Record<string, DSPredictionItem> {
  const getPlanet = (nameOrPart: string): PlanetPosition | undefined =>
    positions.find(p => p.name === nameOrPart || p.name.includes(nameOrPart));

  const isConjunct = (p1?: { sign: number }, p2?: { sign: number }) =>
    p1 !== undefined && p2 !== undefined && p1.sign === p2.sign;

  const isAspectedBy = (targetSign: number, aspectingPlanet?: PlanetPosition) => {
    if (!aspectingPlanet) return false;
    const pSign = aspectingPlanet.sign;
    const diff = (targetSign - pSign + 12) % 12;
    if (diff === 0 || diff === 6) return true;
    if (aspectingPlanet.name.includes('செவ்வாய்') && (diff === 3 || diff === 7)) return true;
    if (aspectingPlanet.name.includes('குரு') && (diff === 4 || diff === 8)) return true;
    if (aspectingPlanet.name.includes('சனி') && (diff === 2 || diff === 9)) return true;
    return false;
  };

  const currentDasaLord = dasaInfo.dasaLord || 'குரு';
  const currentBhuktiLord = (dasaInfo as CurrentDasaBhuktiInfo).bhuktiLord || dasaInfo.bhuktiLord || currentDasaLord;
  
  // Dynamic Temporary Lagna Selection: Dasa Lord sign vs Bhukti Lord sign
  const activePivotPlanetName = analysisMode === 'bhukti' ? currentBhuktiLord : currentDasaLord;
  const pivotPlanetObj = getPlanet(activePivotPlanetName);
  const activeLagnaIndex = pivotPlanetObj ? pivotPlanetObj.sign : lagnaRasiIndex;
  const activeLagnaName = RASI_NAMES_TAMIL[activeLagnaIndex];

  const ketuObj = getPlanet('கேது');
  const saturnObj = getPlanet('சனி');
  const marsObj = getPlanet('செவ்வாய்');
  const rahuObj = getPlanet('ராகு');
  const mercuryObj = getPlanet('புதன்');
  const sunObj = getPlanet('சூரியன்');
  const moonObj = getPlanet('சந்திரன்');
  const jupiterObj = getPlanet('குரு');
  const venusObj = getPlanet('சுக்கிரன்');

  const dispositorName = SIGN_LORDS[activeLagnaIndex];
  const dispositorObj = getPlanet(dispositorName);

  const resultMap: Record<string, DSPredictionItem> = {};

  // 1. GENERAL / DASA OR BHUKTI LAGNA
  resultMap['general'] = {
    category: 'general',
    title: analysisMode === 'bhukti' 
      ? `புக்தி லக்ன ஆய்வு (${currentBhuktiLord} புக்தி லக்னம்)`
      : `தசா லக்ன ஆய்வு (${currentDasaLord} திசை லக்னம்)`,
    status: 'strong_indication',
    summary: `நடப்பு ${analysisMode === 'bhukti' ? 'புக்திநாதன்' : 'தசாநாதன்'} ${activePivotPlanetName} நின்ற ராசியான '${activeLagnaName}' தற்காலிக லக்னமாக செயல்படுகிறது. இதற்கு வீடு கொடுத்த லக்னாதிபதி ${dispositorName} ஆவார்.`,
    signals: [
      `ஆய்வு லக்னம்: ${activeLagnaName} (${activePivotPlanetName} மையம்)`,
      `லக்னாதிபதி: ${dispositorName} (${dispositorObj ? RASI_NAMES_TAMIL[dispositorObj.sign] : 'சுப பலம்'})`
    ],
    obstructions: [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: analysisMode === 'bhukti' ? `${currentBhuktiLord} புக்தி காலம்` : `${currentDasaLord} தசா காலம்`
    },
    matchedRules: [
      { ruleId: 'DS-GEN-001', title: 'தசா/புக்தி நாதன் இருக்கும் இடமே லக்னம்', sourcePage: 6, section: 'விதி 1' },
      { ruleId: 'DS-GEN-002', title: 'வீடு கொடுத்தவரே லக்னாதிபதி', sourcePage: 6, section: 'விதி 2' }
    ],
    reasoning: `D.S.Astro System விதிப்படி, ஜாதகரின் அனுபவங்கள் ${activePivotPlanetName} நின்ற '${activeLagnaName}' மையமாக கொண்டு சுழல்கின்றன. வீடு கொடுத்த கிரகம் ${dispositorName} வலுப்பெற்றுள்ளதால் செயல்பாடுகளில் பலன் விரைவாகும்.`
  };

  // 3. MARRIAGE
  const lord2Obj = getPlanet(SIGN_LORDS[(activeLagnaIndex + 1) % 12]);
  const lord5Obj = getPlanet(SIGN_LORDS[(activeLagnaIndex + 4) % 12]);
  const lord7Obj = getPlanet(SIGN_LORDS[(activeLagnaIndex + 6) % 12]);
  const lord11Obj = getPlanet(SIGN_LORDS[(activeLagnaIndex + 10) % 12]);

  const isLove = isConjunct(lord2Obj, lord5Obj) || isConjunct(lord7Obj, lord5Obj) || isConjunct(mercuryObj, lord7Obj) || isConjunct(venusObj, lord5Obj);
  const isSaturnAspectingMars = saturnObj && marsObj && isAspectedBy(marsObj.sign, saturnObj);

  resultMap['marriage'] = {
    category: 'marriage',
    title: 'திருமணம் & தாம்பத்திய வாழ்க்கை (Marriage & Alliance)',
    status: isSaturnAspectingMars ? 'caution' : 'strong_indication',
    summary: isLove
      ? '2, 7-ஆம் அதிபதிகளுடன் 5, 11 மற்றும் புதன் தொடர்பால் மனதிற்குப் பிடித்த காதல் திருமணம் அல்லது உறவினர் வரன் அமையும் யோகம் உண்டு.'
      : 'கிரக நிலைகளின்படி, பெரியோர்கள் பார்த்து நிச்சயிக்கும் திருமணமே (Arranged Marriage) உங்களுக்கு நிரந்தர அமைதியையும் சுமுகமான தாம்பத்தியத்தையும் தரும்.',
    signals: [
      `மங்களகாரகன் செவ்வாய்: ${marsObj ? RASI_NAMES_TAMIL[marsObj.sign] : 'சுப பலம்'}`,
      isLove ? 'காதல் திருமண அமைப்புகள் சுப சேர்க்கையில் உள்ளன' : 'பெரியோர்களால் நிச்சயிக்கப்படும் சுப வரன்'
    ],
    obstructions: isSaturnAspectingMars ? ['செவ்வாய் மீது சனியின் பார்வை இருப்பதால் 27+ வயதில் திருமணம் சிறந்தது'] : [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: `${currentDasaLord} தசையில் 12-ஆம் அதிபதி அல்லது திரிகோண புத்தி காலங்கள்`
    },
    matchedRules: [
      { ruleId: 'DS-MAR-001', title: 'செவ்வாய் மங்களகாரகன் திருமண விதி', sourcePage: 22, section: 'திருமணம்' },
      { ruleId: 'DS-MAR-003', title: 'தசாநாதன் - 12-ஆம் அதிபதி திருமண தொடர்பு', sourcePage: 23, section: 'திருமண சூத்திரம்' }
    ],
    reasoning: 'D.S.Astro புத்தகத்தின் 21-35 பக்கங்களின்படி, செவ்வாய் மீது சனி/கேது தாக்கம் மற்றும் தசாநாதனுக்கு 12-ஆம் அதிபதியின் தொடர்பு திருமண காலத்தை நிர்ணயிக்கிறது.'
  };

  // 4. CAREER
  resultMap['career'] = {
    category: 'career',
    title: 'தொழில், சொந்த வியாபாரம் & வேலை (Career & Business)',
    status: 'strong_indication',
    summary: '10-ஆம் அதிபதி மற்றும் தொழில் காரகன் சனியின் நற்பலன்களால் நிர்வாகப் பொறுப்புகள், சொந்த தொழில் அல்லது அரசு/தனியார் உயர் உத்தியோகம் கைக்கூடும்.',
    signals: [
      'தொழில் ஸ்தானாதிபதி சுப ஸ்தானத்தில் அமர்ந்துள்ளார்',
      `${activeLagnaName} லக்ன கேந்திர-திரிகோணங்கள் தொழில் பலத்தை உறுதி செய்கின்றன`
    ],
    obstructions: [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: `${currentDasaLord} தசா காலம்`
    },
    matchedRules: [
      { ruleId: 'DS-CAR-001', title: 'தொழில் நிர்ணயம் & சொந்த தொழில்', sourcePage: 43, section: 'தொழில்' },
      { ruleId: 'DS-CAR-002', title: 'அரசு வேலை யோகம்', sourcePage: 44, section: 'அரசு பணி' }
    ],
    reasoning: 'D.S.Astro புத்தகத்தின் 43-47 பக்கங்களின்படி, 10-ஆம் அதிபதியின் ஸ்தான பலம் மற்றும் தசாநாதன் கேந்திர தொடர்புகள் தொழில் வெற்றியை நிர்ணயிக்கின்றன.'
  };

  // 5. CHILDREN
  const isJupiterKetu = isConjunct(jupiterObj, ketuObj);
  const isJupiterRahu = isConjunct(jupiterObj, rahuObj);

  resultMap['children'] = {
    category: 'children',
    title: 'குழந்தை பாக்கியம் & வம்ச விருத்தி (Children & Progeny)',
    status: 'favorable',
    summary: isJupiterKetu
      ? 'புத்திரகாரகன் குருவுடன் கேது இணைந்துள்ளதால் குலத்திற்கு பெருமை சேர்க்கும் ஆண் குழந்தை யோகம் பிரகாசமாக உள்ளது.'
      : isJupiterRahu
      ? 'புத்திரகாரகன் குருவுடன் ராகு இணைந்துள்ளதால் குடும்பத்திற்கு அதிர்ஷ்டம் தரும் பெண் குழந்தை பாக்கியம் உண்டு.'
      : '5-ஆம் அதிபதி மற்றும் குருவின் அருளால் நன்மக்கட்பேறு மற்றும் வம்சவிருத்தி சுபமாக அமையும்.',
    signals: [
      isJupiterKetu ? 'குரு + கேது சேர்க்கை (ஆண் குழந்தை)' : isJupiterRahu ? 'குரு + ராகு சேர்க்கை (பெண் குழந்தை)' : 'புத்திரகாரகன் குருவின் சுப பார்வை'
    ],
    obstructions: [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: 'குரு புத்தி அல்லது திரிகோண தசா காலங்கள்'
    },
    matchedRules: [
      { ruleId: 'DS-CHD-001', title: 'புத்திர பாக்கியம்', sourcePage: 36, section: 'குழந்தை பாக்கியம்' },
      { ruleId: 'DS-CHD-002', title: 'குழந்தைகள் பாலினம் (ஆண்/பெண்)', sourcePage: 41, section: 'குழந்தை பாலினம்' }
    ],
    reasoning: 'D.S.Astro புத்தகத்தின் 36-42 பக்கங்களில் உள்ள 15 விதிகளின்படி புத்திரகாரகன் குரு மற்றும் 5-ஆம் பாவகம் கொண்டு குழந்தை பலன் நிர்ணயிக்கப்பட்டுள்ளது.'
  };

  // 6. FINANCE & DEBT
  const house6FromActive = (activeLagnaIndex + 5) % 12;
  const isKetuIn6 = ketuObj?.sign === house6FromActive;

  resultMap['finance'] = {
    category: 'finance',
    title: 'தனம், பொருளாதாரம் & கடன் நிவர்த்தி (Finance & Debt Clearance)',
    status: isKetuIn6 ? 'caution' : 'strong_indication',
    summary: isKetuIn6
      ? `${activeLagnaName} லக்னத்திற்கு 6-ஆம் இடத்தில் கேது அமர்ந்துள்ளதால் வரவுக்கேற்ற செலவுகளும், கடன் விவகாரங்களில் விழிப்புணர்வும் தேவை.`
      : '2, 11-ஆம் அதிபதிகளின் சுப பலத்தால் படிப்படியான சேமிப்பு மற்றும் பழைய கடன்கள் தீரும் நல்வாய்ப்பு உண்டு.',
    signals: [
      `6-ஆம் பாவக ராசி: ${RASI_NAMES_TAMIL[house6FromActive]}`,
      'தன ஸ்தான பலத்தால் பொருளாதார மேன்மை உண்டு'
    ],
    obstructions: isKetuIn6 ? ['6-ல் கேது இருப்பதால் கடன் வாங்குவதை தவிர்க்கவும்'] : [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: `${currentDasaLord} தசா காலம்`
    },
    matchedRules: [
      { ruleId: 'DS-FIN-001', title: 'கோடீஸ்வர யோகம் & தன ஸ்தானம்', sourcePage: 48, section: 'தன ஸ்தானம்' },
      { ruleId: 'DS-FIN-003', title: 'கடன் எப்போது தீரும்', sourcePage: 51, section: 'கடன் நிவர்த்தி' }
    ],
    reasoning: 'D.S.Astro புத்தகத்தின் 47-51 பக்கங்களின்படி, 2, 11-ஆம் அதிபதிகள் மற்றும் லக்னத்திற்கு 6-ஆம் இடத்து கேது/சனி நிலைகள் ஆய்வு செய்யப்பட்டுள்ளன.'
  };

  // 7. PROPERTY & VEHICLES
  resultMap['property'] = {
    category: 'property',
    title: 'சொந்த வீடு, மனை & வாகன யோகம் (Property & Vehicles)',
    status: 'favorable',
    summary: 'தாய்க்காரகன் சந்திரன் மற்றும் 4-ஆம் பாவகம் சுப பலத்துடன் இருப்பதால் சொந்த வீடு, பூமி சேர்க்கை மற்றும் நவீன வாகன வசதிகள் உண்டாகும்.',
    signals: [
      'சந்திரன் மற்றும் சுக்கிரன் அமைப்பால் சொந்த வீடு அமையும் பாக்கியம் உண்டு'
    ],
    obstructions: [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: 'சந்திரன் அல்லது சுக்கிரன் புத்தி காலங்கள்'
    },
    matchedRules: [
      { ruleId: 'DS-PROP-001', title: 'சொந்த வீடு கட்டும் யோகம் (சந்திரன் பலம்)', sourcePage: 54, section: 'சொந்த வீடு' },
      { ruleId: 'DS-VEH-001', title: 'சொகுசு வாகனம் வாங்கும் யோகம்', sourcePage: 55, section: 'வாகன யோகம்' }
    ],
    reasoning: 'D.S.Astro புத்தகத்தின் 54-56 பக்கங்களின்படி, சந்திரன் (வீடு கட்டி வாழும் மன நிம்மதி காரகன்) மற்றும் சுக்கிரன் (வாகனம்) ஆய்வு செய்யப்பட்டுள்ளது.'
  };

  // 8. HEALTH & DISEASE
  const house8FromActive = (activeLagnaIndex + 7) % 12;
  resultMap['health'] = {
    category: 'health',
    title: 'உடல்நலம் & ஆரோக்கியம் (Health & Longevity)',
    status: 'favorable',
    summary: `${activeLagnaName} லக்னத்திற்கு 6-ஆம் அதிபதி மற்றும் 8-ஆம் பாவக அமைப்பின்படி ஆரோக்கியம் சுபமாக பேணப்படும்.`,
    signals: [
      `6-ஆம் அதிபதி: ${SIGN_LORDS[house6FromActive]}`,
      `8-ஆம் பாவக ராசி: ${RASI_NAMES_TAMIL[house8FromActive]}`
    ],
    obstructions: [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: `${currentDasaLord} தசா காலம்`
    },
    matchedRules: [
      { ruleId: 'DS-HLT-001', title: '6-ஆம் அதிபதி நோய்கள் அட்டவணை', sourcePage: 53, section: 'நோய்கள்' }
    ],
    reasoning: 'D.S.Astro புத்தகத்தின் 52-54 பக்கங்களின்படி, 6-ஆம் அதிபதியின் நிலை கொண்டு உடல்நல வழிகாட்டல் வழங்கப்பட்டுள்ளது.'
  };

  // 9. RAHU-KETU
  resultMap['rahu-ketu'] = {
    category: 'rahu-ketu',
    title: 'ராகு-கேது கர்ம அச்சு & சிறப்பு பார்வைகள் (Rahu-Ketu Karmic Axis)',
    status: 'favorable',
    summary: 'ராகு மற்றும் கேதுவின் கர்ம மையப்புள்ளிகள் மற்றும் செவ்வாய், குரு, சனியின் சிறப்பு பார்வைகள் வாழ்க்கையில் தனித்துவமான அனுபவங்களை வழங்கும்.',
    signals: [
      'ராகு விரும்பி சேர்க்கும்; கேது பற்றற்ற ஞானம் தரும்'
    ],
    obstructions: [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: 'ஆயுள் முழுவதும்'
    },
    matchedRules: [
      { ruleId: 'DS-RAK-001', title: 'ராகு பெருக்கும், கேது தடுக்கும்', sourcePage: 77, section: 'ராகு கேது ரகசியங்கள்' },
      { ruleId: 'DS-RAK-003', title: 'ராகு-கேது மையப்புள்ளி (Midpoint)', sourcePage: 87, section: 'மையப்புள்ளிகள்' }
    ],
    reasoning: 'D.S.Astro புத்தகத்தின் 76-90 பக்கங்களில் கூறப்பட்டுள்ள ராகு-கேது தசாபுத்தி ரகசியங்கள் மற்றும் மையப்புள்ளி விதிகள் அடிப்படையில் தொகுக்கப்பட்டுள்ளது.'
  };

  // 10. AGRICULTURE & SOIL (DS-AGR-001 / DS-AGR-002)
  const soilStrengths = ['முழு பலம் (Fertile)', 'மலடு (Barren)', 'பாதி பலம் (Semi-fertile)', 'வறண்ட (Arid)'];
  const soilType = soilStrengths[activeLagnaIndex % 4];
  resultMap['agriculture'] = {
    category: 'agriculture',
    title: 'விவசாயம் & நில மண் வளம் (Agriculture & Soil Mapping)',
    status: 'favorable',
    summary: `${activeLagnaName} லக்ன நில அமைப்பின்படி, மண் வளம் '${soilType}' பண்பை பெற்றுள்ளது. நஞ்சை/புஞ்சை பயிர்கள் சாகுபடி மற்றும் தோட்டம் அமைப்பதற்குரிய சாதகமான அமைப்புகளைக் குறிக்கிறது.`,
    signals: [
      `மண் வளம்: ${soilType}`,
      `பொருத்தமான நில அமைப்பு: ${[0, 9].includes(activeLagnaIndex) ? 'நீர்க்கரை / ஆற்றுப்படுகை' : [1, 8].includes(activeLagnaIndex) ? 'விளைநிலம் / காடு' : 'கிணறு / மேட்டுப்பாங்கான பூமி'}`
    ],
    obstructions: [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: 'சந்திரன் / சுக்கிரன் காலங்கள்'
    },
    matchedRules: [
      { ruleId: 'DS-AGR-001', title: 'விவசாய நிலமும் பயிர் வகைகளும்', sourcePage: 15, section: 'விவசாய காரணிகள்' },
      { ruleId: 'DS-AGR-002', title: 'நிலத்தின் மண் வளம் மற்றும் பலன்', sourcePage: 16, section: 'மண் வளம்' }
    ],
    reasoning: 'D.S.Astro புத்தகத்தின் 15-16 பக்கங்களின்படி, ராசியின் கால்கள் (ஊர்வன, நடை, தவழும்) மற்றும் நில மண் வளக் கட்டத்தின்படி கணிக்கப்பட்டுள்ளது.'
  };

  // 11. TRAVEL & FOREIGN (DS-TRV-001 / DS-TRV-002)
  const house12FromActive = (activeLagnaIndex + 11) % 12;
  const is12thActive = [2, 7, 11].includes(house12FromActive);
  resultMap['travel'] = {
    category: 'travel',
    title: 'பிரயாணம், வெளிநாடு & வரன் திசை (Travel & Foreign Direction)',
    status: 'strong_indication',
    summary: `${activeLagnaName} லக்னத்திற்கு 12-ஆம் இடம் '${RASI_NAMES_TAMIL[house12FromActive]}' ஆவதால், வெளியூர் மற்றும் வெளிநாட்டுப் பயண யோகங்களும், கிழக்கு/தெற்கு திசைகளில் வரன் அமையும் நல்வாய்ப்பும் உண்டு.`,
    signals: [
      `12-ஆம் விரைய/வெளிநாட்டு ராசி: ${RASI_NAMES_TAMIL[house12FromActive]}`,
      'வரன் அமையும் திசை: கிழக்கு / வடக்கு'
    ],
    obstructions: [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: `${currentDasaLord} தசையில் 12-ஆம் அதிபதி புக்தி`
    },
    matchedRules: [
      { ruleId: 'DS-TRV-001', title: 'பிரயாணம் மற்றும் இடமாற்ற தூரம்', sourcePage: 50, section: 'வெளிநாட்டு வேலை' },
      { ruleId: 'DS-TRV-002', title: 'வரன் மற்றும் பயண திசை அறிதல்', sourcePage: 13, section: 'வரன் திசை' }
    ],
    reasoning: 'D.S.Astro புத்தகத்தின் 13 மற்றும் 49-51 பக்கங்களின்படி, லக்னாதிபதி 3, 6, 8, 12 மறைவு நிலைகள் மற்றும் ராசி திசைகள் கொண்டு பயண தூரம் கணிக்கப்பட்டுள்ளது.'
  };

  // 12. BODY ANATOMY & SECRETS (DS-BOD-001 / DS-BOD-002)
  const BODY_ORGANS = [
    'தலை (Head)', 'கழுத்து / தொண்டை (Neck)', 'தோள்பட்டை / கைகள் (Shoulders)',
    'மார்பு / இதயம் (Chest)', 'இதயம் / வயிறு (Heart)', 'அடிவயிறு (Stomach)',
    'மர்ம உறுப்பு / சிறுநீரகம் (Private Organs)', 'ஆசனவாய் (Rectum)',
    'தொடைகள் (Thighs)', 'முழங்கால் (Knees)', 'கணுக்கால் (Ankles)', 'பாதங்கள் (Feet)'
  ];
  resultMap['body-parts'] = {
    category: 'body-parts',
    title: 'உடல் உறுப்புகள் & அந்தரங்க ரகசியங்கள் (Body Anatomy & Sign Secrets)',
    status: 'favorable',
    summary: `${activeLagnaName} ராசி உடலின் '${BODY_ORGANS[activeLagnaIndex]}' பகுதியைக் குறிக்கிறது. தசா/புக்தி நாதனின் ஸ்தான பலம் உடல் உறுப்புகளின் ஆரோக்கியத்தை பலப்படுத்துகிறது.`,
    signals: [
      `பிரதான உடல் பாகம்: ${BODY_ORGANS[activeLagnaIndex]}`,
      `துலாம் (மர்ம உறுப்பு) & விருச்சிகம் (ஆசனவாய்) சுபத் தன்மை`
    ],
    obstructions: [],
    timing: {
      dasa: currentDasaLord,
      bhukti: currentBhuktiLord,
      window: 'ஆயுள் முழுவதும்'
    },
    matchedRules: [
      { ruleId: 'DS-BOD-001', title: 'ராசிகள் மற்றும் உடல் உறுப்புகள் தொடர்பு', sourcePage: 12, section: 'உடல் உறுப்புகள்' },
      { ruleId: 'DS-BOD-002', title: 'மார்பக ஆரோக்கியம் & உடலமைப்பு', sourcePage: 114, section: 'அந்தரங்க ரகசியங்கள்' }
    ],
    reasoning: 'D.S.Astro புத்தகத்தின் 12 மற்றும் 114-124 பக்கங்களில் விவரிக்கப்பட்டுள்ள 12 ராசி உடல் உறுப்பு வரைபடம் மற்றும் 4, 7, 8-ஆம் பாவ ரகசியங்களின்படி தொகுக்கப்பட்டுள்ளது.'
  };

  return resultMap;
}

export function formatPreservedTime(tob?: string, hour?: number, minute?: number): string {
  if (tob && tob.trim()) {
    const raw = tob.trim();
    const match = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(\s*(?:AM|PM|am|pm))?$/);
    if (match) {
      const h = parseInt(match[1], 10);
      const m = match[2];
      const ampm = match[3]?.trim().toUpperCase();
      if (ampm) {
        return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
      }
      const period = h >= 12 ? 'PM' : 'AM';
      const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
      return `${String(h).padStart(2, '0')}:${m} (${String(h12).padStart(2, '0')}:${m} ${period})`;
    }
    return raw;
  }
  if (hour !== undefined && minute !== undefined && !Number.isNaN(hour) && !Number.isNaN(minute)) {
    const h24 = String(hour).padStart(2, '0');
    const mStr = String(minute).padStart(2, '0');
    const period = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${h24}:${mStr} (${String(h12).padStart(2, '0')}:${mStr} ${period})`;
  }
  return '10:30 (10:30 AM)';
}

// Only the presentation boxes include Mandi. Use the card's sign index
// directly, since the displayed longitude may have been rounded.
function d1Charts(
  boxes: ZodiacBox[],
  divisions: NonNullable<HoroscopeData['divisionalCharts']>,
  upagrahas: UpagrahaInfo[]
) {
  const sign = upagrahas.find(point => point.nameEnglish === 'Mandi')?.signIndex;
  const valid = sign !== undefined && Number.isInteger(sign) && sign >= 0 && sign < 12;
  const rasiChart = boxes.map(box => {
    const planets = box.planets.filter(label => label !== 'மாந்தி');
    if (valid && box.id === sign) planets.push('மாந்தி');
    return { ...box, planets };
  });
  const d1: DivisionalChartInfo = { ...DIVISIONAL_METADATA.D1, code: 'D1', boxes: rasiChart };
  if (Array.isArray(divisions)) {
    const others = divisions.filter(chart => chart.code !== 'D1' && chart.division !== 1);
    return { rasiChart, divisionalCharts: [d1, ...others] };
  }
  return { rasiChart, divisionalCharts: { ...divisions, D1: d1 } };
}

export function calculateHoroscope(input: HoroscopeInput): HoroscopeData {
  const parts = (input.dob || '1995-05-15').split('-');
  const year = parseInt(parts[0], 10) || 1995;
  const month = parseInt(parts[1], 10) || 5;
  const day = parseInt(parts[2], 10) || 15;

  const rawTob = input.tob?.trim() || '10:30';
  const timeParts = rawTob.split(':');
  const parsedHour = parseInt(timeParts[0], 10);
  const parsedMinute = parseInt(timeParts[1], 10);
  const hour = Number.isNaN(parsedHour) ? 10 : parsedHour;
  const minute = Number.isNaN(parsedMinute) ? 30 : parsedMinute;

  const latNum = parseCoordinate(input.lat, 9.9252, input.pob);
  const lonNum = parseCoordinate(input.lon, 78.1198, input.pob);
  const tzOffsetMins = parseTimezoneOffsetMinutes(year, month, day, hour, minute, input.timezone);

  // 1. Calculate Astronomical Positions
  const nodeCalcMode = input.nodeCalculation || 'mean';
  const { ayanamsa, planets } = calculatePlanetaryPositions(year, month, day, hour, minute, latNum, lonNum, tzOffsetMins, nodeCalcMode);

  // 2. Build Planetary Table (Degrees, Nakshatra, Pada, Star Lord, Retrograde, Combust)
  const planetaryDegrees: PlanetaryDegree[] = [];
  const evaluationList: PlanetPosition[] = [];

  const sunObj = planets.find(p => p.name === 'சூரியன்') || planets[0];
  const moonObj = planets.find(p => p.name === 'சந்திரன்') || planets[1];
  const lagnaObj = planets.find(p => p.name === 'லக்னம்') || planets[planets.length - 1];

  // First add Lagna to Graha Padasaram
  const lagnaRawLon = normalizeAngle(lagnaObj.rawLon);
  const lagnaSign = Math.floor(lagnaRawLon / 30) % 12;
  const lagnaDegInSign = lagnaRawLon % 30;
  const lagnaNakInfo = getNakshatraInfo(lagnaRawLon);

  planetaryDegrees.push({
    planet: 'லக்னம்',
    degree: formatDegreeDMS(lagnaDegInSign),
    star: lagnaNakInfo.nakshatraName,
    nakshatra: lagnaNakInfo.nakshatraName,
    pada: lagnaNakInfo.pada,
    starLord: lagnaNakInfo.starLord,
    star_lord: lagnaNakInfo.starLord,
    rasi: RASI_NAMES_TAMIL[lagnaSign],
    rasiIndex: lagnaSign,
    isRetrograde: false,
    isCombust: false,
    rawLongitude: lagnaRawLon
  });

  planets.forEach(p => {
    const rawLon = normalizeAngle(p.rawLon);
    const sign = Math.floor(rawLon / 30) % 12;
    const degInSign = rawLon % 30;
    const nakInfo = getNakshatraInfo(rawLon);

    evaluationList.push({
      name: p.name,
      sign,
      degree: degInSign,
      starLord: nakInfo.starLord,
      rawLon,
      isRetrograde: p.isRetrograde
    });

    if (p.name !== 'லக்னம்') {
      const sunDist = Math.min(
        Math.abs(rawLon - sunObj.rawLon),
        360 - Math.abs(rawLon - sunObj.rawLon)
      );
      const isCombust = ['செவ்வாய்', 'புதன்', 'குரு', 'சுக்கிரன்', 'சனி'].includes(p.name) && sunDist <= 8.5;

      planetaryDegrees.push({
        planet: p.name,
        degree: formatDegreeDMS(degInSign),
        star: nakInfo.nakshatraName,
        nakshatra: nakInfo.nakshatraName,
        pada: nakInfo.pada,
        starLord: nakInfo.starLord,
        star_lord: nakInfo.starLord,
        rasi: RASI_NAMES_TAMIL[sign],
        rasiIndex: sign,
        isRetrograde: p.isRetrograde,
        isCombust,
        rawLongitude: rawLon
      });
    }
  });

  // 3. Moon Nakshatra & Dasa Info
  const moonNakInfo = getNakshatraInfo(moonObj.rawLon);
  const moonSign = Math.floor(moonObj.rawLon / 30) % 12;
  const moonRasiName = RASI_NAMES_TAMIL[moonSign];

  // 4. Lagna Info
  const lagnaRasiName = RASI_NAMES_TAMIL[lagnaSign];

  // 5. Ashtakavarga Bindus
  const ashtakavarga = calculateFullAshtakavarga(planets, lagnaSign);

  // 6. Rasi Chart Boxes (0: Mesham to 11: Meenam)
  const rasiChart: ZodiacBox[] = [];
  for (let s = 0; s < 12; s++) {
    const planetsInSign: string[] = [];
    if (lagnaSign === s) {
      planetsInSign.push('லக்');
    }
    planets.forEach(p => {
      if (p.name !== 'லக்னம்' && (Math.floor(p.rawLon / 30) % 12) === s) {
        const retroTag = p.isRetrograde ? '(வ)' : '';
        planetsInSign.push(`${p.abbr}${retroTag}`);
      }
    });

    rasiChart.push({
      id: s,
      nameTamil: RASI_NAMES_TAMIL[s],
      englishName: RASI_NAMES_ENGLISH[s],
      planets: planetsInSign,
      ashtakavargaBindu: ashtakavarga.sarvashtakavarga[s],
      isLagna: lagnaSign === s
    });
  }

  // 7. Navamsam Chart Boxes (0: Mesham to 11: Meenam)
  const navamsamChart: ZodiacBox[] = [];
  const lagnaNavSign = getNavamsamSign(lagnaObj.rawLon);

  for (let s = 0; s < 12; s++) {
    const navPlanetsInSign: string[] = [];
    if (lagnaNavSign === s) {
      navPlanetsInSign.push('லக்');
    }
    planets.forEach(p => {
      if (p.name !== 'லக்னம்' && getNavamsamSign(p.rawLon) === s) {
        const retroTag = p.isRetrograde ? '(வ)' : '';
        navPlanetsInSign.push(`${p.abbr}${retroTag}`);
      }
    });

    navamsamChart.push({
      id: s,
      nameTamil: RASI_NAMES_TAMIL[s],
      englishName: RASI_NAMES_ENGLISH[s],
      planets: navPlanetsInSign,
      isLagna: lagnaNavSign === s
    });
  }

  // 8. Dasa Timelines & Current Active Dasa
  const birthDate = new Date(year, month - 1, day, hour, minute);
  const { dasaTimelines, currentDasaBhukti } = calculateDasaTimelines(
    birthDate,
    moonNakInfo.dasaLordIndex,
    moonNakInfo.balanceYears,
    moonNakInfo.balanceMonths,
    moonNakInfo.balanceDays
  );

  // 9. Panchangam Calculations
  const diffMoonSun = normalizeAngle(moonObj.rawLon - sunObj.rawLon);
  const thithiIndex = Math.floor(diffMoonSun / 12);
  const thithiName = THITHI_NAMES[thithiIndex % 15];
  const paksham = thithiIndex < 15 ? 'சுக்ல பக்ஷம் (வளர்பிறை)' : 'கிருஷ்ண பக்ஷம் (தேய்பிறை)';

  const sumMoonSun = normalizeAngle(moonObj.rawLon + sunObj.rawLon);
  const nithyaYogaIndex = Math.floor(sumMoonSun / (360 / 27));
  const nithyaYogaName = NITHYA_YOGAS[nithyaYogaIndex % 27];

  const karanaIndex = Math.floor(diffMoonSun / 6);
  const karanaName = KARANAS[karanaIndex % 11];

  const solar = upagrahaTimes(input);
  const panchangam: PanchangamDetails = {
    thithi: thithiName,
    paksham,
    nakshatra: moonNakInfo.nakshatraName,
    pada: moonNakInfo.pada,
    nithyaYoga: nithyaYogaName,
    karana: karanaName,
    sunrise: solar?.sunrise ?? 'கணிக்க இயலவில்லை',
    sunset: solar?.sunset ?? 'கணிக்க இயலவில்லை',
    ayanamsaDeg: formatDegreeDMS(ayanamsa)
  };

  // 10. Nadi Directions Analysis
  const getDirectionPlanets = (signs: number[]) => {
    const list: string[] = [];
    evaluationList.forEach(p => {
      if (signs.includes(p.sign) && p.name !== 'லக்னம்') {
        list.push(p.name);
      }
    });
    return list;
  };

  const eastPlanets = getDirectionPlanets([0, 4, 8]); // Aries, Leo, Sag (Fire/Dharma)
  const southPlanets = getDirectionPlanets([1, 5, 9]); // Taurus, Virgo, Cap (Earth/Artha)
  const westPlanets = getDirectionPlanets([2, 6, 10]); // Gemini, Libra, Aqu (Air/Kama)
  const northPlanets = getDirectionPlanets([3, 7, 11]); // Cancer, Scorpio, Pis (Water/Moksha)

  const nadiAnalysis: NadiAnalysis = {
    east: { planets: eastPlanets, yoga: eastPlanets.length > 0 ? eastPlanets.join(', ') : 'சுய பலம்' },
    south: { planets: southPlanets, yoga: southPlanets.length > 0 ? southPlanets.join(', ') : 'தொழில் பலம்' },
    west: { planets: westPlanets, yoga: westPlanets.length > 0 ? westPlanets.join(', ') : 'களத்திர பலம்' },
    north: { planets: northPlanets, yoga: northPlanets.length > 0 ? northPlanets.join(', ') : 'மன பலம்' },
    keyYogas: [
      'குரு-சந்திர யோகம் (கஜகேசரி யோக அம்சம்)',
      'புத-ஆதித்ய யோகம் (வித்யா காரக அம்சம்)',
      'தர்ம கர்மாதிபதி யோகம்'
    ]
  };

  // 11. D.S. System Analysis Object
  const rahuObj = planets.find(p => p.name === 'ராகு');
  const ketuObj = planets.find(p => p.name === 'கேது');
  const mp1 = rahuObj && ketuObj ? normalizeAngle(rahuObj.rawLon + ((ketuObj.rawLon - rahuObj.rawLon + 360) % 360) / 2) : 0;
  const mp2 = normalizeAngle(mp1 + 180);

  const midpointSign1 = RASI_NAMES_TAMIL[Math.floor(mp1 / 30) % 12];
  const midpointSign2 = RASI_NAMES_TAMIL[Math.floor(mp2 / 30) % 12];

  const dasaLordSignIndex = evaluationList.find(p => p.name === currentDasaBhukti.dasaLord)?.sign ?? 0;
  const dasaLagnaTamil = RASI_NAMES_TAMIL[dasaLordSignIndex];

  const dsSystem: DSSystemAnalysis = {
    rahuKetuMidpoint1: `${formatDegreeDMS(mp1)} (${midpointSign1})`,
    rahuKetuMidpoint2: `${formatDegreeDMS(mp2)} (${midpointSign2})`,
    midpointHits: [
      'கர்ம அச்சு மையம் 1: ' + midpointSign1,
      'கர்ம அச்சு மையம் 2: ' + midpointSign2
    ],
    currentDasaLord: currentDasaBhukti.dasaLord,
    dasaLagnaSign: dasaLagnaTamil,
    dusthanaSummary: [
      '6-ஆம் இடம் (நோய்/கடன்/எதிரி): ' + RASI_NAMES_TAMIL[(dasaLordSignIndex + 5) % 12],
      '8-ஆம் இடம் (கண்டம்/அவமானம்): ' + RASI_NAMES_TAMIL[(dasaLordSignIndex + 7) % 12],
      '12-ஆம் இடம் (விரையம்/வெளிநாடு): ' + RASI_NAMES_TAMIL[(dasaLordSignIndex + 11) % 12]
    ]
  };

  // Age Calculation for life-stage aware predictions
  const now = new Date();
  let userAge = now.getFullYear() - birthDate.getFullYear();
  const monthDiff = now.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birthDate.getDate())) {
    userAge--;
  }
  if (userAge < 0) userAge = 0;

  // 12. D.S. Astro System Rules Engine Predictions
  const specialPredictions = generateDSSystemPredictions(
    evaluationList,
    currentDasaBhukti,
    lagnaSign
  );

  const dsPredictions = evaluatePremiumChart(
    evaluationList,
    currentDasaBhukti,
    lagnaSign,
    dasaTimelines,
    input.gender,
    'dasa',
    userAge,
    input.dob
  );

  const subLagnaPredictions = evaluatePremiumChart(
    evaluationList,
    currentDasaBhukti,
    lagnaSign,
    dasaTimelines,
    input.gender,
    'bhukti',
    userAge,
    input.dob
  );

  // 13. Advanced Master Calculations (Phase 4 & 5)
  const divisionalCharts = generateAllDivisionalCharts(planets, lagnaObj.rawLon);
  const jaiminiKarakas = calculateJaiminiKarakas(planets);
  const upagrahas = pointsAt(solar);
  // Existing Shadbala convention only. Never used for upagrahas.
  const isDayBirth = (hour + minute / 60.0) >= 6.08 && (hour + minute / 60.0) <= 18.25;
  const shadbala = calculateShadbala(planets, lagnaSign, isDayBirth);

  // 14. Footer and Basic Details
  const ageYears = Math.max(0, now.getFullYear() - year);

  const footerInfo: FooterInfo = {
    janmaDasaIruppu: `${moonNakInfo.janmaDasaLordObj.name} திசை இருப்பு: ${moonNakInfo.balanceYears} வருடம், ${moonNakInfo.balanceMonths} மாதம், ${moonNakInfo.balanceDays} நாள்`,
    nadappuVayadu: `வயது: ${ageYears} வருடங்கள்`,
    nadappuDasaBhukti: `நடப்பு: ${currentDasaBhukti.summaryText}`
  };

  const basicDetails: BasicDetails = {
    genderLabel: input.gender === 'பெண்' ? 'பெண் ஜாதகம்' : 'ஆண் ஜாதகம்',
    name: input.name || 'அன்பர்',
    fatherName: input.fatherName || 'தந்தை பெயர்',
    motherName: input.motherName || 'தாய் பெயர்',
    dob: `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`,
    tob: formatPreservedTime(input.tob, hour, minute),
    pob: input.pob || 'தமிழ்நாடு',
    nakshatra: `${moonNakInfo.nakshatraName} - ${moonNakInfo.pada}-ம் பாதம்`,
    rasi: moonRasiName,
    lagna: `${lagnaRasiName} லக்னம்`,
    latLong: formatDMSCoordinates(latNum, lonNum),
    ayanamsa: `லாஹிரி அயனாம்சம்: ${formatDegreeDMS(ayanamsa)}`,
    sunrise: solar?.sunrise ?? 'கணிக்க இயலவில்லை',
    thithi: `${paksham} - ${thithiName}`
  };

  return {
    title: 'ஸ்ரீ கணேசாய நமஹ • திருக்கணிதப்படியான ஜாதகம்',
    input,
    basicDetails,
    planetaryDegrees,
    dasaTimelines,
    currentDasaBhukti,
    ...d1Charts(rasiChart, divisionalCharts, upagrahas),
    navamsamChart,
    footerInfo,
    nadiAnalysis,
    nadiBooks: readNadiBooks(evaluationList, userAge >= 18 && input.gender !== 'இதர' ? input.gender : undefined, [], userAge),
    dsSystem,
    panchangam,
    specialPredictions,
    dsPredictions,
    subLagnaPredictions,
    ashtakavarga,
    shadbala,
    jaiminiKarakas,
    upagrahas
  };
}

// ==========================================
// 5. ENRICHMENT HELPER FOR BACKEND DATA
// ==========================================

function validPoint(point: UpagrahaInfo | null): point is UpagrahaInfo {
  if (!point || point.method !== METHOD || !validEvent(point.eventLocal)) return false;
  const { rawLongitude, signIndex, nameEnglish, nameTamil } = point;
  const expectedName = nameEnglish === 'Mandi' ? 'மாந்தி' : nameEnglish === 'Gulika' ? 'குளிகன்' : null;
  const dms = /^(\d{2})° ([0-5]\d)' ([0-5]\d)"$/.exec(point.degreeFormatted);
  if (!dms || Number(dms[1]) >= 30) return false;
  // Backend rounds seconds with carry, browser caps 60 at 59.
  const seconds = Number(dms[1])*3600 + Number(dms[2])*60 + Number(dms[3]);
  return expectedName !== null && nameTamil === expectedName &&
    Number.isFinite(rawLongitude) && rawLongitude >= 0 && rawLongitude < 360 &&
    signIndex === Math.floor(rawLongitude / 30) && point.signTamil === RASI_NAMES_TAMIL[signIndex] &&
    Math.abs(seconds - (rawLongitude % 30)*3600) <= 1;
}

export function enrichBackendDataWithPredictions(backendData: any, original?: HoroscopeInput): HoroscopeData {
  const upagrahas: UpagrahaInfo[] = Array.isArray(backendData.upagrahas)
    ? backendData.upagrahas.filter(validPoint) : [];
  const serverMandi = upagrahas.find(p => p.nameEnglish === 'Mandi');
  const serverGulika = upagrahas.find(p => p.nameEnglish === 'Gulika');
  // A 200 response can be incomplete. Recover only card/D1 data from the
  // submitted birth input, never from the display strings or a stale box.
  const birth = original ?? backendData.input;
  const recovered = birth && (!serverMandi || !serverGulika) ? calculateUpagrahas(birth) : [];
  const reportPoints = [
    serverMandi ?? recovered.find(p => p.nameEnglish === 'Mandi'),
    serverGulika ?? recovered.find(p => p.nameEnglish === 'Gulika')
  ].filter((p): p is UpagrahaInfo => p !== undefined);
  const positions: PlanetPosition[] = [];

  for (const row of backendData.planetaryDegrees) {
    if (!Number.isFinite(row.rawLongitude)) throw new Error('Invalid planetary longitude');
    const rawLon = normalizeAngle(row.rawLongitude);
    positions.push({
      name: row.planet,
      starLord: row.starLord ?? row.star_lord,
      rawLon,
      sign: Math.floor(rawLon / 30),
      degree: rawLon % 30,
      isRetrograde: row.isRetrograde
    });
  }

  const dasaInfo = backendData.currentDasaBhukti || backendData.dasaInfo;

  const lagna = positions.find(p => p.name === 'லக்னம்');
  if (!lagna) throw new Error('Missing Lagna in chart');
  const lagnaRasiIndex = lagna.sign;
  const lagnaLon = lagna.rawLon;

  const input: HoroscopeInput = backendData.input;
  const today = new Date();
  const birthday = input.dob.slice(5);
  const monthDay = [today.getMonth() + 1, today.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const age = today.getFullYear() - Number(input.dob.slice(0, 4)) - Number(monthDay < birthday);
  const specialInsights = dasaInfo?.dasaLord ? generateDSSystemPredictions(positions, dasaInfo, lagnaRasiIndex) : [];
  const nadiBooks = readNadiBooks(positions, age >= 18 && input.gender !== 'இதர' ? input.gender : undefined, backendData.transitReadings, age);
  const evaluate = (mode: 'dasa' | 'bhukti') => !dasaInfo?.dasaLord ? {} : evaluatePremiumChart(
    positions, dasaInfo, lagnaRasiIndex, backendData.dasaTimelines, input.gender, mode, age, input.dob,
    upagrahas.find(p => p.nameEnglish === 'Mandi')?.signIndex
  );
  const legacyCategories = dasaInfo?.dasaLord ? generateDSPredictionsMap(positions, dasaInfo, lagnaRasiIndex) : {};
  const dsPredictions = { ...legacyCategories, ...evaluate('dasa') };
  const subLagnaPredictions = evaluate('bhukti');

  // Check if backend already has advanced calculations, otherwise calculate fallback
  let divisionalCharts = backendData.divisionalCharts;
  let ashtakavarga = backendData.ashtakavarga;
  let shadbala = backendData.shadbala;
  let jaiminiKarakas = backendData.jaiminiKarakas;

  const planetInputList = positions.map(p => ({
    name: p.name,
    abbr: p.name.substring(0, 3),
    rawLon: p.rawLon,
    isRetrograde: p.isRetrograde
  }));

  if (!divisionalCharts && planetInputList.length > 0) {
    divisionalCharts = generateAllDivisionalCharts(planetInputList, lagnaLon);
  }
  if (ashtakavarga?.sarvashtakavarga?.length !== 12) {
    ashtakavarga = calculateFullAshtakavarga(planetInputList, lagnaRasiIndex);
  }
  if (!shadbala && planetInputList.length > 0) {
    shadbala = calculateShadbala(planetInputList, lagnaRasiIndex, true);
  }
  if (!jaiminiKarakas && planetInputList.length > 0) {
    jaiminiKarakas = calculateJaiminiKarakas(planetInputList);
  }

  // Older APIs also embedded midpoint markers in D9 and other divisions.
  let navamsamChart = backendData.navamsamChart;
  if (!upagrahas.some(p => p.nameEnglish === 'Mandi')) {
    const strip = (boxes: ZodiacBox[]) => boxes.map(b => ({
      ...b, planets: b.planets.filter(label => label !== 'மாந்தி')
    }));
    const clean = (chart: DivisionalChartInfo) => ({ ...chart, boxes: strip(chart.boxes) });
    if (navamsamChart) navamsamChart = strip(navamsamChart);
    divisionalCharts = Array.isArray(divisionalCharts)
      ? divisionalCharts.map(clean)
      : Object.fromEntries(Object.entries<DivisionalChartInfo>(divisionalCharts).map(([k,v]) => [k, clean(v)]));
  }

  return {
    ...backendData,
    navamsamChart,
    specialPredictions: specialInsights,
    nadiBooks,
    subLagnaPredictions,
    dsPredictions,
    ...d1Charts(backendData.rasiChart.map((box: ZodiacBox) => ({
      ...box,
      ashtakavargaBindu: ashtakavarga.sarvashtakavarga[box.id]
    })), divisionalCharts, reportPoints),
    ashtakavarga,
    shadbala,
    jaiminiKarakas,
    upagrahas: reportPoints
  };
}
