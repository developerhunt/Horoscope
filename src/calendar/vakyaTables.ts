/**
 * Ancient Vākyakaraṇa numerical tables (clean-room TypeScript transcription).
 *
 * Historical numeric facts only — no copied prose, editorial commentary, or
 * unlicensed modern code:
 *  - Solar ahargaṇa constants, 37 Bhūpādi corrections (10-day intervals from
 *    Meṣa Saṅkramaṇa), 248 Vararuci Candravākyas (gīrṇaḥ śreyādi), Moon cycle
 *    constants (12,372 / 3,031 / 248 days), and 12 Mānyādi lunar corrections
 *    (at the ingress of Meṣa..Mīna) from the classical Vākyakaraṇa with
 *    Sundararāja's Laghuprakāśikā (critical numerical tables ed. T. S. Kuppanna
 *    Sastri & K. V. Sarma, 1962, pp. 125–134, 251–254, and Introduction p. xvi
 *    fn. 1), cross-checked against Warren's Kala Sankalita (1825) conventions
 *    and Apache-2.0 tamil-toolkit specification notes.
 *
 * Note on printed row 148: rows 100 ([8, 1, 17]) and 148 ([4, 26, 17]) sum to
 * 12r 27°34′, which is 10 arcminutes short of the complementary identity
 * 12r 27°44′ satisfied by every other pair. The printed historical value is
 * preserved verbatim rather than silently altered.
 */

/** Civil UTC day number (days since 1970-01-01) for Kali day 1,844,004 (1947-10-11). */
export const VAKYA_KALI_REF_DAY = 1844004;
export const VAKYA_KALI_REF_UTC_DAY = Math.floor(Date.UTC(1947, 9, 11) / 86400000);

/**
 * Ujjain mean sunrise instant in UTC milliseconds-of-day.
 * Ujjain longitude = 75°47′E (75.783333°E) ⇒ 06:00 LMT = 06:26:52 IST = 00:56:52 UTC.
 */
export const UJJAIN_LONGITUDE_DEG = 75 + 47 / 60;
export const UJJAIN_MEAN_SUNRISE_UTC_MS = (0 * 3600 + 56 * 60 + 52) * 1000;

/** Solar year rational ahargaṇa: A(y) = 365*y + y/4 + (5*y - 1237)/576 (y = Kali year). */
export const SAKA_TO_KALI_YEAR = 3179;
export const SOLAR_AHARGANA_NUM = 5;
export const SOLAR_AHARGANA_SUB = 1237;
export const SOLAR_AHARGANA_DEN = 576;

/**
 * 37 Bhūpādi solar equation-of-center corrections in arcminutes at 10-day
 * intervals (days 10, 20, ..., 370) after Meṣa Saṅkramaṇa; origin day 0 is 0′.
 */
export const BHUPADI_MINUTES: readonly number[] = [
  0,
  14, 32, 54, 78, 105, 133, 163, 194, 224, 254,
  284, 311, 335, 358, 376, 391, 403, 411, 415, 416,
  412, 406, 398, 386, 374, 361, 347, 334, 322, 311,
  303, 297, 295, 296, 301, 309, 322,
];

/** True-Moon śodhya and hierarchical anomalistic cycle constants. */
export const MOON_SODHYA_KALI_DAY = 1600984;
export const MOON_CYCLE_1_DAYS = 12372;
export const MOON_CYCLE_2_DAYS = 3031;
export const MOON_CYCLE_3_DAYS = 248;

/** Angular increments in arcseconds: [rasi, deg, min, sec] converted cleanly. */
const rdms = (r: number, d: number, m: number, s: number) =>
  (r * 30 + d) * 3600 + m * 60 + s;

export const MOON_CYCLE_1_ARCSEC = rdms(9, 27, 48, 10);
export const MOON_CYCLE_2_ARCSEC = rdms(11, 7, 31, 1);
export const MOON_CYCLE_3_ARCSEC = rdms(0, 27, 44, 6);
export const MOON_DHRUVA_ARCSEC = rdms(7, 2, 0, 7);
export const MOON_DAILY_MOTION_BASE_ARCSEC = (13 * 60 + 11) * 60;
export const MOON_CYCLE_3_VINADIS = 32;
export const MOON_CYCLE_2_VINADIS = 8;

