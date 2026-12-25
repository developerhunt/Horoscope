/**
 * Pure TypeScript calculation engine for Tamil 'கருவிகள்' (Tools).
 * Mirrors backend/tamil_tools/calculators.py with identical validation rules
 * and half-up decimal rounding (zero external APIs, zero astrology coupling).
 */

export const GST_SOURCE_URL = 'https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html';
export const DATE_DIFF_SOURCE_URL = 'https://tc39.es/proposal-temporal/docs/plaindate.html';
export const NIST_UNITS_SOURCE_URL = 'https://www.nist.gov/pml/us-surveyfoot/revised-unit-conversion-factors';
export const WHO_BMI_SOURCE_URL =
  'https://www.who.int/europe/news-room/fact-sheets/item/nutrition---maintaining-a-healthy-lifestyle';

export const INR_DENOMINATIONS = [2000, 500, 200, 100, 50, 20, 10, 5, 2, 1] as const;

export const LENGTH_TO_METERS: Readonly<Record<string, number>> = {
  m: 1,
  cm: 0.01,
  mm: 0.001,
  km: 1000,
  in: 0.0254,
  ft: 0.3048,
  yd: 0.9144,
  mile: 1609.344,
};

const SQ_FT_TO_SQ_M = 0.3048 * 0.3048; // 0.09290304 exact
export const AREA_TO_SQ_M: Readonly<Record<string, number>> = {
  sq_m: 1,
  sq_ft: SQ_FT_TO_SQ_M,
  sq_yd: 0.9144 * 0.9144,
  cent: 435.6 * SQ_FT_TO_SQ_M,
  acre: 43560 * SQ_FT_TO_SQ_M,
  hectare: 10000,
  are: 100,
  ground: 2400 * SQ_FT_TO_SQ_M,
};

export type CompoundingFrequency = 'yearly' | 'half_yearly' | 'quarterly' | 'monthly' | 'daily';

export const COMPOUNDING_FREQUENCIES: Readonly<Record<CompoundingFrequency, number>> = {
  yearly: 1,
  half_yearly: 2,
  quarterly: 4,
  monthly: 12,
  daily: 365,
};

/** Exact half-up rounding matching Python Decimal ROUND_HALF_UP. */
export function roundHalfUp(value: number, decimals = 2): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('Finite number required.');
  }
  const factor = 10 ** decimals;
  const sign = value < 0 ? -1 : 1;
  const scaled = Math.abs(value) * factor;
  const rounded = Math.floor(scaled + 0.5 + 1e-12);
  const res = (sign * rounded) / factor;
  return res === 0 ? 0 : res;
}

