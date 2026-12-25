"""Offline Tamil Library module (Thirukkural & Aathichudi original texts only)."""

from .library import (
    get_aathichudi,
    get_aathichudi_verse,
    get_daily_kural,
    get_meta,
    get_thirukkural_chapter,
    get_thirukkural_chapters,
    get_thirukkural_verse,
    load_aathichudi,
    load_thirukkural,
    normalize_tamil,
    search_library,
)

__all__ = [
    "get_aathichudi",
    "get_aathichudi_verse",
    "get_daily_kural",
    "get_meta",
    "get_thirukkural_chapter",
    "get_thirukkural_chapters",
    "get_thirukkural_verse",
    "load_aathichudi",
    "load_thirukkural",
    "normalize_tamil",
    "search_library",
]
