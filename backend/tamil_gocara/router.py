"""Additive FastAPI router exposing /api/gocara/* endpoints."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Callable, Optional, Tuple

from fastapi import APIRouter, HTTPException, Query

from .engine import (
    ALL_PLANETS,
    classify_transit,
    compute_daily_gocara,
    find_sign_ingresses,
    get_meta,
)


def _unavailable_skyfield() -> Tuple[Any, Any]:
    return None, None


def build_gocara_router(
    get_skyfield_data: Optional[Callable[[], Tuple[Any, Any]]] = None,
) -> APIRouter:
    router = APIRouter(prefix="/api/gocara", tags=["Gocara"])
    getter = get_skyfield_data or _unavailable_skyfield

    @router.get("/meta")
    def gocara_meta():
        return get_meta()

    @router.get("/classify")
    def gocara_classify(
        planet: str = Query(...),
        transitSign0: int = Query(..., ge=0, le=11),
        natalMoonSign0: int = Query(..., ge=0, le=11),
    ):
        try:
            return classify_transit(planet, transitSign0, natalMoonSign0)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    @router.get("/daily")
    def gocara_daily(
        epochMs: Optional[float] = Query(default=None),
        dateTimeUtc: Optional[str] = Query(default=None),
        natalMoonSign0: int = Query(..., ge=0, le=11),
        nodeMode: str = Query(default="mean", pattern=r"^(mean|true)$"),
    ):
        try:
            if epochMs is not None:
                ms = float(epochMs)
            elif dateTimeUtc:
                parsed = datetime.fromisoformat(dateTimeUtc.replace("Z", "+00:00"))
                if parsed.tzinfo is None:
                    parsed = parsed.replace(tzinfo=timezone.utc)
                ms = parsed.timestamp() * 1000.0
            else:
                raise ValueError("Provide epochMs or dateTimeUtc.")
            return compute_daily_gocara(ms, natalMoonSign0, getter, node_mode=nodeMode)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    @router.get("/ingresses")
    def gocara_ingresses(
        startMs: float = Query(...),
        endMs: float = Query(...),
        natalMoonSign0: int = Query(..., ge=0, le=11),
        planets: Optional[str] = Query(default=None, description="Comma-separated planet keys"),
        nodeMode: str = Query(default="mean", pattern=r"^(mean|true)$"),
    ):
        try:
            selected = (
                [p.strip() for p in planets.split(",") if p.strip()]
                if planets
                else list(ALL_PLANETS)
            )
            events = find_sign_ingresses(
                start_ms=startMs,
                end_ms=endMs,
                natal_moon_sign0=natalMoonSign0,
                get_skyfield_data=getter,
                planets=selected,
                node_mode=nodeMode,
            )
            return {"startMs": startMs, "endMs": endMs, "nodeMode": nodeMode, "events": events}
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    return router