function requireFinite(value: number, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${name} must be a valid finite number.`);
  }
  return value;
}

function requirePositive(value: number, name: string): number {
  const v = requireFinite(value, name);
  if (v <= 0) throw new Error(`${name} must be greater than 0.`);
  return v;
}

function requireNonNegative(value: number, name: string): number {
  const v = requireFinite(value, name);
  if (v < 0) throw new Error(`${name} cannot be negative.`);
  return v;
}

function requirePosInt(value: number, name: string, maxValue?: number): number {
  const v = requireFinite(value, name);
  if (!Number.isInteger(v) || v <= 0) {
    throw new Error(`${name} must be a positive whole number.`);
  }
  if (maxValue !== undefined && v > maxValue) {
    throw new Error(`${name} must be at most ${maxValue}.`);
  }
  return v;
}

// ---------------------------------------------------------------------------
// 1. EMI Reducing Balance + Amortization
// ---------------------------------------------------------------------------
export interface EmiScheduleRow {
  month: number;
  emi: number;
  principalPaid: number;
  interestPaid: number;
  balance: number;
}

export interface EmiResult {
  principal: number;
  annualRatePct: number;
  tenureMonths: number;
  monthlyEmi: number;
  totalInterest: number;
  totalPayment: number;
  schedule: EmiScheduleRow[];
}

export function calculateEmi(principal: number, annualRatePct: number, tenureMonths: number): EmiResult {
  const p = requirePositive(principal, 'principal');
  const ratePct = requireNonNegative(annualRatePct, 'annualRatePct');
  if (ratePct > 200) throw new Error('annualRatePct must be at most 200%.');
  const n = requirePosInt(tenureMonths, 'tenureMonths', 1200);

  const pCents = roundHalfUp(p * 100, 0);
  if (ratePct === 0) {
    const baseEmiCents = Math.floor(pCents / n);
    const emiVal = roundHalfUp(p / n, 2);
    const schedule: EmiScheduleRow[] = [];
    let balanceCents = pCents;
    let totalPaidCents = 0;
    for (let m = 1; m <= n; m++) {
      const isLast = m === n;
      const prinCents = isLast ? balanceCents : Math.min(balanceCents, baseEmiCents);
      const instCents = prinCents;
      balanceCents -= prinCents;
      totalPaidCents += instCents;
      schedule.push({
        month: m,
        emi: roundHalfUp(instCents / 100, 2),
        principalPaid: roundHalfUp(prinCents / 100, 2),
        interestPaid: 0,
        balance: roundHalfUp(balanceCents / 100, 2),
      });
    }
    return {
      principal: roundHalfUp(pCents / 100, 2),
      annualRatePct: roundHalfUp(ratePct, 4),
      tenureMonths: n,
      monthlyEmi: emiVal,
      totalInterest: 0,
      totalPayment: roundHalfUp(totalPaidCents / 100, 2),
      schedule,
    };
  }

  const r = ratePct / 1200;
  const factor = (1 + r) ** n;
  const rawEmi = (p * r * factor) / (factor - 1);
  const emiCents = roundHalfUp(rawEmi * 100, 0);

  const schedule: EmiScheduleRow[] = [];
  let balanceCents = pCents;
  let totalInterestCents = 0;
  let totalPaidCents = 0;
  for (let m = 1; m <= n; m++) {
    const interestCents = roundHalfUp(balanceCents * r, 0);
    let prinCents: number;
    let instCents: number;
    if (m === n) {
      prinCents = balanceCents;
      instCents = prinCents + interestCents;
      balanceCents = 0;
    } else {
      prinCents = emiCents - interestCents;
      if (prinCents >= balanceCents) {
        prinCents = balanceCents;
        instCents = prinCents + interestCents;
        balanceCents = 0;
      } else {
        instCents = emiCents;
        balanceCents -= prinCents;
      }
    }
    totalInterestCents += interestCents;
    totalPaidCents += instCents;
    schedule.push({
      month: m,
      emi: roundHalfUp(instCents / 100, 2),
      principalPaid: roundHalfUp(prinCents / 100, 2),
      interestPaid: roundHalfUp(interestCents / 100, 2),
      balance: roundHalfUp(balanceCents / 100, 2),
    });
  }

  return {
    principal: roundHalfUp(pCents / 100, 2),
    annualRatePct: roundHalfUp(ratePct, 4),
    tenureMonths: n,
    monthlyEmi: roundHalfUp(emiCents / 100, 2),
    totalInterest: roundHalfUp(totalInterestCents / 100, 2),
    totalPayment: roundHalfUp(totalPaidCents / 100, 2),
    schedule,
  };
}

// ---------------------------------------------------------------------------
// 2. Simple & Compound Interest
// ---------------------------------------------------------------------------
export interface SimpleInterestResult {
  mode: 'simple';
  principal: number;
  annualRatePct: number;
  years: number;
  interest: number;
  totalAmount: number;
}

export interface CompoundInterestResult {
  mode: 'compound';
  principal: number;
  annualRatePct: number;
  years: number;
  frequency: CompoundingFrequency;
  periodsPerYear: number;
  effectiveAnnualRatePct: number;
  interest: number;
  totalAmount: number;
}

export function calculateSimpleInterest(
  principal: number,
  annualRatePct: number,
  years: number,
): SimpleInterestResult {
  const p = requirePositive(principal, 'principal');
  const r = requireNonNegative(annualRatePct, 'annualRatePct');
  const t = requireNonNegative(years, 'years');
  if (r > 500 || t > 200) throw new Error('Interest rate or duration exceeds supported range.');
  const interest = (p * r * t) / 100;
  return {
    mode: 'simple',
    principal: roundHalfUp(p, 2),
    annualRatePct: roundHalfUp(r, 4),
    years: roundHalfUp(t, 4),
    interest: roundHalfUp(interest, 2),
    totalAmount: roundHalfUp(p + interest, 2),
  };
}

export function calculateCompoundInterest(
  principal: number,
  annualRatePct: number,
  years: number,
  frequency: CompoundingFrequency = 'yearly',
): CompoundInterestResult {
  const p = requirePositive(principal, 'principal');
  const r = requireNonNegative(annualRatePct, 'annualRatePct');
  const t = requireNonNegative(years, 'years');
  if (r > 500 || t > 200) throw new Error('Interest rate or duration exceeds supported range.');
  const k = COMPOUNDING_FREQUENCIES[frequency];
  if (!k) throw new Error(`Unsupported compounding frequency '${frequency}'.`);
  const total = p * (1 + r / (100 * k)) ** (k * t);
  if (!Number.isFinite(total)) throw new Error('Computed compound amount overflowed.');
  const effRate = ((1 + r / (100 * k)) ** k - 1) * 100;
  return {
    mode: 'compound',
    principal: roundHalfUp(p, 2),
    annualRatePct: roundHalfUp(r, 4),
    years: roundHalfUp(t, 4),
    frequency,
    periodsPerYear: k,
    effectiveAnnualRatePct: roundHalfUp(effRate, 4),
    interest: roundHalfUp(total - p, 2),
    totalAmount: roundHalfUp(total, 2),
  };
}

// ---------------------------------------------------------------------------
// 3. GST Calculator (User-entered tax rate only — no default legal rate)
// ---------------------------------------------------------------------------
export interface GstResult {
  mode: 'exclusive' | 'inclusive';
  supplyType: 'intra_state' | 'inter_state';
  ratePct: number;
  baseAmount: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  sourceUrl: string;
}

export function calculateGst(
  amount: number,
  ratePct: number,
  mode: 'exclusive' | 'inclusive' = 'exclusive',
  supplyType: 'intra_state' | 'inter_state' = 'intra_state',
): GstResult {
  const amt = requireNonNegative(amount, 'amount');
  const rate = requireNonNegative(ratePct, 'ratePct');
  if (rate > 100) throw new Error('GST rate must be between 0% and 100%.');
  if (mode !== 'exclusive' && mode !== 'inclusive') {
    throw new Error("GST mode must be 'exclusive' or 'inclusive'.");
  }
  if (supplyType !== 'intra_state' && supplyType !== 'inter_state') {
    throw new Error("supplyType must be 'intra_state' or 'inter_state'.");
  }

  let baseCents: number;
  let gstCents: number;
  let totalCents: number;
  if (mode === 'exclusive') {
    baseCents = roundHalfUp(amt * 100, 0);
    gstCents = roundHalfUp(((amt * rate) / 100) * 100, 0);
    totalCents = baseCents + gstCents;
  } else {
    totalCents = roundHalfUp(amt * 100, 0);
    baseCents = roundHalfUp((amt / (1 + rate / 100)) * 100, 0);
    gstCents = totalCents - baseCents;
  }

  let cgstCents = 0;
  let sgstCents = 0;
  let igstCents = 0;
  if (supplyType === 'intra_state') {
    cgstCents = Math.floor((gstCents + 1) / 2);
    sgstCents = gstCents - cgstCents;
  } else {
    igstCents = gstCents;
  }

  return {
    mode,
    supplyType,
    ratePct: roundHalfUp(rate, 4),
    baseAmount: roundHalfUp(baseCents / 100, 2),
    gstAmount: roundHalfUp(gstCents / 100, 2),
    cgst: roundHalfUp(cgstCents / 100, 2),
    sgst: roundHalfUp(sgstCents / 100, 2),
    igst: roundHalfUp(igstCents / 100, 2),
    totalAmount: roundHalfUp(totalCents / 100, 2),
    sourceUrl: GST_SOURCE_URL,
  };
}

// ---------------------------------------------------------------------------
// 4. Discount Calculator
// ---------------------------------------------------------------------------
export interface DiscountResult {
  originalPrice: number;
  discountPct: number;
  extraDiscountPct: number;
  savings: number;
  finalPrice: number;
  effectiveDiscountPct: number;
}

export function calculateDiscount(
  originalPrice: number,
  discountPct: number,
  extraDiscountPct = 0,
): DiscountResult {
  const price = requireNonNegative(originalPrice, 'originalPrice');
  const d1 = requireNonNegative(discountPct, 'discountPct');
  const d2 = requireNonNegative(extraDiscountPct, 'extraDiscountPct');
  if (d1 > 100 || d2 > 100) throw new Error('Discount percentage must be between 0% and 100%.');
  const finalPrice = price * (1 - d1 / 100) * (1 - d2 / 100);
  const savings = price - finalPrice;
  const effPct = price > 0 ? (savings / price) * 100 : 0;
  return {
    originalPrice: roundHalfUp(price, 2),
    discountPct: roundHalfUp(d1, 2),
    extraDiscountPct: roundHalfUp(d2, 2),
    savings: roundHalfUp(savings, 2),
    finalPrice: roundHalfUp(finalPrice, 2),
    effectiveDiscountPct: roundHalfUp(effPct, 2),
  };
}

// ---------------------------------------------------------------------------
// 5. Percentage Calculator
// ---------------------------------------------------------------------------
export type PercentageMode = 'percent_of' | 'what_percent' | 'percent_change';

export interface PercentageResult {
  mode: PercentageMode;
  a: number;
  b: number;
  result: number;
}

export function calculatePercentage(mode: PercentageMode, a: number, b: number): PercentageResult {
  const va = requireFinite(a, 'a');
  const vb = requireFinite(b, 'b');
  if (mode === 'percent_of') {
    return { mode, a: va, b: vb, result: roundHalfUp((va / 100) * vb, 4) };
  }
  if (mode === 'what_percent') {
    if (vb === 0) throw new Error('Divide by zero: denominator (b) cannot be 0.');
    return { mode, a: va, b: vb, result: roundHalfUp((va / vb) * 100, 4) };
  }
  if (mode === 'percent_change') {
    if (va === 0) throw new Error('Divide by zero: initial value (a) cannot be 0.');
    return { mode, a: va, b: vb, result: roundHalfUp(((vb - va) / va) * 100, 4) };
  }
  throw new Error(`Unsupported percentage mode '${mode}'.`);
}

// ---------------------------------------------------------------------------
// 6. Cash Denomination Counter (INR)
// ---------------------------------------------------------------------------
export interface CashResult {
  rows: { denomination: number; count: number; subtotal: number }[];
  totalNotes: number;
  totalAmount: number;
}

export function calculateCashDenominations(counts: Readonly<Record<string, number>>): CashResult {
  const allowed = new Set(INR_DENOMINATIONS.map(String));
  for (const k of Object.keys(counts)) {
    if (!allowed.has(k)) throw new Error(`Unsupported denomination: ${k}`);
  }
  let totalNotes = 0;
  let totalAmount = 0;
  const rows = INR_DENOMINATIONS.map((denom) => {
    const raw = counts[String(denom)] ?? 0;
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0) {
      throw new Error(`Count for ${denom} must be a non-negative integer.`);
    }
    if (raw > 1_000_000) throw new Error(`Count for ${denom} exceeds limit.`);
    const subtotal = denom * raw;
    totalNotes += raw;
    totalAmount += subtotal;
    return { denomination: denom, count: raw, subtotal };
  });
  return { rows, totalNotes, totalAmount };
}

// ---------------------------------------------------------------------------
// 7. Age / Date Difference (True Gregorian Calendar Arithmetic)
// ---------------------------------------------------------------------------
export interface DateDiffResult {
  startDate: string;
  endDate: string;
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  totalWeeks: number;
  remainingDaysAfterWeeks: number;
  totalDays: number;
  nextBirthdayDate: string;
  daysToNextBirthday: number;
  sourceUrl: string;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  const base = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month === 2 && isLeapYear(year) ? 29 : base[month];
}

function parseIsoDate(iso: string, label: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(`Invalid ${label} '${iso}'.`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1 || y > 9999 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) {
    throw new Error(`Invalid ${label} '${iso}'.`);
  }
  return { y, m, d };
}

function toEpochDay(y: number, m: number, d: number): number {
  // Pure UTC Gregorian day index (exact integer, zero DST issues)
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function addMonthsClamped(y: number, m: number, d: number, months: number): { y: number; m: number; d: number } {
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return { y: ny, m: nm, d: Math.min(d, daysInMonth(ny, nm)) };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function fmtIso(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`;
}

