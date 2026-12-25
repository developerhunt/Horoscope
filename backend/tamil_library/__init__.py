"""Offline Thirukkural module (1,330 original Tamil verses, 133 chapters)."""

from .library import (
    get_daily_kural,
    get_meta,
    get_thirukkural_chapter,
    get_thirukkural_chapters,
    get_thirukkural_verse,
    load_thirukkural,
    normalize_tamil,
    search_library,
)

__all__ = [
    "get_daily_kural",
    "get_meta",
    "get_thirukkural_chapter",
    "get_thirukkural_chapters",
    "get_thirukkural_verse",
    "load_thirukkural",
    "normalize_tamil",
    "search_library",
]
