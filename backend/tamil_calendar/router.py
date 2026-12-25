"""FastAPI router for /api/calendar/... with strict validation and safe bounds."""

from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Any, Callable, Dict, Literal, Tuple

from fastapi import APIRouter, HTTPException, Query

from .constants import (
    DRIK_METHOD_INFO,
    MAX_ISO,
    MAX_YEAR,
    MIN_ISO,
    MIN_YEAR,
    OBSERVANCE_LEGEND,
    PLACES,
    VAKYA_METHOD_INFO,
    resolve_place,
)
from .drik_engine import CalendarService, EphemerisUnavailableError

ISO_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MAX_MONTH_SPAN_DAYS = 45


def _validate_iso(value: str, label: str = "date") -> str:
    if not ISO_RE.match(value):
        raise HTTPException(status_code=400, detail=f"Invalid {label} format; expected YYYY-MM-DD")
    try:
        date.fromisoformat(value)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid calendar {label}: {value}") from exc
    if value < MIN_ISO or value > MAX_ISO:
        raise HTTPException(
            status_code=400,
            detail=f"{label} out of supported range {MIN_ISO}..{MAX_ISO}",
        )
    return value


def _validate_place(location: str) -> Dict[str, Any]:
    place = resolve_place(location)
    if place is None:
        raise HTTPException(
            status_code=400,
            detail="Unsupported location; must be one of the 6 allowlisted places (index 0..5 or exact name)",
        )
    return place


def build_calendar_router(skyfield_provider: Callable[[], Tuple[Any, Any]]) -> APIRouter:
    """Create the additive /api/calendar router bound to the host app's lazy DE421 provider."""
    service = CalendarService(skyfield_provider)
    router = APIRouter(prefix="/api/calendar", tags=["calendar"])

    @router.get("/meta")
    def calendar_meta() -> Dict[str, Any]:
        kernel, ts = skyfield_provider()
        ephemeris_ready = kernel is not None and ts is not None
        return {
            "supportedRange": {"min": MIN_ISO, "max": MAX_ISO},
            "yearJumpRange": {"min": MIN_YEAR, "max": MAX_YEAR},
            "methods": {
                "drik": DRIK_METHOD_INFO,
                "vakya": VAKYA_METHOD_INFO,
            },
            "locations": list(PLACES),
            "observanceLegend": OBSERVANCE_LEGEND,
            "ephemerisReady": ephemeris_ready,
            "acceptsBirthData": False,
        }

    @router.get("/day")
    def calendar_day(
        date_str: str = Query(..., alias="date", description="ISO date YYYY-MM-DD (2000-01-01..2049-12-31)"),
        location: str = Query("0", description="Location index 0..5 or exact Tamil/English name"),
        method: Literal["drik", "vakya"] = Query("drik"),
        horizon: Literal["apparent", "center"] = Query("apparent"),
    ) -> Dict[str, Any]:
        iso = _validate_iso(date_str)
        place = _validate_place(location)
        try:
            return service.get_day(iso, place, method=method, horizon=horizon)
        except EphemerisUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/month")
    def calendar_month(
        start: str = Query(..., description="Inclusive start ISO date YYYY-MM-DD"),
        end: str = Query(..., description="Exclusive end ISO date YYYY-MM-DD"),
        location: str = Query("0", description="Location index 0..5 or exact Tamil/English name"),
        method: Literal["drik", "vakya"] = Query("drik"),
    ) -> Dict[str, Any]:
        start_iso = _validate_iso(start, "start")
        # Allow exclusive end up to MAX_ISO + 1 day (e.g., 2050-01-01 for Dec 2049)
        if not ISO_RE.match(end):
            raise HTTPException(status_code=400, detail="Invalid end format; expected YYYY-MM-DD")
        try:
            d_start = date.fromisoformat(start_iso)
            d_end = date.fromisoformat(end)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid end date") from exc
        max_end = date.fromisoformat(MAX_ISO) + timedelta(days=1)
        if d_end > max_end or d_end <= d_start:
            raise HTTPException(status_code=400, detail="Invalid month span")
        if (d_end - d_start).days > MAX_MONTH_SPAN_DAYS:
            raise HTTPException(
                status_code=400,
                detail=f"Month span exceeds limit of {MAX_MONTH_SPAN_DAYS} days",
            )
        place = _validate_place(location)
        try:
            return service.get_month(start_iso, end, place, method=method)
        except EphemerisUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/year-jump")
    def calendar_year_jump(
        date_str: str = Query(..., alias="date", description="Current ISO date YYYY-MM-DD"),
        target_year: int = Query(..., alias="year", ge=MIN_YEAR, le=MAX_YEAR),
        location: str = Query("0", description="Location index 0..5 or exact Tamil/English name"),
        method: Literal["drik", "vakya"] = Query("drik"),
    ) -> Dict[str, Any]:
        iso = _validate_iso(date_str)
        place = _validate_place(location)
        try:
            return service.year_jump(iso, place, target_year=target_year, method=method)
        except EphemerisUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/reference")
    def calendar_reference(
        year: int = Query(..., ge=MIN_YEAR, le=MAX_YEAR, description="Civil year YYYY (coverage explicitly reported)"),
    ) -> Dict[str, Any]:
        return service.get_reference(year)

    return router