export function calculateDateDiff(startIso: string, endIso: string): DateDiffResult {
  const start = parseIsoDate(startIso, 'startDate');
  const end = parseIsoDate(endIso, 'endDate');
  const startDay = toEpochDay(start.y, start.m, start.d);
  const endDay = toEpochDay(end.y, end.m, end.d);
  if (endDay < startDay) throw new Error('End date must be on or after start date.');

  let totalMonths = (end.y - start.y) * 12 + (end.m - start.m);
  let anchor = addMonthsClamped(start.y, start.m, start.d, totalMonths);
  if (toEpochDay(anchor.y, anchor.m, anchor.d) > endDay) {
    totalMonths -= 1;
    anchor = addMonthsClamped(start.y, start.m, start.d, totalMonths);
  }
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const days = endDay - toEpochDay(anchor.y, anchor.m, anchor.d);
  const totalDays = endDay - startDay;
  const totalWeeks = Math.floor(totalDays / 7);
  const remainingDaysAfterWeeks = totalDays % 7;

  const makeBday = (yr: number) => ({
    y: yr,
    m: start.m,
    d: start.m === 2 && start.d === 29 && !isLeapYear(yr) ? 28 : start.d,
  });
  let nextBday = makeBday(end.y);
  if (toEpochDay(nextBday.y, nextBday.m, nextBday.d) <= endDay) {
    nextBday = makeBday(end.y + 1);
  }
  const daysToNextBirthday = toEpochDay(nextBday.y, nextBday.m, nextBday.d) - endDay;

  return {
    startDate: fmtIso(start.y, start.m, start.d),
    endDate: fmtIso(end.y, end.m, end.d),
    years,
    months,
    days,
    totalMonths,
    totalWeeks,
    remainingDaysAfterWeeks,
    totalDays,
    nextBirthdayDate: fmtIso(nextBday.y, nextBday.m, nextBday.d),
    daysToNextBirthday,
    sourceUrl: DATE_DIFF_SOURCE_URL,
  };
}

