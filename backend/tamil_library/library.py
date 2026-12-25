"""Pure-stdlib offline Tamil Library engine (Thirukkural 1330 + Aathichudi 109).

Serves only the bundled public-domain original Tamil texts with source credits
and variant-check metadata. No modern commentaries, translations, or audio.
"""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

DATA_DIR = Path(__file__).resolve().parent / "data"
THIRUKKURAL_PATH = DATA_DIR / "thirukkural.json"
AATHICHUDI_PATH = DATA_DIR / "aathichudi.json"

_ZERO_WIDTH_RE = re.compile(r"[\u200b\u200c\u200d\ufeff]")
_PUNCT_RE = re.compile(r"[.,;:!?'\"“”‘’()\[\]{}\-–—/\\|]+")
_SPACE_RE = re.compile(r"\s+")
_ISO_DATE_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")
_EPOCH = date(1970, 1, 1)


@lru_cache(maxsize=1)
def load_thirukkural() -> Dict[str, Any]:
    with THIRUKKURAL_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


@lru_cache(maxsize=1)
def load_aathichudi() -> Dict[str, Any]:
    with AATHICHUDI_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


@lru_cache(maxsize=1)
def _chapter_map() -> Dict[int, Dict[str, Any]]:
    return {int(c["number"]): c for c in load_thirukkural()["chapters"]}


@lru_cache(maxsize=1)
def _kural_map() -> Dict[int, Dict[str, Any]]:
    return {int(v["number"]): v for v in load_thirukkural()["verses"]}


@lru_cache(maxsize=1)
def _aathichudi_map() -> Dict[int, Dict[str, Any]]:
    return {int(v["number"]): v for v in load_aathichudi()["verses"]}


def normalize_tamil(text: str) -> str:
    """Normalize Tamil/ASCII text for punctuation- and zero-width-insensitive search."""
    s = unicodedata.normalize("NFC", text or "")
    s = _ZERO_WIDTH_RE.sub("", s)
    s = _PUNCT_RE.sub(" ", s)
    s = _SPACE_RE.sub(" ", s).strip().lower()
    return s


def get_meta() -> Dict[str, Any]:
    tk = load_thirukkural()
    ac = load_aathichudi()
    return {
        "thirukkural": {
            "schemaVersion": tk["schemaVersion"],
            "work": tk["work"],
            "sources": tk["sources"],
            "validation": tk["validation"],
        },
        "aathichudi": {
            "schemaVersion": ac["schemaVersion"],
            "work": ac["work"],
            "sources": ac["sources"],
            "validation": ac["validation"],
        },
    }


def get_thirukkural_chapters() -> List[Dict[str, Any]]:
    return list(load_thirukkural()["chapters"])


def get_thirukkural_chapter(chapter_number: int) -> Dict[str, Any]:
    tk = load_thirukkural()
    cmap = _chapter_map()
    if chapter_number not in cmap:
        raise ValueError("Chapter number must be between 1 and 133.")
    chapter = cmap[chapter_number]
    variants = set(tk["validation"].get("variantsCheckedAgainstCC0Edition", []))
    verses = [
        {**v, "hasVariantNote": int(v["number"]) in variants}
        for v in tk["verses"]
        if int(v["chapterNumber"]) == chapter_number
    ]
    return {"chapter": chapter, "verses": verses}


def get_thirukkural_verse(number: int) -> Dict[str, Any]:
    tk = load_thirukkural()
    vmap = _kural_map()
    if number not in vmap:
        raise ValueError("Kural number must be between 1 and 1330.")
    verse = vmap[number]
    chapter = _chapter_map()[int(verse["chapterNumber"])]
    variants = set(tk["validation"].get("variantsCheckedAgainstCC0Edition", []))
    return {
        "verse": {**verse, "hasVariantNote": number in variants},
        "chapter": chapter,
    }


def get_aathichudi() -> Dict[str, Any]:
    ac = load_aathichudi()
    variants = set(ac["validation"].get("variantNumbers", []))
    return {
        "schemaVersion": ac["schemaVersion"],
        "work": ac["work"],
        "sources": ac["sources"],
        "validation": ac["validation"],
        "invocation": list(ac["invocation"]),
        "verses": [{**v, "hasVariantNote": int(v["number"]) in variants} for v in ac["verses"]],
    }


def get_aathichudi_verse(number: int) -> Dict[str, Any]:
    ac = load_aathichudi()
    amap = _aathichudi_map()
    if number not in amap:
        raise ValueError("Aathichudi verse number must be between 1 and 109.")
    variants = set(ac["validation"].get("variantNumbers", []))
    return {
        "verse": {**amap[number], "hasVariantNote": number in variants},
    }


