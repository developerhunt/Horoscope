import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateBmi,
  calculateCashDenominations,
  calculateCompoundInterest,
  calculateDateDiff,
  calculateDiscount,
  calculateEmi,
  calculateGst,
  calculatePercentage,
  calculateSimpleInterest,
  CompoundingFrequency,
  convertUnit,
  PercentageMode,
  UnitCategory,
} from '../src/tools/calculators';

const GOLDEN = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/tools_golden.json'), 'utf-8'),
);

test('EMI reducing balance, zero-rate, and final-installment rounding match golden fixture', () => {
  for (const vec of GOLDEN.emi) {
    const res = calculateEmi(vec.principal, vec.annualRatePct, vec.tenureMonths);
    assert.equal(res.monthlyEmi, vec.monthlyEmi);
    assert.equal(res.schedule.length, vec.tenureMonths);
    assert.equal(res.schedule[res.schedule.length - 1].balance, vec.lastBalance);
    if (vec.lastInstallment !== undefined) {
      assert.equal(res.schedule[res.schedule.length - 1].emi, vec.lastInstallment);
    }
    if (vec.totalInterest !== undefined) {
      assert.equal(res.totalInterest, vec.totalInterest);
    }
    if (vec.totalPayment !== undefined) {
      assert.equal(res.totalPayment, vec.totalPayment);
    }
    // Amortization principal payments must sum strictly to principal
    const sumPrinCents = res.schedule.reduce((acc, r) => acc + Math.round(r.principalPaid * 100), 0);
    assert.equal(sumPrinCents, Math.round(vec.principal * 100));
  }
});

test('Simple and compound interest match golden fixture and explicit compounding frequencies', () => {
  const si = calculateSimpleInterest(
    GOLDEN.simpleInterest.principal,
    GOLDEN.simpleInterest.annualRatePct,
    GOLDEN.simpleInterest.years,
  );
  assert.equal(si.interest, GOLDEN.simpleInterest.interest);
  assert.equal(si.totalAmount, GOLDEN.simpleInterest.totalAmount);

  for (const vec of GOLDEN.compoundInterest) {
    const ci = calculateCompoundInterest(
      vec.principal,
      vec.annualRatePct,
      vec.years,
      vec.frequency as CompoundingFrequency,
    );
    assert.equal(ci.interest, vec.interest);
    assert.equal(ci.totalAmount, vec.totalAmount);
    if (vec.effectiveAnnualRatePct !== undefined) {
      assert.equal(ci.effectiveAnnualRatePct, vec.effectiveAnnualRatePct);
    }
  }
});

test('GST inclusive/exclusive CGST+SGST vs IGST incl. odd-paise split match golden fixture', () => {
  for (const vec of GOLDEN.gst) {
    const res = calculateGst(vec.amount, vec.ratePct, vec.mode, vec.supplyType);
    assert.equal(res.baseAmount, vec.baseAmount);
    assert.equal(res.gstAmount, vec.gstAmount);
    assert.equal(res.cgst, vec.cgst);
    assert.equal(res.sgst, vec.sgst);
    assert.equal(res.igst, vec.igst);
    assert.equal(res.totalAmount, vec.totalAmount);
    assert.equal(Math.round((res.cgst + res.sgst + res.igst) * 100), Math.round(res.gstAmount * 100));
  }
});

test('Discount, percentage, cash counter, Gregorian date diff, units, and BMI match golden fixture', () => {
  const d = calculateDiscount(
    GOLDEN.discount.originalPrice,
    GOLDEN.discount.discountPct,
    GOLDEN.discount.extraDiscountPct,
  );
  assert.equal(d.savings, GOLDEN.discount.savings);
  assert.equal(d.finalPrice, GOLDEN.discount.finalPrice);
  assert.equal(d.effectiveDiscountPct, GOLDEN.discount.effectiveDiscountPct);

  for (const vec of GOLDEN.percentage) {
    const p = calculatePercentage(vec.mode as PercentageMode, vec.a, vec.b);
    assert.equal(p.result, vec.result);
  }

  const cash = calculateCashDenominations(GOLDEN.cash.counts);
  assert.equal(cash.totalNotes, GOLDEN.cash.totalNotes);
  assert.equal(cash.totalAmount, GOLDEN.cash.totalAmount);

  for (const vec of GOLDEN.dateDiff) {
    const dd = calculateDateDiff(vec.startDate, vec.endDate);
    assert.equal(dd.years, vec.years);
    assert.equal(dd.months, vec.months);
    assert.equal(dd.days, vec.days);
    assert.equal(dd.totalDays, vec.totalDays);
  }

  for (const vec of GOLDEN.units) {
    const u = convertUnit(vec.category as UnitCategory, vec.value, vec.fromUnit, vec.toUnit);
    assert.equal(u.result, vec.result);
  }

  const bmi = calculateBmi(GOLDEN.bmi.weightKg, GOLDEN.bmi.heightCm);
  assert.equal(bmi.bmi, GOLDEN.bmi.bmi);
  assert.equal(bmi.category, GOLDEN.bmi.category);
  assert.equal(bmi.categorySuppressed, false);

  // Suppress category for minors and pregnancy
  const minor = calculateBmi(50, 160, 15, false);
  assert.equal(minor.categorySuppressed, true);
  assert.equal(minor.category, null);
  assert.equal(minor.categoryLabelTa, null);

  const preg = calculateBmi(65, 165, 28, true);
  assert.equal(preg.categorySuppressed, true);
  assert.equal(preg.category, null);
});

test('Validation guards reject NaN, Infinity, negative, zero, divide-by-zero, invalid dates, and below absolute zero', () => {
  assert.throws(() => calculateEmi(0, 12, 12));
  assert.throws(() => calculateEmi(-5000, 12, 12));
  assert.throws(() => calculateEmi(Number.NaN, 12, 12));
  assert.throws(() => calculateEmi(100000, -1, 12));
  assert.throws(() => calculateEmi(100000, 12, 0));
  assert.throws(() => calculateEmi(100000, 12, 12.5));
  assert.throws(() => calculatePercentage('what_percent', 10, 0));
  assert.throws(() => calculatePercentage('percent_change', 0, 10));
  assert.throws(() => calculateGst(1000, -5, 'exclusive', 'intra_state'));
  assert.throws(() => calculateGst(1000, 101, 'exclusive', 'intra_state'));
  assert.throws(() => calculateCashDenominations({ '500': -1 }));
  assert.throws(() => calculateCashDenominations({ '999': 1 }));
  assert.throws(() => calculateDateDiff('2024-02-30', '2024-03-01'));
  assert.throws(() => calculateDateDiff('2025-01-01', '2024-01-01'));
  assert.throws(() => convertUnit('temperature', -273.16, 'C', 'K'));
  assert.throws(() => convertUnit('temperature', -460, 'F', 'C'));
  assert.throws(() => convertUnit('temperature', -0.01, 'K', 'C'));
  assert.throws(() => convertUnit('area', -10, 'sq_ft', 'cent'));
  assert.throws(() => calculateBmi(0, 175));
  assert.throws(() => calculateBmi(70, Number.POSITIVE_INFINITY));
});
