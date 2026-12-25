"""Pure-stdlib Python calculation engine for Tamil 'கருவிகள்' (Tools).

Zero external dependencies; mirrors src/tools/calculators.ts exactly with
explicit input validation and half-up decimal rounding.
No horoscope, Jathagam, or calendar modules are imported or modified.
"""

from __future__ import annotations

import calendar
import datetime as dt
import math
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any, Dict, List, Optional

GST_SOURCE_URL = "https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html"
DATE_DIFF_SOURCE_URL = "https://tc39.es/proposal-temporal/docs/plaindate.html"
NIST_UNITS_SOURCE_URL = "https://www.nist.gov/pml/us-surveyfoot/revised-unit-conversion-factors"
WHO_BMI_SOURCE_URL = (
    "https://www.who.int/europe/news-room/fact-sheets/item/nutrition---maintaining-a-healthy-lifestyle"
)

INR_DENOMINATIONS: tuple[int, ...] = (2000, 500, 200, 100, 50, 20, 10, 5, 2, 1)

# Exact NIST international foot = 0.3048 m
LENGTH_TO_METERS: Dict[str, float] = {
    "m": 1.0,
    "cm": 0.01,
    "mm": 0.001,
    "km": 1000.0,
    "in": 0.0254,
    "ft": 0.3048,
    "yd": 0.9144,
    "mile": 1609.344,
}

# Exact NIST / statutory land conversions
SQ_FT_TO_SQ_M = 0.3048 * 0.3048  # 0.09290304 exact
AREA_TO_SQ_M: Dict[str, float] = {
    "sq_m": 1.0,
    "sq_ft": SQ_FT_TO_SQ_M,
    "sq_yd": 0.9144 * 0.9144,       # 0.83612736 exact
    "cent": 435.6 * SQ_FT_TO_SQ_M,  # 1 cent = 435.6 sq ft exact
    "acre": 43560.0 * SQ_FT_TO_SQ_M,  # 1 acre = 100 cents exact
    "hectare": 10000.0,             # 1 ha = 10000 m² exact
    "are": 100.0,                   # 1 are = 100 m² exact
    "ground": 2400.0 * SQ_FT_TO_SQ_M,  # 1 TN ground = 2400 sq ft exact
}

COMPOUNDING_FREQUENCIES: Dict[str, int] = {
    "yearly": 1,
    "half_yearly": 2,
    "quarterly": 4,
    "monthly": 12,
    "daily": 365,
}


def round_half_up(value: float, decimals: int = 2) -> float:
    if not isinstance(value, (int, float)) or isinstance(value, bool) or not math.isfinite(value):
        raise ValueError("Finite number required.")
    q = Decimal(10) ** -decimals
    try:
        d = Decimal(str(value)).quantize(q, rounding=ROUND_HALF_UP)
    except InvalidOperation as exc:
        raise ValueError("Number out of supported decimal range.") from exc
    result = float(d)
    return 0.0 if result == 0.0 else result