/**
 * Traditional Mānyādi lunar corrections in arcminutes at the ingress of each
 * sidereal solar sign from Meṣa (index 0) through Mīna (index 11).
 * From the 1962 critical edition Introduction p. xvi footnote 1 (ordered in
 * the text from Vṛṣabha..Meṣa as 15, 10, 7, 8, 11, 17, 23, 28, 30, 29, 26, 21).
 */
export const MANYADI_INGRESS_ARCMIN: readonly number[] = [
  21, // Meṣa (0° · Chithirai)
  15, // Vṛṣabha (30° · Vaikasi)
  10, // Mithuna (60° · Aani)
  7,  // Karkaṭaka (90° · Aadi)
  8,  // Siṁha (120° · Avani)
  11, // Kanyā (150° · Purattasi)
  17, // Tulā (180° · Aippasi)
  23, // Vṛścika (210° · Karthigai)
  28, // Dhanu (240° · Margazhi)
  30, // Makara (270° · Thai)
  29, // Kumbha (300° · Maasi)
  26, // Mīna (330° · Panguni)
];

/**
 * 248 Vararuci Candravākyas (gīrṇaḥ śreyādi) as [rasi, degrees, minutes],
 * 1-indexed logically (array index 0 = row 1, array index 247 = row 248).
 */
