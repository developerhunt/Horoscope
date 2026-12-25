"""Additive FastAPI router exposing /api/panchapakshi/* endpoints."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from .engine import get_meta, get_schedule


def build_panchapakshi_router() -> APIRouter:
    router = APIRouter(prefix="/api/panchapakshi", tags=["Panchapakshi"])

    @router.get("/meta")
    def panchapakshi_meta():
        return get_meta()

    @router.get("/schedule")
    def panchapakshi_schedule(
        phase: str = Query(..., pattern=r"^(waxing|waning)$"),
        weekday: int = Query(..., ge=0, le=6),
        riseMs: int = Query(...),
        setMs: int = Query(...),
        nextRiseMs: int = Query(...),
        bird: Optional[str] = Query(default=None),
        starIndex1: Optional[int] = Query(default=None, ge=1, le=27),
    ):
        try:
            return get_schedule(
                phase=phase,
                weekday=weekday,
                rise_ms=riseMs,
                set_ms=setMs,
                next_rise_ms=nextRiseMs,
                bird=bird,
                star_index1=starIndex1,
            )
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    return router
