"""Additive FastAPI router exposing /api/library/* endpoints (Thirukkural only)."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from .library import (
    get_daily_kural,
    get_meta,
    get_thirukkural_chapter,
    get_thirukkural_chapters,
    get_thirukkural_verse,
    search_library,
)


def build_library_router() -> APIRouter:
    router = APIRouter(prefix="/api/library", tags=["Thirukkural"])

    @router.get("/meta")
    def library_meta():
        return get_meta()

    @router.get("/daily-kural")
    def daily_kural(date: str = Query(..., description="Local ISO date YYYY-MM-DD")):
        try:
            return get_daily_kural(date)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    @router.get("/thirukkural")
    def thirukkural(
        chapter: Optional[int] = Query(default=None, ge=1, le=133),
        number: Optional[int] = Query(default=None, ge=1, le=1330),
    ):
        try:
            if number is not None:
                return get_thirukkural_verse(number)
            if chapter is not None:
                return get_thirukkural_chapter(chapter)
            return {"chapters": get_thirukkural_chapters()}
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    @router.get("/search")
    def search(
        q: str = Query(..., min_length=1),
        limit: int = Query(default=50, ge=1, le=200),
    ):
        try:
            return search_library(q, limit=limit)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    return router