def get_daily_kural(iso_date: str) -> Dict[str, Any]:
    """Deterministically pick one Kural per local ISO calendar date (1970-01-01 epoch mod 1330)."""
    m = _ISO_DATE_RE.match((iso_date or "").strip())
    if not m:
        raise ValueError("date must be formatted as YYYY-MM-DD.")
    year, month, day = int(m.group(1)), int(m.group(2)), int(m.group(3))
    try:
        target = date(year, month, day)
    except ValueError as exc:
        raise ValueError("Invalid calendar date.") from exc
    tk = load_thirukkural()
    total = len(tk["verses"])
    days_since_epoch = (target - _EPOCH).days
    index = ((days_since_epoch % total) + total) % total
    verse = tk["verses"][index]
    chapter = _chapter_map()[int(verse["chapterNumber"])]
    variants = set(tk["validation"].get("variantsCheckedAgainstCC0Edition", []))
    return {
        "isoDate": target.isoformat(),
        "verse": {**verse, "hasVariantNote": int(verse["number"]) in variants},
        "chapter": chapter,
    }


def search_library(
    query: str,
    work: str = "all",
    limit: int = 50,
) -> Dict[str, Any]:
    if work not in ("all", "thirukkural", "aathichudi"):
        raise ValueError("work must be 'all', 'thirukkural', or 'aathichudi'.")
    capped = max(1, min(int(limit), 200))
    nq = normalize_tamil(query)
    if not nq:
        return {
            "query": query,
            "normalizedQuery": "",
            "totalMatches": 0,
            "thirukkural": [],
            "aathichudi": [],
        }

    is_num = nq.isdigit()
    num_val = int(nq) if is_num else None

    tk_hits: List[Dict[str, Any]] = []
    ac_hits: List[Dict[str, Any]] = []

    if work in ("all", "thirukkural"):
        tk = load_thirukkural()
        cmap = _chapter_map()
        variants = set(tk["validation"].get("variantsCheckedAgainstCC0Edition", []))

        if is_num and num_val is not None:
            v = _kural_map().get(num_val)
            if v is not None:
                ch = cmap[int(v["chapterNumber"])]
                tk_hits.append(
                    {
                        "matchType": "number",
                        "verse": {**v, "hasVariantNote": num_val in variants},
                        "chapter": ch,
                    }
                )
            ch_match = cmap.get(num_val)
            if ch_match is not None and len(tk_hits) < capped:
                for verse in tk["verses"]:
                    if int(verse["chapterNumber"]) == num_val and int(verse["number"]) != num_val:
                        tk_hits.append(
                            {
                                "matchType": "chapter",
                                "verse": {**verse, "hasVariantNote": int(verse["number"]) in variants},
                                "chapter": ch_match,
                            }
                        )
                        if len(tk_hits) >= capped:
                            break
        else:
            for verse in tk["verses"]:
                ch = cmap[int(verse["chapterNumber"])]
                text_norm = normalize_tamil(f"{verse['line1']} {verse['line2']}")
                ch_norm = normalize_tamil(f"{ch['title']} {ch['paal']} {ch['iyal']}")
                if nq in text_norm:
                    tk_hits.append(
                        {
                            "matchType": "text",
                            "verse": {**verse, "hasVariantNote": int(verse["number"]) in variants},
                            "chapter": ch,
                        }
                    )
                elif nq in ch_norm:
                    tk_hits.append(
                        {
                            "matchType": "chapter",
                            "verse": {**verse, "hasVariantNote": int(verse["number"]) in variants},
                            "chapter": ch,
                        }
                    )
                if len(tk_hits) >= capped:
                    break

    if work in ("all", "aathichudi"):
        ac = load_aathichudi()
        variants = set(ac["validation"].get("variantNumbers", []))
        if is_num and num_val is not None:
            v = _aathichudi_map().get(num_val)
            if v is not None:
                ac_hits.append(
                    {
                        "matchType": "number",
                        "verse": {**v, "hasVariantNote": num_val in variants},
                    }
                )
        else:
            inv_text = " / ".join(ac["invocation"])
            if nq in normalize_tamil(inv_text):
                ac_hits.append(
                    {
                        "matchType": "invocation",
                        "verse": {"number": 0, "text": inv_text, "hasVariantNote": False},
                    }
                )
            for verse in ac["verses"]:
                if nq in normalize_tamil(verse["text"]):
                    ac_hits.append(
                        {
                            "matchType": "text",
                            "verse": {**verse, "hasVariantNote": int(verse["number"]) in variants},
                        }
                    )
                    if len(ac_hits) >= capped:
                        break

    return {
        "query": query,
        "normalizedQuery": nq,
        "totalMatches": len(tk_hits) + len(ac_hits),
        "thirukkural": tk_hits,
        "aathichudi": ac_hits,
    }
