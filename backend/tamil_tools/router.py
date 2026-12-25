"""Additive FastAPI router exposing /api/tools/* endpoints.

Stateless pure calculations only — never stores or logs user inputs.
"""

from __future__ import annotations

from typing import Dict, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .calculators import (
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


class EmiRequest(BaseModel):
    principal: float
    annualRatePct: float
    tenureMonths: int


class InterestRequest(BaseModel):
    mode: str = Field(pattern=r"^(simple|compound)$")
    principal: float
    annualRatePct: float
    years: float
    frequency: str = "yearly"


class GstRequest(BaseModel):
    amount: float
    ratePct: float
    mode: str = Field(default="exclusive", pattern=r"^(exclusive|inclusive)$")
    supplyType: str = Field(default="intra_state", pattern=r"^(intra_state|inter_state)$")


class DiscountRequest(BaseModel):
    originalPrice: float
    discountPct: float
    extraDiscountPct: float = 0.0


class PercentageRequest(BaseModel):
    mode: str = Field(pattern=r"^(percent_of|what_percent|percent_change)$")
    a: float
    b: float


class CashRequest(BaseModel):
    counts: Dict[str, int]


class DateDiffRequest(BaseModel):
    startDate: str
    endDate: str


class UnitConvertRequest(BaseModel):
    category: str = Field(pattern=r"^(area|length|temperature)$")
    value: float
    fromUnit: str
    toUnit: str


class BmiRequest(BaseModel):
    weightKg: float
    heightCm: float
    ageYears: Optional[float] = None
    pregnant: bool = False


def build_tools_router() -> APIRouter:
    router = APIRouter(prefix="/api/tools", tags=["Tamil Tools"])

    def _run(fn, *args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    @router.get("/meta")
    def tools_meta():
        return {
            "ready": True,
            "storesPersonalData": False,
            "endpoints": [
                "/api/tools/emi",
                "/api/tools/interest",
                "/api/tools/gst",
                "/api/tools/discount",
                "/api/tools/percentage",
                "/api/tools/cash",
                "/api/tools/date-diff",
                "/api/tools/unit-convert",
                "/api/tools/bmi",
            ],
        }

    @router.post("/emi")
    def emi_endpoint(payload: EmiRequest):
        return _run(calculate_emi, payload.principal, payload.annualRatePct, payload.tenureMonths)

    @router.post("/interest")
    def interest_endpoint(payload: InterestRequest):
        if payload.mode == "simple":
            return _run(calculate_simple_interest, payload.principal, payload.annualRatePct, payload.years)
        return _run(
            calculate_compound_interest,
            payload.principal,
            payload.annualRatePct,
            payload.years,
            payload.frequency,
        )

    @router.post("/gst")
    def gst_endpoint(payload: GstRequest):
        return _run(calculate_gst, payload.amount, payload.ratePct, payload.mode, payload.supplyType)

    @router.post("/discount")
    def discount_endpoint(payload: DiscountRequest):
        return _run(calculate_discount, payload.originalPrice, payload.discountPct, payload.extraDiscountPct)

    @router.post("/percentage")
    def percentage_endpoint(payload: PercentageRequest):
        return _run(calculate_percentage, payload.mode, payload.a, payload.b)

    @router.post("/cash")
    def cash_endpoint(payload: CashRequest):
        return _run(calculate_cash_denominations, payload.counts)

    @router.post("/date-diff")
    def date_diff_endpoint(payload: DateDiffRequest):
        return _run(calculate_date_diff, payload.startDate, payload.endDate)

    @router.post("/unit-convert")
    def unit_convert_endpoint(payload: UnitConvertRequest):
        return _run(convert_unit, payload.category, payload.value, payload.fromUnit, payload.toUnit)

    @router.post("/bmi")
    def bmi_endpoint(payload: BmiRequest):
        return _run(calculate_bmi, payload.weightKg, payload.heightCm, payload.ageYears, payload.pregnant)

    return router
