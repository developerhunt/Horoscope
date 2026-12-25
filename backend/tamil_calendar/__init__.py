"""Independent Tamil Calendar & Panchangam backend module (Drik DE421 + Vakya).

Named ``tamil_calendar`` (rather than ``calendar``) to avoid shadowing
Python's standard-library ``calendar`` module when uvicorn runs from ``backend/``.
"""

from .constants import (
    MAX_ISO,
    MIN_ISO,
    PLACES,
    VAKYA_METHOD_INFO,
    VAKYA_PAMBU_SOURCE_URL,
    DRIK_METHOD_INFO,
    resolve_place,
)

__all__ = [
    "DRIK_METHOD_INFO",
    "MAX_ISO",
    "MIN_ISO",
    "PLACES",
    "VAKYA_METHOD_INFO",
    "VAKYA_PAMBU_SOURCE_URL",
    "resolve_place",
]