// ---------------------------------------------------------------------------
// 8. Unit / Land / Temperature Converter (NIST Revised Factors)
// ---------------------------------------------------------------------------
export type UnitCategory = 'area' | 'length' | 'temperature';

export interface UnitConvertResult {
  category: UnitCategory;
  value: number;
  fromUnit: string;
  toUnit: string;
  result: number;
  sourceUrl: string;
}

export function convertUnit(
  category: UnitCategory,
  value: number,
  fromUnit: string,
  toUnit: string,
): UnitConvertResult {
  const val = requireFinite(value, 'value');
  if (category === 'area') {
    const f = AREA_TO_SQ_M[fromUnit];
    const t = AREA_TO_SQ_M[toUnit];
    if (f === undefined || t === undefined) {
      throw new Error(`Unsupported area unit conversion: ${fromUnit} -> ${toUnit}`);
    }
    if (val < 0) throw new Error('Area value cannot be negative.');
    return {
      category,
      value: val,
      fromUnit,
      toUnit,
      result: roundHalfUp((val * f) / t, 5),
      sourceUrl: NIST_UNITS_SOURCE_URL,
    };
  }
  if (category === 'length') {
    const f = LENGTH_TO_METERS[fromUnit];
    const t = LENGTH_TO_METERS[toUnit];
    if (f === undefined || t === undefined) {
      throw new Error(`Unsupported length unit conversion: ${fromUnit} -> ${toUnit}`);
    }
    if (val < 0) throw new Error('Length value cannot be negative.');
    return {
      category,
      value: val,
      fromUnit,
      toUnit,
      result: roundHalfUp((val * f) / t, 5),
      sourceUrl: NIST_UNITS_SOURCE_URL,
    };
  }
  if (category === 'temperature') {
    if (!['C', 'F', 'K'].includes(fromUnit) || !['C', 'F', 'K'].includes(toUnit)) {
      throw new Error(`Unsupported temperature unit conversion: ${fromUnit} -> ${toUnit}`);
    }
    let kelvin: number;
    if (fromUnit === 'C') kelvin = val + 273.15;
    else if (fromUnit === 'F') kelvin = (val + 459.67) * (5 / 9);
    else kelvin = val;
    if (kelvin < -1e-9) {
      throw new Error('Temperature cannot be below absolute zero (0 K / -273.15 °C / -459.67 °F).');
    }
    if (kelvin < 0) kelvin = 0;
    let res: number;
    if (toUnit === 'C') res = kelvin - 273.15;
    else if (toUnit === 'F') res = kelvin * (9 / 5) - 459.67;
    else res = kelvin;
    return {
      category,
      value: val,
      fromUnit,
      toUnit,
      result: roundHalfUp(res, 2),
      sourceUrl: NIST_UNITS_SOURCE_URL,
    };
  }
  throw new Error(`Unsupported unit category '${category}'.`);
}