def _require_finite(value: Any, name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a valid number.")
    f = float(value)
    if not math.isfinite(f):
        raise ValueError(f"{name} must be finite (not NaN or Infinity).")
    return f


def _require_positive(value: Any, name: str) -> float:
    f = _require_finite(value, name)
    if f <= 0:
        raise ValueError(f"{name} must be greater than 0.")
    return f


def _require_non_negative(value: Any, name: str) -> float:
    f = _require_finite(value, name)
    if f < 0:
        raise ValueError(f"{name} cannot be negative.")
    return f


def _require_pos_int(value: Any, name: str, max_value: Optional[int] = None) -> int:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be an integer.")
    if not math.isfinite(float(value)) or float(value) != int(value):
        raise ValueError(f"{name} must be a whole number.")
    iv = int(value)
    if iv <= 0:
        raise ValueError(f"{name} must be greater than 0.")
    if max_value is not None and iv > max_value:
        raise ValueError(f"{name} must be at most {max_value}.")
    return iv


# ---------------------------------------------------------------------------
# 1. EMI Reducing Balance + Amortization
# ---------------------------------------------------------------------------
def calculate_emi(principal: float, annual_rate_pct: float, tenure_months: int) -> Dict[str, Any]:
    p = _require_positive(principal, "principal")
    rate_pct = _require_non_negative(annual_rate_pct, "annualRatePct")
    if rate_pct > 200:
        raise ValueError("annualRatePct must be at most 200%.")
    n = _require_pos_int(tenure_months, "tenureMonths", max_value=1200)

    p_cents = int(round_half_up(p * 100.0, 0))
    if rate_pct == 0:
        base_emi_cents = p_cents // n
        emi_val = round_half_up(p / n, 2)
        schedule: List[Dict[str, Any]] = []
        balance_cents = p_cents
        total_paid_cents = 0
        for m in range(1, n + 1):
            is_last = m == n
            prin_cents = balance_cents if is_last else min(balance_cents, base_emi_cents)
            # Keep installments even until final paise adjustment
            inst_cents = prin_cents
            balance_cents -= prin_cents
            total_paid_cents += inst_cents
            schedule.append({
                "month": m,
                "emi": round_half_up(inst_cents / 100.0, 2),
                "principalPaid": round_half_up(prin_cents / 100.0, 2),
                "interestPaid": 0.0,
                "balance": round_half_up(balance_cents / 100.0, 2),
            })
        return {
            "principal": round_half_up(p_cents / 100.0, 2),
            "annualRatePct": round_half_up(rate_pct, 4),
            "tenureMonths": n,
            "monthlyEmi": emi_val,
            "totalInterest": 0.0,
            "totalPayment": round_half_up(total_paid_cents / 100.0, 2),
            "schedule": schedule,
        }

    r = rate_pct / 1200.0
    factor = (1.0 + r) ** n
    raw_emi = (p * r * factor) / (factor - 1.0)
    emi_cents = int(round_half_up(raw_emi * 100.0, 0))

    schedule = []
    balance_cents = p_cents
    total_interest_cents = 0
    total_paid_cents = 0
    for m in range(1, n + 1):
        interest_cents = int(round_half_up((balance_cents * r), 0))
        if m == n:
            prin_cents = balance_cents
            inst_cents = prin_cents + interest_cents
            balance_cents = 0
        else:
            prin_cents = emi_cents - interest_cents
            if prin_cents >= balance_cents:
                prin_cents = balance_cents
                inst_cents = prin_cents + interest_cents
                balance_cents = 0
            else:
                inst_cents = emi_cents
                balance_cents -= prin_cents
        total_interest_cents += interest_cents
        total_paid_cents += inst_cents
        schedule.append({
            "month": m,
            "emi": round_half_up(inst_cents / 100.0, 2),
            "principalPaid": round_half_up(prin_cents / 100.0, 2),
            "interestPaid": round_half_up(interest_cents / 100.0, 2),
            "balance": round_half_up(balance_cents / 100.0, 2),
        })

    return {
        "principal": round_half_up(p_cents / 100.0, 2),
        "annualRatePct": round_half_up(rate_pct, 4),
        "tenureMonths": n,
        "monthlyEmi": round_half_up(emi_cents / 100.0, 2),
        "totalInterest": round_half_up(total_interest_cents / 100.0, 2),
        "totalPayment": round_half_up(total_paid_cents / 100.0, 2),
        "schedule": schedule,
    }


# ---------------------------------------------------------------------------
# 2. Simple & Compound Interest
# ---------------------------------------------------------------------------
def calculate_simple_interest(principal: float, annual_rate_pct: float, years: float) -> Dict[str, Any]:
    p = _require_positive(principal, "principal")
    r = _require_non_negative(annual_rate_pct, "annualRatePct")
    t = _require_non_negative(years, "years")
    if r > 500 or t > 200:
        raise ValueError("Interest rate or duration exceeds supported range.")
    interest = (p * r * t) / 100.0
    total = p + interest
    return {
        "mode": "simple",
        "principal": round_half_up(p, 2),
        "annualRatePct": round_half_up(r, 4),
        "years": round_half_up(t, 4),
        "interest": round_half_up(interest, 2),
        "totalAmount": round_half_up(total, 2),
    }


def calculate_compound_interest(
    principal: float,
    annual_rate_pct: float,
    years: float,
    frequency: str = "yearly",
) -> Dict[str, Any]:
    p = _require_positive(principal, "principal")
    r = _require_non_negative(annual_rate_pct, "annualRatePct")
    t = _require_non_negative(years, "years")
    if r > 500 or t > 200:
        raise ValueError("Interest rate or duration exceeds supported range.")
    if frequency not in COMPOUNDING_FREQUENCIES:
        raise ValueError(f"Unsupported compounding frequency '{frequency}'.")
    k = COMPOUNDING_FREQUENCIES[frequency]
    total = p * ((1.0 + r / (100.0 * k)) ** (k * t))
    if not math.isfinite(total):
        raise ValueError("Computed compound amount overflowed.")
    interest = total - p
    eff_rate = ((1.0 + r / (100.0 * k)) ** k - 1.0) * 100.0
    return {
        "mode": "compound",
        "principal": round_half_up(p, 2),
        "annualRatePct": round_half_up(r, 4),
        "years": round_half_up(t, 4),
        "frequency": frequency,
        "periodsPerYear": k,
        "effectiveAnnualRatePct": round_half_up(eff_rate, 4),
        "interest": round_half_up(interest, 2),
        "totalAmount": round_half_up(total, 2),
    }


# ---------------------------------------------------------------------------
# 3. GST Calculator (User-entered tax rate only — no default legal rate)
# ---------------------------------------------------------------------------
def calculate_gst(
    amount: float,
    rate_pct: float,
    mode: str = "exclusive",
    supply_type: str = "intra_state",
) -> Dict[str, Any]:
    amt = _require_non_negative(amount, "amount")
    rate = _require_non_negative(rate_pct, "ratePct")
    if rate > 100:
        raise ValueError("GST rate must be between 0% and 100%.")
    if mode not in ("exclusive", "inclusive"):
        raise ValueError("GST mode must be 'exclusive' or 'inclusive'.")
    if supply_type not in ("intra_state", "inter_state"):
        raise ValueError("supplyType must be 'intra_state' or 'inter_state'.")

    if mode == "exclusive":
        base_cents = int(round_half_up(amt * 100.0, 0))
        gst_cents = int(round_half_up((amt * rate / 100.0) * 100.0, 0))
        total_cents = base_cents + gst_cents
    else:
        total_cents = int(round_half_up(amt * 100.0, 0))
        raw_base = amt / (1.0 + rate / 100.0)
        base_cents = int(round_half_up(raw_base * 100.0, 0))
        gst_cents = total_cents - base_cents

    if supply_type == "intra_state":
        # Exact split so cgst + sgst == gstAmount even on odd paise
        cgst_cents = (gst_cents + 1) // 2
        sgst_cents = gst_cents - cgst_cents
        igst_cents = 0
    else:
        cgst_cents = 0
        sgst_cents = 0
        igst_cents = gst_cents

    return {
        "mode": mode,
        "supplyType": supply_type,
        "ratePct": round_half_up(rate, 4),
        "baseAmount": round_half_up(base_cents / 100.0, 2),
        "gstAmount": round_half_up(gst_cents / 100.0, 2),
        "cgst": round_half_up(cgst_cents / 100.0, 2),
        "sgst": round_half_up(sgst_cents / 100.0, 2),
        "igst": round_half_up(igst_cents / 100.0, 2),
        "totalAmount": round_half_up(total_cents / 100.0, 2),
        "sourceUrl": GST_SOURCE_URL,
    }


# ---------------------------------------------------------------------------
# 4. Discount Calculator
# ---------------------------------------------------------------------------
def calculate_discount(
    original_price: float,
    discount_pct: float,
    extra_discount_pct: float = 0.0,
) -> Dict[str, Any]:
    price = _require_non_negative(original_price, "originalPrice")
    d1 = _require_non_negative(discount_pct, "discountPct")
    d2 = _require_non_negative(extra_discount_pct, "extraDiscountPct")
    if d1 > 100 or d2 > 100:
        raise ValueError("Discount percentage must be between 0% and 100%.")
    after_first = price * (1.0 - d1 / 100.0)
    final_price = after_first * (1.0 - d2 / 100.0)
    savings = price - final_price
    eff_pct = (savings / price * 100.0) if price > 0 else 0.0
    return {
        "originalPrice": round_half_up(price, 2),
        "discountPct": round_half_up(d1, 2),
        "extraDiscountPct": round_half_up(d2, 2),
        "savings": round_half_up(savings, 2),
        "finalPrice": round_half_up(final_price, 2),
        "effectiveDiscountPct": round_half_up(eff_pct, 2),
    }


# ---------------------------------------------------------------------------
# 5. Percentage Calculator
# ---------------------------------------------------------------------------
def calculate_percentage(mode: str, a: float, b: float) -> Dict[str, Any]:
    va = _require_finite(a, "a")
    vb = _require_finite(b, "b")
    if mode == "percent_of":
        return {"mode": mode, "a": va, "b": vb, "result": round_half_up((va / 100.0) * vb, 4)}
    if mode == "what_percent":
        if vb == 0:
            raise ValueError("Divide by zero: denominator (b) cannot be 0.")
        return {"mode": mode, "a": va, "b": vb, "result": round_half_up((va / vb) * 100.0, 4)}
    if mode == "percent_change":
        if va == 0:
            raise ValueError("Divide by zero: initial value (a) cannot be 0.")
        return {"mode": mode, "a": va, "b": vb, "result": round_half_up(((vb - va) / va) * 100.0, 4)}
    raise ValueError(f"Unsupported percentage mode '{mode}'.")


# ---------------------------------------------------------------------------
# 6. Cash Denomination Counter (INR)
# ---------------------------------------------------------------------------
def calculate_cash_denominations(counts: Dict[str, int]) -> Dict[str, Any]:
    rows: List[Dict[str, Any]] = []
    total_notes = 0
    total_amount = 0
    allowed = {str(d) for d in INR_DENOMINATIONS}
    for k in counts:
        if str(k) not in allowed:
            raise ValueError(f"Unsupported denomination: {k}")
    for denom in INR_DENOMINATIONS:
        raw_cnt = counts.get(str(denom), 0)
        if isinstance(raw_cnt, bool) or not isinstance(raw_cnt, (int, float)):
            raise ValueError(f"Count for {denom} must be a non-negative integer.")
        if not math.isfinite(float(raw_cnt)) or float(raw_cnt) != int(raw_cnt) or int(raw_cnt) < 0:
            raise ValueError(f"Count for {denom} must be a non-negative integer.")
        cnt = int(raw_cnt)
        if cnt > 1_000_000:
            raise ValueError(f"Count for {denom} exceeds limit.")
        sub = denom * cnt
        total_notes += cnt
        total_amount += sub
        rows.append({"denomination": denom, "count": cnt, "subtotal": sub})
    return {
        "rows": rows,
        "totalNotes": total_notes,
        "totalAmount": total_amount,
    }


# ---------------------------------------------------------------------------
# 7. Age / Date Difference (True Gregorian Calendar Arithmetic)
# ---------------------------------------------------------------------------
def _add_months_clamped(d: dt.date, months: int) -> dt.date:
    total = (d.year * 12 + (d.month - 1)) + months
    year, month0 = divmod(total, 12)
    month = month0 + 1
    last_day = calendar.monthrange(year, month)[1]
    return dt.date(year, month, min(d.day, last_day))


def calculate_date_diff(start_iso: str, end_iso: str) -> Dict[str, Any]:
    try:
        start = dt.date.fromisoformat(start_iso)
    except ValueError as exc:
        raise ValueError(f"Invalid start date '{start_iso}'.") from exc
    try:
        end = dt.date.fromisoformat(end_iso)
    except ValueError as exc:
        raise ValueError(f"Invalid end date '{end_iso}'.") from exc
    if end < start:
        raise ValueError("End date must be on or after start date.")

    # Calendar years & months (clamped end-of-month, matching Temporal PlainDate logic)
    total_months = (end.year - start.year) * 12 + (end.month - start.month)
    anchor = _add_months_clamped(start, total_months)
    if anchor > end:
        total_months -= 1
        anchor = _add_months_clamped(start, total_months)
    years, months = divmod(total_months, 12)
    days = (end - anchor).days
    total_days = (end - start).days
    weeks, rem_days = divmod(total_days, 7)

    # Next birthday anniversary after end date (Feb 29 -> Feb 28 in non-leap years)
    try:
        next_bday = dt.date(end.year, start.month, start.day)
    except ValueError:
        next_bday = dt.date(end.year, 2, 28)
    if next_bday <= end:
        try:
            next_bday = dt.date(end.year + 1, start.month, start.day)
        except ValueError:
            next_bday = dt.date(end.year + 1, 2, 28)
    days_to_next_bday = (next_bday - end).days

    return {
        "startDate": start.isoformat(),
        "endDate": end.isoformat(),
        "years": years,
        "months": months,
        "days": days,
        "totalMonths": total_months,
        "totalWeeks": weeks,
        "remainingDaysAfterWeeks": rem_days,
        "totalDays": total_days,
        "nextBirthdayDate": next_bday.isoformat(),
        "daysToNextBirthday": days_to_next_bday,
        "sourceUrl": DATE_DIFF_SOURCE_URL,
    }


# ---------------------------------------------------------------------------
# 8. Unit / Land / Temperature Converter (NIST Revised Factors)
# ---------------------------------------------------------------------------
def convert_unit(category: str, value: float, from_unit: str, to_unit: str) -> Dict[str, Any]:
    val = _require_finite(value, "value")
    if category == "area":
        if from_unit not in AREA_TO_SQ_M or to_unit not in AREA_TO_SQ_M:
            raise ValueError(f"Unsupported area unit conversion: {from_unit} -> {to_unit}")
        if val < 0:
            raise ValueError("Area value cannot be negative.")
        result = val * AREA_TO_SQ_M[from_unit] / AREA_TO_SQ_M[to_unit]
        return {
            "category": category,
            "value": val,
            "fromUnit": from_unit,
            "toUnit": to_unit,
            "result": round_half_up(result, 5),
            "sourceUrl": NIST_UNITS_SOURCE_URL,
        }
    if category == "length":
        if from_unit not in LENGTH_TO_METERS or to_unit not in LENGTH_TO_METERS:
            raise ValueError(f"Unsupported length unit conversion: {from_unit} -> {to_unit}")
        if val < 0:
            raise ValueError("Length value cannot be negative.")
        result = val * LENGTH_TO_METERS[from_unit] / LENGTH_TO_METERS[to_unit]
        return {
            "category": category,
            "value": val,
            "fromUnit": from_unit,
            "toUnit": to_unit,
            "result": round_half_up(result, 5),
            "sourceUrl": NIST_UNITS_SOURCE_URL,
        }
    if category == "temperature":
        if from_unit not in ("C", "F", "K") or to_unit not in ("C", "F", "K"):
            raise ValueError(f"Unsupported temperature unit conversion: {from_unit} -> {to_unit}")
        if from_unit == "C":
            kelvin = val + 273.15
        elif from_unit == "F":
            kelvin = (val + 459.67) * (5.0 / 9.0)
        else:
            kelvin = val
        # Absolute zero guard with tiny floating tolerance
        if kelvin < -1e-9:
            raise ValueError("Temperature cannot be below absolute zero (0 K / -273.15 °C / -459.67 °F).")
        if kelvin < 0:
            kelvin = 0.0
        if to_unit == "C":
            result = kelvin - 273.15
        elif to_unit == "F":
            result = kelvin * (9.0 / 5.0) - 459.67
        else:
            result = kelvin
        return {
            "category": category,
            "value": val,
            "fromUnit": from_unit,
            "toUnit": to_unit,
            "result": round_half_up(result, 2),
            "sourceUrl": NIST_UNITS_SOURCE_URL,
        }
    raise ValueError(f"Unsupported unit category '{category}'.")


# ---------------------------------------------------------------------------
# 9. Adult BMI Calculator (Informational Only — No Diagnosis)
# ---------------------------------------------------------------------------
def calculate_bmi(
    weight_kg: float,
    height_cm: float,
    age_years: Optional[float] = None,
    pregnant: bool = False,
) -> Dict[str, Any]:
    w = _require_positive(weight_kg, "weightKg")
    h_cm = _require_positive(height_cm, "heightCm")
    if w > 500:
        raise ValueError("weightKg must be at most 500 kg.")
    if h_cm < 50 or h_cm > 280:
        raise ValueError("heightCm must be between 50 cm and 280 cm.")
    if age_years is not None:
        a = _require_non_negative(age_years, "ageYears")
        if a > 130:
            raise ValueError("ageYears must be at most 130.")
    else:
        a = None

    h_m = h_cm / 100.0
    bmi = round_half_up(w / (h_m * h_m), 2)

    is_minor = a is not None and a < 18
    category_suppressed = is_minor or bool(pregnant)

    if category_suppressed:
        category = None
        label_ta = None
        note_ta = (
            "18 வயதுக்குட்பட்டவர்களுக்கும் கர்ப்ப காலத்திலும் பெரியவர்களுக்கான BMI வகைப்பாடு "
            "பொருந்தாது. மருத்துவ வழிகாட்டுதலுக்கு மருத்துவரை அணுகவும்."
        )
    else:
        if bmi < 18.5:
            category = "underweight"
            label_ta = "குறைந்த எடை (தகவல் குறிப்பு)"
        elif bmi < 25.0:
            category = "normal"
            label_ta = "சாதாரண வரம்பு (தகவல் குறிப்பு)"
        elif bmi < 30.0:
            category = "overweight"
            label_ta = "அதிக எடை (தகவல் குறிப்பு)"
        else:
            category = "obesity"
            label_ta = "உடல் பருமன் வரம்பு (தகவல் குறிப்பு)"
        note_ta = (
            "இது பெரியவர்களுக்கான பொதுத் தகவல் மட்டுமே; மருத்துவ நோய் கண்டறிதல் அல்ல. "
            "தசை நிறை, வயது மற்றும் உடல் அமைப்பு ஆகியவற்றை BMI தனியே கணக்கிடாது."
        )

    return {
        "weightKg": round_half_up(w, 2),
        "heightCm": round_half_up(h_cm, 2),
        "bmi": bmi,
        "categorySuppressed": category_suppressed,
        "category": category,
        "categoryLabelTa": label_ta,
        "noteTa": note_ta,
        "sourceUrl": WHO_BMI_SOURCE_URL,
    }
