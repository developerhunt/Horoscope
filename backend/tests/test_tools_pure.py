"""Pure-stdlib Python tests for Tamil 'கருவிகள்' (Tools) parity with tests/fixtures/tools_golden.json."""

from __future__ import annotations

import json
import math
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.tamil_tools.calculators import (
    calculate_bmi,
    calculate_cash_denominations,
    calculate_compound_interest,
    calculate_date_diff,
    calculate_discount,
    calculate_emi,
    calculate_gst,
    calculate_percentage,
    calculate_simple_interest,
    convert_unit,
)

GOLDEN = json.loads((ROOT / "tests" / "fixtures" / "tools_golden.json").read_text(encoding="utf-8"))


class TestTamilToolsPure(unittest.TestCase):
    def test_emi_golden_and_zero_rate(self) -> None:
        for vec in GOLDEN["emi"]:
            res = calculate_emi(vec["principal"], vec["annualRatePct"], vec["tenureMonths"])
            self.assertEqual(res["monthlyEmi"], vec["monthlyEmi"])
            self.assertEqual(len(res["schedule"]), vec["tenureMonths"])
            self.assertEqual(res["schedule"][-1]["balance"], vec["lastBalance"])
            if "lastInstallment" in vec:
                self.assertEqual(res["schedule"][-1]["emi"], vec["lastInstallment"])
            if "totalInterest" in vec:
                self.assertEqual(res["totalInterest"], vec["totalInterest"])
            if "totalPayment" in vec:
                self.assertEqual(res["totalPayment"], vec["totalPayment"])
            sum_prin_cents = sum(round(row["principalPaid"] * 100) for row in res["schedule"])
            self.assertEqual(sum_prin_cents, round(vec["principal"] * 100))

    def test_interest_gst_discount_percentage_cash(self) -> None:
        si = calculate_simple_interest(
            GOLDEN["simpleInterest"]["principal"],
            GOLDEN["simpleInterest"]["annualRatePct"],
            GOLDEN["simpleInterest"]["years"],
        )
        self.assertEqual(si["interest"], GOLDEN["simpleInterest"]["interest"])
        self.assertEqual(si["totalAmount"], GOLDEN["simpleInterest"]["totalAmount"])

        for vec in GOLDEN["compoundInterest"]:
            ci = calculate_compound_interest(
                vec["principal"], vec["annualRatePct"], vec["years"], vec["frequency"]
            )
            self.assertEqual(ci["interest"], vec["interest"])
            self.assertEqual(ci["totalAmount"], vec["totalAmount"])
            if "effectiveAnnualRatePct" in vec:
                self.assertEqual(ci["effectiveAnnualRatePct"], vec["effectiveAnnualRatePct"])

        for vec in GOLDEN["gst"]:
            g = calculate_gst(vec["amount"], vec["ratePct"], vec["mode"], vec["supplyType"])
            self.assertEqual(g["baseAmount"], vec["baseAmount"])
            self.assertEqual(g["gstAmount"], vec["gstAmount"])
            self.assertEqual(g["cgst"], vec["cgst"])
            self.assertEqual(g["sgst"], vec["sgst"])
            self.assertEqual(g["igst"], vec["igst"])
            self.assertEqual(g["totalAmount"], vec["totalAmount"])

        disc = calculate_discount(
            GOLDEN["discount"]["originalPrice"],
            GOLDEN["discount"]["discountPct"],
            GOLDEN["discount"]["extraDiscountPct"],
        )
        self.assertEqual(disc["savings"], GOLDEN["discount"]["savings"])
        self.assertEqual(disc["finalPrice"], GOLDEN["discount"]["finalPrice"])

        for vec in GOLDEN["percentage"]:
            p = calculate_percentage(vec["mode"], vec["a"], vec["b"])
            self.assertEqual(p["result"], vec["result"])

        cash = calculate_cash_denominations(GOLDEN["cash"]["counts"])
        self.assertEqual(cash["totalNotes"], GOLDEN["cash"]["totalNotes"])
        self.assertEqual(cash["totalAmount"], GOLDEN["cash"]["totalAmount"])

    def test_date_diff_units_and_bmi(self) -> None:
        for vec in GOLDEN["dateDiff"]:
            dd = calculate_date_diff(vec["startDate"], vec["endDate"])
            self.assertEqual(dd["years"], vec["years"])
            self.assertEqual(dd["months"], vec["months"])
            self.assertEqual(dd["days"], vec["days"])
            self.assertEqual(dd["totalDays"], vec["totalDays"])

        for vec in GOLDEN["units"]:
            u = convert_unit(vec["category"], vec["value"], vec["fromUnit"], vec["toUnit"])
            self.assertEqual(u["result"], vec["result"])

        bmi = calculate_bmi(GOLDEN["bmi"]["weightKg"], GOLDEN["bmi"]["heightCm"])
        self.assertEqual(bmi["bmi"], GOLDEN["bmi"]["bmi"])
        self.assertEqual(bmi["category"], GOLDEN["bmi"]["category"])
        self.assertFalse(bmi["categorySuppressed"])

        minor = calculate_bmi(50, 160, 15, False)
        self.assertTrue(minor["categorySuppressed"])
        self.assertIsNone(minor["category"])

        preg = calculate_bmi(65, 165, 28, True)
        self.assertTrue(preg["categorySuppressed"])
        self.assertIsNone(preg["category"])

    def test_validation_guards(self) -> None:
        for bad_call in (
            lambda: calculate_emi(0, 12, 12),
            lambda: calculate_emi(-100, 12, 12),
            lambda: calculate_emi(math.nan, 12, 12),
            lambda: calculate_emi(100000, -1, 12),
            lambda: calculate_emi(100000, 12, 0),
            lambda: calculate_percentage("what_percent", 10, 0),
            lambda: calculate_percentage("percent_change", 0, 10),
            lambda: calculate_gst(1000, -1, "exclusive", "intra_state"),
            lambda: calculate_gst(1000, 101, "exclusive", "intra_state"),
            lambda: calculate_cash_denominations({"500": -1}),
            lambda: calculate_cash_denominations({"999": 1}),
            lambda: calculate_date_diff("2024-02-30", "2024-03-01"),
            lambda: calculate_date_diff("2025-01-01", "2024-01-01"),
            lambda: convert_unit("temperature", -273.16, "C", "K"),
            lambda: convert_unit("temperature", -460, "F", "C"),
            lambda: convert_unit("temperature", -0.01, "K", "C"),
            lambda: convert_unit("area", -10, "sq_ft", "cent"),
            lambda: calculate_bmi(0, 175),
            lambda: calculate_bmi(70, math.inf),
        ):
            with self.assertRaises(ValueError):
                bad_call()


if __name__ == "__main__":
    unittest.main()