// ---------------------------------------------------------------------------
// 9. Adult BMI Calculator (Informational Only — No Diagnosis)
// ---------------------------------------------------------------------------
export interface BmiResult {
  weightKg: number;
  heightCm: number;
  bmi: number;
  categorySuppressed: boolean;
  category: 'underweight' | 'normal' | 'overweight' | 'obesity' | null;
  categoryLabelTa: string | null;
  noteTa: string;
  sourceUrl: string;
}

export function calculateBmi(
  weightKg: number,
  heightCm: number,
  ageYears?: number | null,
  pregnant = false,
): BmiResult {
  const w = requirePositive(weightKg, 'weightKg');
  const hCm = requirePositive(heightCm, 'heightCm');
  if (w > 500) throw new Error('weightKg must be at most 500 kg.');
  if (hCm < 50 || hCm > 280) throw new Error('heightCm must be between 50 cm and 280 cm.');
  let a: number | null = null;
  if (ageYears !== undefined && ageYears !== null) {
    a = requireNonNegative(ageYears, 'ageYears');
    if (a > 130) throw new Error('ageYears must be at most 130.');
  }

  const hM = hCm / 100;
  const bmi = roundHalfUp(w / (hM * hM), 2);
  const categorySuppressed = (a !== null && a < 18) || Boolean(pregnant);

  if (categorySuppressed) {
    return {
      weightKg: roundHalfUp(w, 2),
      heightCm: roundHalfUp(hCm, 2),
      bmi,
      categorySuppressed: true,
      category: null,
      categoryLabelTa: null,
      noteTa:
        '18 வயதுக்குட்பட்டவர்களுக்கும் கர்ப்ப காலத்திலும் பெரியவர்களுக்கான BMI வகைப்பாடு பொருந்தாது. மருத்துவ வழிகாட்டுதலுக்கு மருத்துவரை அணுகவும்.',
      sourceUrl: WHO_BMI_SOURCE_URL,
    };
  }

  let category: 'underweight' | 'normal' | 'overweight' | 'obesity';
  let categoryLabelTa: string;
  if (bmi < 18.5) {
    category = 'underweight';
    categoryLabelTa = 'குறைந்த எடை (தகவல் குறிப்பு)';
  } else if (bmi < 25.0) {
    category = 'normal';
    categoryLabelTa = 'சாதாரண வரம்பு (தகவல் குறிப்பு)';
  } else if (bmi < 30.0) {
    category = 'overweight';
    categoryLabelTa = 'அதிக எடை (தகவல் குறிப்பு)';
  } else {
    category = 'obesity';
    categoryLabelTa = 'உடல் பருமன் வரம்பு (தகவல் குறிப்பு)';
  }

  return {
    weightKg: roundHalfUp(w, 2),
    heightCm: roundHalfUp(hCm, 2),
    bmi,
    categorySuppressed: false,
    category,
    categoryLabelTa,
    noteTa:
      'இது பெரியவர்களுக்கான பொதுத் தகவல் மட்டுமே; மருத்துவ நோய் கண்டறிதல் அல்ல. தசை நிறை, வயது மற்றும் உடல் அமைப்பு ஆகியவற்றை BMI தனியே கணக்கிடாது.',
    sourceUrl: WHO_BMI_SOURCE_URL,
  };
}