export const CANDRAVAKYA_RDM: readonly (readonly [number, number, number])[] = [
  [0, 12, 3], [0, 24, 9], [1, 6, 22], [1, 18, 44], [2, 1, 19], // 1-5
  [2, 14, 9], [2, 27, 13], [3, 10, 33], [3, 24, 9], [4, 7, 58], // 6-10
  [4, 21, 58], [5, 6, 8], [5, 20, 25], [6, 4, 44], [6, 19, 2], // 11-15
  [7, 3, 15], [7, 17, 22], [8, 1, 17], [8, 15, 1], [8, 28, 29], // 16-20
  [9, 11, 42], [9, 24, 40], [10, 7, 23], [10, 19, 52], [11, 2, 10], // 21-25
  [11, 14, 19], [11, 26, 24], [0, 8, 26], [0, 20, 30], [1, 2, 38], // 26-30
  [1, 14, 55], [1, 27, 23], [2, 10, 4], [2, 23, 0], [3, 6, 12], // 31-35
  [3, 19, 39], [4, 3, 21], [4, 17, 15], [5, 1, 20], [5, 15, 33], // 36-40
  [5, 29, 51], [6, 14, 10], [6, 28, 27], [7, 12, 37], [7, 26, 39], // 41-45
  [8, 10, 30], [8, 24, 7], [9, 7, 29], [9, 20, 35], [10, 3, 26], // 46-50
  [10, 16, 2], [10, 28, 26], [11, 10, 40], [11, 22, 46], [0, 4, 49], // 51-55
  [0, 16, 52], [0, 28, 58], [1, 11, 10], [1, 23, 31], [2, 6, 5], // 56-60
  [2, 18, 52], [3, 1, 55], [3, 15, 14], [3, 28, 47], [4, 12, 35], // 61-65
  [4, 26, 34], [5, 10, 44], [5, 24, 59], [6, 9, 18], [6, 23, 36], // 66-70
  [7, 7, 51], [7, 21, 58], [8, 5, 55], [8, 19, 40], [9, 3, 10], // 71-75
  [9, 16, 25], [9, 29, 24], [10, 12, 8], [10, 24, 39], [11, 6, 58], // 76-80
  [11, 19, 8], [0, 1, 13], [0, 13, 15], [0, 25, 19], [1, 7, 27], // 81-85
  [1, 19, 43], [2, 2, 10], [2, 14, 49], [2, 27, 43], [3, 10, 53], // 86-90
  [3, 24, 18], [4, 7, 58], [4, 21, 52], [5, 5, 56], [5, 20, 8], // 91-95
  [6, 4, 26], [6, 18, 45], [7, 3, 2], [7, 17, 13], [8, 1, 17], // 96-100
  [8, 15, 8], [8, 28, 47], [9, 12, 10], [9, 25, 18], [10, 8, 11], // 101-105
  [10, 20, 48], [11, 3, 14], [11, 15, 28], [11, 27, 36], [0, 9, 39], // 106-110
  [0, 21, 41], [1, 3, 46], [1, 15, 58], [1, 28, 18], [2, 10, 50], // 111-115
  [2, 23, 36], [3, 6, 37], [3, 19, 54], [4, 3, 26], [4, 17, 12], // 116-120
  [5, 1, 11], [5, 15, 19], [5, 29, 34], [6, 13, 52], [6, 28, 10], // 121-125
  [7, 12, 25], [7, 26, 33], [8, 10, 32], [8, 24, 18], [9, 7, 50], // 126-130
  [9, 21, 7], [10, 4, 8], [10, 16, 54], [10, 29, 26], [11, 11, 46], // 131-135
  [11, 23, 58], [0, 6, 3], [0, 18, 5], [1, 0, 8], [1, 12, 16], // 136-140
  [1, 24, 30], [2, 6, 56], [2, 19, 33], [3, 2, 26], [3, 15, 34], // 141-145
  [3, 28, 57], [4, 12, 36], [4, 26, 17], [5, 10, 31], [5, 24, 42], // 146-150
  [6, 8, 59], [6, 23, 18], [7, 7, 36], [7, 21, 48], [8, 5, 52], // 151-155
  [8, 19, 46], [9, 3, 26], [9, 16, 51], [10, 0, 1], [10, 12, 55], // 156-160
  [10, 25, 34], [11, 8, 1], [11, 20, 17], [0, 2, 25], [0, 14, 29], // 161-165
  [0, 26, 31], [1, 8, 36], [1, 20, 46], [2, 3, 5], [2, 15, 36], // 166-170
  [2, 28, 20], [3, 11, 19], [3, 24, 34], [4, 8, 4], [4, 21, 49], // 171-175
  [5, 5, 46], [5, 19, 53], [6, 4, 8], [6, 18, 26], [7, 2, 45], // 176-180
  [7, 17, 0], [8, 1, 10], [8, 15, 9], [8, 28, 57], [9, 12, 30], // 181-185
  [9, 25, 49], [10, 8, 52], [10, 21, 39], [11, 4, 13], [11, 16, 34], // 186-190
  [11, 28, 46], [0, 10, 52], [0, 22, 55], [1, 4, 58], [1, 17, 4], // 191-195
  [1, 29, 18], [2, 11, 42], [2, 24, 18], [3, 7, 9], [3, 20, 15], // 196-200
  [4, 3, 37], [4, 17, 14], [5, 1, 5], [5, 15, 7], [5, 29, 17], // 201-205
  [6, 13, 34], [6, 27, 53], [7, 12, 11], [7, 26, 24], [8, 10, 29], // 206-210
  [8, 24, 23], [9, 8, 5], [9, 21, 32], [10, 4, 44], [10, 17, 40], // 211-215
  [11, 0, 21], [11, 12, 49], [11, 25, 6], [0, 7, 14], [0, 19, 18], // 216-220
  [1, 1, 20], [1, 13, 25], [1, 25, 34], [2, 7, 52], [2, 20, 21], // 221-225
  [3, 3, 4], [3, 16, 2], [3, 29, 15], [4, 12, 43], [4, 26, 27], // 226-230
  [5, 10, 22], [5, 24, 29], [6, 8, 42], [6, 23, 0], [7, 7, 19], // 231-235
  [7, 21, 36], [8, 5, 46], [8, 19, 46], [9, 3, 35], [9, 17, 11], // 236-240
  [10, 0, 31], [10, 13, 35], [10, 26, 25], [11, 9, 0], [11, 21, 22], // 241-245
  [0, 3, 35], [0, 15, 41], [0, 27, 44], // 246-248
];
