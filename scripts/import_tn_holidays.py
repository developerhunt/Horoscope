#!/usr/bin/env python3
"""Official Tamil Nadu Annual Public Holidays Gazette importer & validator.

Discovers and parses the annual Public Department (Misc) Public Holidays list
from the Tamil Nadu Stationery & Printing Extraordinary Gazette:
  https://www.stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=<base64(pub_year)>

Security & safety guarantees:
- Offline CLI tool only (never imported or run in the live browser frontend).
- Strictly allowlists HTTPS URLs on stationeryprinting.tn.gov.in,
  www.stationeryprinting.tn.gov.in, and cms.tn.gov.in (redirect hops validated).
- Bounded response sizes, strict timeouts, and limited retries.
- ZERO hardcoded annual holiday dates; maps canonical English names to stable
  IDs and Tamil labels while flagging unknown names for human review.
- Dry-run by default; --apply refuses to overwrite on any validation error and
  preserves all existing verified years and dated amendments.
"""

from __future__ import annotations

import argparse
import base64
import dataclasses
import datetime as dt
import hashlib
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ALLOWED_HOSTS = frozenset({
    "stationeryprinting.tn.gov.in",
    "www.stationeryprinting.tn.gov.in",
    "cms.tn.gov.in",
})
INDEX_URL_TEMPLATE = "https://www.stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id={b64}"
MAX_HTML_BYTES = 2 * 1024 * 1024
MAX_PDF_BYTES = 15 * 1024 * 1024
DEFAULT_TIMEOUT_S = 20
DEFAULT_RETRIES = 2

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATASET_PATH = ROOT / "backend" / "tamil_calendar" / "data" / "tn_holidays_2026_2027.json"

# Canonical holiday name dictionary (NO yearly dates here!)
# Maps lowercase normalized English substring patterns -> (id, nameTa, scope, provisional)
KNOWN_HOLIDAY_RULES: Tuple[Tuple[Tuple[str, ...], str, str, str, bool], ...] = (
    (("tamil new year", "ambedkar"), "tamil_new_year_ambedkar", "தமிழ் புத்தாண்டு / டாக்டர் பி. ஆர். அம்பேத்கர் பிறந்த நாள்", "public", False),
    (("telugu new year", "ugadi"), "telugu_new_year", "தெலுங்கு வருடப்பிறப்பு (உகாதி)", "public", False),
    (("new year", "new year's day"), "new_year", "ஆங்கிலப் புத்தாண்டு", "public", False),
    (("thiruvalluvar",), "thiruvalluvar_day", "திருவள்ளுவர் தினம்", "public", False),
    (("uzhavar",), "uzhavar_thirunal", "உழவர் திருநாள்", "public", False),
    (("pongal",), "pongal", "பொங்கல்", "public", False),
    (("republic day",), "republic_day", "குடியரசு தினம்", "public", False),
    (("thaipusam", "thai poosam"), "thaipusam", "தைப்பூசம்", "public", False),
    (("ramzan", "idul fitr", "eid-ul-fitr", "eid ul fitr"), "eid_fitr", "ரம்ஜான் (ஈத்-உல்-ஃபித்ர்)", "public", True),
    (("bakrid", "idul azha", "eid-ul-adha", "eid ul adha"), "eid_adha", "பக்ரீத் (ஈத்-உல்-அதா)", "public", True),
    (("muharram", "moharram"), "muharram", "மொஹரம்", "public", True),
    (("milad", "milad-un-nabi", "id-e-milad"), "milad_un_nabi", "மிலாடி நபி", "public", True),
    (("mahaveer", "mahavir"), "mahavir_jayanti", "மகாவீர் ஜெயந்தி", "public", False),
    (("annual closing", "closing of accounts"), "bank_closing", "வங்கி ஆண்டு கணக்கு முடிவு (வங்கிகளுக்கு மட்டும்)", "bank_only", False),
    (("good friday",), "good_friday", "புனித வெள்ளி", "public", False),
    (("may day", "labour day"), "may_day", "மே தினம் (தொழிலாளர் தினம்)", "public", False),
    (("independence day",), "independence_day", "சுதந்திர தினம்", "public", False),
    (("krishna jayanthi", "krishna jayanti", "gokulashtami", "janmashtami"), "krishna_jayanti", "கிருஷ்ண ஜெயந்தி", "public", False),
    (("vinayakar chathurthi", "vinayaka chaturthi", "ganesh chaturthi"), "vinayaka_chaturthi", "விநாயகர் சதுர்த்தி", "public", False),
    (("gandhi jayanthi", "gandhi jayanti"), "gandhi_jayanti", "காந்தி ஜெயந்தி", "public", False),
    (("ayutha pooja", "ayudha puja", "ayudha pooja", "saraswati pooja"), "ayudha_puja", "ஆயுத பூஜை", "public", False),
    (("vijaya dasami", "vijayadasami", "vijaya dashami"), "vijaya_dasami", "விஜயதசமி", "public", False),
    (("deepavali", "diwali"), "deepavali", "தீபாவளி", "public", False),
    (("christmas",), "christmas", "கிறிஸ்துமஸ்", "public", False),
)

WEEKDAY_MAP = {
    "monday": 0, "mon": 0,
    "tuesday": 1, "tue": 1,
    "wednesday": 2, "wed": 2,
    "thursday": 3, "thu": 3,
    "friday": 4, "fri": 4,
    "saturday": 5, "sat": 5,
    "sunday": 6, "sun": 6,
}

MONTH_MAP = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}

DATE_PAT_NUMERIC = re.compile(r"\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b")
DATE_PAT_TEXT = re.compile(
    r"\b(\d{1,2})(?:st|nd|rd|th)?[\s,-]+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[\s,-]+(\d{4})\b",
    re.IGNORECASE,
)
ROW_START_RE = re.compile(r"^\s*(\d{1,2})[.)]?\s{2,}(.+)$")
# Accepts: G.O. (Ms) No. 708, G.O. Ms. No. 708, G.O.Ms.\u2009No.613, etc.
GO_REF_RE = re.compile(
    r"G\.?\s*O\.?\s*(?:\(\s*([^)]+?)\s*\)|([A-Za-z]+)\.?)\s*No\.?\s*(\d+)",
    re.IGNORECASE,
)
WEEKDAY_RE = re.compile(r"\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b", re.IGNORECASE)
UNICODE_SPACE_RE = re.compile(r"[\u00a0\u1680\u2000-\u200b\u202f\u205f\u3000]+")
TAMIL_SCRIPT_RE = re.compile(r"[\u0B80-\u0BFF]{3,}")
PAGE_FOOTER_RE = re.compile(
    r"^\s*(?:[-–—]?\s*\d{1,3}\s*[-–—]?|\[\s*\d+\s*\]|page\s+\d+(?:\s+of\s+\d+)?)\s*$",
    re.IGNORECASE,
)
RUNNING_HEADER_SUBSTRINGS = (
    "tamil nadu government gazette",
    "printed and published",
    "part ii",
    "section 1",
    "notifications by government",
    "public department",
    "extraordinary",
    "s.no",
    "sl.no",
    "day of week",
    "name of the holiday",
    "date of holiday",
    "holiday date",
)
CLOSING_MARKERS = (
    "by order of the governor",
    "chief secretary",
    "note:",
    "note :",
    "explanation",
    "இணைப்பு",
)


# Full canonical statutory holiday IDs under the TN Negotiable Instruments Act annual list
# (covers both split same-day entries like Independence Day + Milad-un-Nabi and combined
# Tamil New Year & Dr. B. R. Ambedkar's Birthday).
REQUIRED_STATUTORY_HOLIDAY_IDS = frozenset({
    "new_year",
    "pongal",
    "thiruvalluvar_day",
    "uzhavar_thirunal",
    "republic_day",
    "thaipusam",
    "telugu_new_year",
    "eid_fitr",
    "mahavir_jayanti",
    "bank_closing",
    "good_friday",
    "tamil_new_year_ambedkar",
    "may_day",
    "eid_adha",
    "muharram",
    "independence_day",
    "milad_un_nabi",
    "krishna_jayanti",
    "vinayaka_chaturthi",
    "gandhi_jayanti",
    "ayudha_puja",
    "vijaya_dasami",
    "deepavali",
    "christmas",
})
MIN_ANNUAL_RAW_ROWS = 23
MIN_ANNUAL_ENTRIES = len(REQUIRED_STATUTORY_HOLIDAY_IDS)

HEADER_YEAR_RE = re.compile(
    r"\b(?:for|during)\s+the\s+(?:calendar\s+)?year\s+(\d{4})\b",
    re.IGNORECASE,
)


def validate_official_url(url: str) -> str:
    if not url or any(ch in url for ch in ("\r", "\n", "\t", " ")):
        raise ValueError("URL must be non-empty without whitespace or control characters.")
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme != "https":
        raise ValueError(f"Only HTTPS official URLs allowed, got: {parsed.scheme}")
    if parsed.username is not None or parsed.password is not None:
        raise ValueError("URL userinfo (username/password) is disallowed.")
    try:
        port = parsed.port
    except ValueError as exc:
        raise ValueError(f"Invalid URL port: {exc}") from exc
    if port not in (None, 443):
        raise ValueError(f"Disallowed port '{port}'; only default HTTPS port 443 is allowed.")
    host = (parsed.hostname or "").lower()
    if host not in ALLOWED_HOSTS:
        raise ValueError(f"Disallowed host '{host}'; allowed: {sorted(ALLOWED_HOSTS)}")
    return url


class _AllowlistedRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        absolute = urllib.parse.urljoin(req.full_url, newurl)
        validate_official_url(absolute)
        return super().redirect_request(req, fp, code, msg, headers, absolute)


def fetch_official_bytes(
    url: str,
    max_bytes: int,
    timeout_s: int = DEFAULT_TIMEOUT_S,
    retries: int = DEFAULT_RETRIES,
) -> bytes:
    validate_official_url(url)
    opener = urllib.request.build_opener(_AllowlistedRedirectHandler())
    last_err: Optional[Exception] = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "Horoscope-TN-Holiday-Importer/1.0 (+official-gazette-review)"},
            )
            with opener.open(req, timeout=timeout_s) as resp:
                validate_official_url(resp.geturl())
                chunks: List[bytes] = []
                total = 0
                while True:
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > max_bytes:
                        raise ValueError(f"Response exceeded limit of {max_bytes} bytes")
                    chunks.append(chunk)
                return b"".join(chunks)
        except (urllib.error.URLError, TimeoutError, ValueError) as exc:
            last_err = exc
            if isinstance(exc, ValueError):
                raise
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Failed fetching {url}: {last_err}")


def discover_annual_gazette_pdf(pub_year: int, target_year: int) -> str:
    b64 = base64.b64encode(str(pub_year).encode("ascii")).decode("ascii")
    index_url = INDEX_URL_TEMPLATE.format(b64=b64)
    raw = fetch_official_bytes(index_url, max_bytes=MAX_HTML_BYTES).decode("utf-8", errors="replace")
    candidates = parse_gazette_index_html(raw, index_url, target_year)
    if not candidates:
        raise RuntimeError(f"No annual Public Holidays Gazette PDF discovered for {target_year} at {index_url}")
    # Deduplicate by URL keeping the highest score per URL
    best_by_url: Dict[str, int] = {}
    for score, pdf_url in candidates:
        if pdf_url not in best_by_url or score > best_by_url[pdf_url]:
            best_by_url[pdf_url] = score
    ranked = sorted(best_by_url.items(), key=lambda kv: (-kv[1], kv[0]))
    top_score = ranked[0][1]
    top_urls = [url for url, score in ranked if score == top_score]
    if len(top_urls) > 1:
        raise RuntimeError(
            f"Ambiguous annual Public Holidays Gazette PDF candidates for {target_year} "
            f"(tied at score {top_score}): {top_urls}"
        )
    return top_urls[0]


def parse_gazette_index_html(page_html: str, base_url: str, target_year: int) -> List[Tuple[int, str]]:
    """Filter annual Public Department (Misc) Public Holidays PDFs vs district/election/amendment notices."""
    matches: List[Tuple[int, str]] = []
    year_str = str(target_year)
    row_re = re.compile(r"<tr[^>]*>(.*?)</tr>", re.IGNORECASE | re.DOTALL)
    href_re = re.compile(r"""href=["']([^"']+\.pdf)["']""", re.IGNORECASE)
    for row_html in row_re.findall(page_html):
        text = html.unescape(re.sub(r"<[^>]+>", " ", row_html))
        low = re.sub(r"\s+", " ", text).lower()
        if year_str not in low:
            continue
        if not any(k in low for k in ("public holiday", "public holidays", "negotiable instruments")):
            continue
        if any(bad in low for bad in ("election", "local holiday", "district", "amendment", "partial modification", "by-election")):
            continue
        score = 0
        if "public department" in low:
            score += 3
        if "commercial" in low or "co-op" in low or "banks" in low:
            score += 2
        if "state government" in low or "annual" in low:
            score += 1
        if score < 3:
            continue
        for href in href_re.findall(row_html):
            pdf_url = urllib.parse.urljoin(base_url, html.unescape(href))
            try:
                validate_official_url(pdf_url)
            except ValueError:
                continue
            matches.append((score, pdf_url))
    return matches


def extract_pdf_text(pdf_path: Path) -> str:
    """Extract layout-preserving text using pdfplumber (if available) or pdftotext -layout."""
    try:
        import pdfplumber  # type: ignore

        parts: List[str] = []
        with pdfplumber.open(str(pdf_path)) as pdf:
            for page in pdf.pages:
                parts.append(page.extract_text(layout=True) or "")
        return "\n".join(parts)
    except ImportError:
        pass

    pdftotext_bin = shutil.which("pdftotext")
    if pdftotext_bin:
        proc = subprocess.run(
            [pdftotext_bin, "-layout", str(pdf_path), "-"],
            capture_output=True,
            text=True,
            check=True,
            timeout=30,
        )
        return proc.stdout

    raise RuntimeError(
        "No PDF extractor available (install pdfplumber or system poppler-utils pdftotext)"
    )


@dataclasses.dataclass
class ParsedRow:
    serial: int
    raw_name: str
    iso_date: Optional[str]
    raw_weekday: Optional[str]
    raw_line: str


def _parse_date_token(text: str) -> Optional[str]:
    m = DATE_PAT_NUMERIC.search(text)
    if m:
        day, mon, yr = int(m.group(1)), int(m.group(2)), int(m.group(3))
        try:
            return dt.date(yr, mon, day).isoformat()
        except ValueError:
            return None
    m = DATE_PAT_TEXT.search(text)
    if m:
        day = int(m.group(1))
        mon = MONTH_MAP.get(m.group(2).lower(), 0)
        yr = int(m.group(3))
        try:
            return dt.date(yr, mon, day).isoformat()
        except ValueError:
            return None
    return None


def _split_merged_holiday_name(raw_name: str) -> List[str]:
    """Split cells that place two distinct holidays on one date (e.g. 'Independence Day and Milad-un-Nabi')."""
    cleaned = re.sub(r"\s+", " ", raw_name).strip(" ,;-")
    low = cleaned.lower()
    # Preserve compound statutory holiday Tamil New Year & Dr. B. R. Ambedkar's Birthday as one row
    if "tamil new year" in low and "ambedkar" in low:
        return [cleaned]
    if "closing of accounts" in low:
        return [cleaned]
    parts = re.split(r"\s+(?:and|&|/)\s+", cleaned, flags=re.IGNORECASE)
    if len(parts) > 1:
        matched_ids = set()
        for part in parts:
            hid, _, _, _, _ = classify_holiday_name(part)
            if hid:
                matched_ids.add(hid)
        if len(matched_ids) >= 2:
            return [p.strip() for p in parts if p.strip()]
    return [cleaned]


def classify_holiday_name(name: str) -> Tuple[Optional[str], Optional[str], str, bool, bool]:
    """Return (id, nameTa, scope, provisional, review_required)."""
    low = re.sub(r"\s+", " ", name).lower()
    # Special compound check first so Tamil New Year + Ambedkar beats plain New Year
    if "tamil new year" in low and "ambedkar" in low:
        return (
            "tamil_new_year_ambedkar",
            "தமிழ் புத்தாண்டு / டாக்டர் பி. ஆர். அம்பேத்கர் பிறந்த நாள்",
            "public",
            False,
            False,
        )
    if "closing of accounts" in low or ("bank" in low and "closing" in low):
        return (
            "bank_closing",
            "வங்கி ஆண்டு கணக்கு முடிவு (வங்கிகளுக்கு மட்டும்)",
            "bank_only",
            False,
            False,
        )
    for patterns, hid, name_ta, scope, provisional in KNOWN_HOLIDAY_RULES:
        if any(pat in low for pat in patterns):
            return (hid, name_ta, scope, provisional, False)
    return (None, None, "public", False, True)


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")
    return slug[:40] or "unknown_holiday"


def _normalize_unicode_spaces(text: str) -> str:
    return UNICODE_SPACE_RE.sub(" ", text)


def _is_running_boilerplate(stripped: str) -> bool:
    if not stripped:
        return True
    if PAGE_FOOTER_RE.match(stripped):
        return True
    low = stripped.lower()
    if DATE_PAT_NUMERIC.search(stripped) or DATE_PAT_TEXT.search(stripped):
        return False
    return any(sub in low for sub in RUNNING_HEADER_SUBSTRINGS)


def _slice_english_annexure(text: str) -> Tuple[str, str]:
    """Return (english_preamble_and_header, english_annexure_table_text).

    Stops cleanly at the closing signature/footnote or Tamil duplicate annexure
    so bilingual PDFs never produce duplicate rows or Tamil parse errors.
    """
    lines = [_normalize_unicode_spaces(ln) for ln in text.splitlines()]
    # Cut off everything from the first Tamil-script annexure heading/line onward
    eng_lines: List[str] = []
    for ln in lines:
        if "இணைப்பு" in ln or TAMIL_SCRIPT_RE.search(ln):
            break
        eng_lines.append(ln)

    # Locate English ANNEXURE heading if present (take last heading before rows if repeated)
    start_idx = 0
    for idx, ln in enumerate(eng_lines):
        if re.search(r"^\s*annexure\b", ln, re.IGNORECASE):
            start_idx = idx + 1
            break

    preamble = "\n".join(eng_lines[:start_idx]) if start_idx > 0 else "\n".join(eng_lines)
    table_lines: List[str] = []
    seen_row = False
    for ln in eng_lines[start_idx:]:
        low = ln.strip().lower()
        if seen_row and any(marker in low for marker in CLOSING_MARKERS):
            break
        if ROW_START_RE.match(ln):
            seen_row = True
        table_lines.append(ln)
    return preamble, "\n".join(table_lines)


def parse_gazette_table_text(
    text: str,
    target_year: int,
) -> Dict[str, Any]:
    """Parse layout-extracted Gazette table text (English Annexure only) into validated rows."""
    errors: List[str] = []
    warnings: List[str] = []
    raw_rows: List[ParsedRow] = []

    preamble_text, table_text = _slice_english_annexure(text)
    header_search_text = preamble_text + "\n" + table_text[:600]

    go_match = GO_REF_RE.search(header_search_text)
    if go_match:
        go_kind = (go_match.group(1) or go_match.group(2) or "").strip()
        go_num = go_match.group(3)
        go_ref: Optional[str] = f"GO ({go_kind}) No. {go_num}"
    else:
        go_num = None
        go_ref = None
        errors.append("Missing G.O. reference in Gazette text (expected e.g. 'G.O. (Ms) No. 613' or 'G.O. Ms. No. 708').")

    header_year_matches = HEADER_YEAR_RE.findall(preamble_text)
    if header_year_matches:
        unique_hdr_years = sorted(set(header_year_matches))
        if unique_hdr_years != [str(target_year)]:
            errors.append(
                f"Gazette header year statement mismatch: found {unique_hdr_years}, expected [{target_year}]."
            )
    else:
        errors.append(
            f"Missing explicit annual target year statement in Gazette header (expected 'for the year {target_year}')."
        )

    # Group wrapped multi-line entries under each consecutive numbered row
    current_serial: Optional[int] = None
    current_chunks: List[str] = []
    current_date: Optional[str] = None

    def flush() -> None:
        nonlocal current_serial, current_chunks, current_date
        if current_serial is None:
            return
        joined = re.sub(r"\s+", " ", " ".join(current_chunks)).strip()
        # Extract holiday name strictly before the date column and weekday strictly AFTER the date column
        # so title words like 'Friday' in 'Good Friday' are never confused with the printed weekday field.
        dm = DATE_PAT_NUMERIC.search(joined) or DATE_PAT_TEXT.search(joined)
        printed_wd: Optional[str] = None
        if dm:
            name_part = joined[: dm.start()].strip(" ,;-|")
            after_date = joined[dm.end() :].strip()
            wd_m = WEEKDAY_RE.search(after_date)
            if wd_m:
                printed_wd = wd_m.group(1).title()
        else:
            name_part = re.sub(r"\s+", " ", joined).strip(" ,;-|")
        name_part = re.sub(r"\s+", " ", name_part).strip(" ,;-|")
        raw_rows.append(ParsedRow(current_serial, name_part, current_date, printed_wd, joined))
        current_serial = None
        current_chunks = []
        current_date = None

    for line in table_text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if _is_running_boilerplate(stripped):
            continue

        m = ROW_START_RE.match(line)
        if m:
            flush()
            current_serial = int(m.group(1))
            rest = m.group(2)
            current_chunks = [rest]
            current_date = _parse_date_token(rest)
        elif current_serial is not None:
            # Continuation line for wrapped holiday name (e.g. 3-line bank closing) or trailing date/weekday
            if current_date is None:
                d_tok = _parse_date_token(stripped)
                if d_tok:
                    current_date = d_tok
            current_chunks.append(stripped)
    flush()

    if not raw_rows:
        errors.append("No numbered holiday rows extracted from Gazette text.")
        return {"goRef": go_ref, "entries": [], "errors": errors, "warnings": warnings, "reviewRequired": []}

    # Validate consecutive serial numbers
    expected_serials = list(range(1, len(raw_rows) + 1))
    actual_serials = [r.serial for r in raw_rows]
    if actual_serials != expected_serials:
        errors.append(f"Serial numbers not consecutive 1..{len(raw_rows)}: got {actual_serials}")

    # Reject partial sequential tables
    if len(raw_rows) < MIN_ANNUAL_RAW_ROWS:
        errors.append(
            f"Incomplete annual holiday table: extracted {len(raw_rows)} rows, "
            f"minimum expected {MIN_ANNUAL_RAW_ROWS}."
        )

    entries: List[Dict[str, Any]] = []
    review_required: List[Dict[str, Any]] = []
    short_go = f"GO {go_num}" if go_num else f"GO {target_year}"

    for row in raw_rows:
        if not row.iso_date:
            errors.append(f"Row {row.serial} missing valid ISO date: '{row.raw_line}'")
            continue
        parsed_dt = dt.date.fromisoformat(row.iso_date)
        if parsed_dt.year != target_year:
            errors.append(
                f"Row {row.serial} date {row.iso_date} does not match target year {target_year}"
            )
        if row.raw_weekday:
            exp_wd = WEEKDAY_MAP.get(row.raw_weekday.lower())
            if exp_wd is not None and parsed_dt.weekday() != exp_wd:
                errors.append(
                    f"Row {row.serial} weekday mismatch for {row.iso_date}: printed '{row.raw_weekday}', actual '{parsed_dt.strftime('%A')}'"
                )
        else:
            errors.append(
                f"Row {row.serial} ({row.iso_date}) missing printed weekday column after date."
            )

        if not row.raw_name:
            errors.append(f"Row {row.serial} ({row.iso_date}) has empty holiday name.")
            continue

        for name_piece in _split_merged_holiday_name(row.raw_name):
            hid, name_ta, scope, provisional, needs_review = classify_holiday_name(name_piece)
            if needs_review:
                hid = f"review_{_slugify(name_piece)}"
                errors.append(f"Unknown holiday name requires review: '{name_piece}' ({row.iso_date})")
                review_required.append({"date": row.iso_date, "nameEn": name_piece, "reason": "unknown_name"})
            entry: Dict[str, Any] = {
                "date": row.iso_date,
                "id": hid,
                "nameTa": name_ta,
                "nameEn": name_piece,
                "scope": scope,
                "provisional": provisional,
                "goRef": short_go,
            }
            if scope == "bank_only":
                entry["noteTa"] = "வங்கிகளுக்கு மட்டும் விடுமுறை; பொது அரசு விடுமுறை அல்ல."
            elif provisional:
                entry["noteTa"] = "அரசு அறிவிப்பின்படி மாற்றத்திற்கு உட்பட்டது."
            if needs_review:
                entry["reviewRequired"] = True
            entries.append(entry)

    # Flag duplicate (date, id)
    seen = set()
    for e in entries:
        key = (e["date"], e["id"])
        if key in seen:
            errors.append(f"Duplicate entry detected: {key}")
        seen.add(key)

    # Enforce full required annual statutory holiday coverage
    if len(entries) < MIN_ANNUAL_ENTRIES:
        errors.append(
            f"Incomplete statutory coverage: extracted {len(entries)} holiday entries, "
            f"expected at least {MIN_ANNUAL_ENTRIES}."
        )
    found_ids = {e["id"] for e in entries if not e.get("reviewRequired")}
    missing_ids = sorted(REQUIRED_STATUTORY_HOLIDAY_IDS - found_ids)
    if missing_ids:
        errors.append(f"Missing required statutory holiday IDs: {missing_ids}")

    # Verify Annual Closing of Accounts remains scoped to banks only
    bank_entries = [e for e in entries if e["id"] == "bank_closing"]
    if bank_entries and any(e.get("scope") != "bank_only" for e in bank_entries):
        errors.append("Invalid scope for bank_closing: must be 'bank_only'.")

    return {
        "goRef": go_ref,
        "entries": entries,
        "errors": errors,
        "warnings": warnings,
        "reviewRequired": review_required,
    }


def compute_diff(existing: List[Dict[str, Any]], candidate: List[Dict[str, Any]]) -> str:
    old_map = {(h["date"], h["id"]): h for h in existing}
    new_map = {(h["date"], h["id"]): h for h in candidate}
    lines: List[str] = []
    added = sorted(set(new_map) - set(old_map))
    removed = sorted(set(old_map) - set(new_map))
    changed = [
        k for k in sorted(set(old_map) & set(new_map))
        if old_map[k].get("scope") != new_map[k].get("scope")
    ]
    if not added and not removed and not changed:
        return "No differences in (date, id, scope) against existing dataset."
    for k in added:
        lines.append(f"+ {k[0]}  {k[1]}  ({new_map[k].get('scope')})  {new_map[k].get('nameEn')}")
    for k in removed:
        lines.append(f"- {k[0]}  {k[1]}  ({old_map[k].get('scope')})  {old_map[k].get('nameEn')}")
    for k in changed:
        lines.append(f"~ {k[0]}  {k[1]}  scope {old_map[k].get('scope')} -> {new_map[k].get('scope')}")
    return "\n".join(lines)


def build_candidate_dataset(
    base_dataset: Dict[str, Any],
    target_year: int,
    parsed: Dict[str, Any],
    source_url: str,
    sha256_hex: str,
) -> Dict[str, Any]:
    yk = str(target_year)
    out = json.loads(json.dumps(base_dataset))
    supported = sorted(set(out.get("supportedYears", [])) | {target_year})
    out["supportedYears"] = supported
    out.setdefault("years", {})[yk] = parsed["entries"]
    out.setdefault("amendments", {}).setdefault(yk, [])
    out.setdefault("sources", {})[yk] = {
        "goRef": parsed["goRef"] or f"GO {target_year}",
        "labelTa": f"தமிழ்நாடு அரசு ஆணை ({parsed['goRef'] or target_year} பொது விடுமுறை)",
        "url": source_url,
        "retrievedAt": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
        "sha256": sha256_hex,
    }
    return out


def _atomic_write_json(target_path: Path, payload: Dict[str, Any]) -> None:
    target_path.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    tmp_path: Optional[Path] = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=str(target_path.parent),
            prefix=f".{target_path.stem}_",
            suffix=".tmp",
            delete=False,
        ) as tmp:
            tmp.write(serialized)
            tmp.flush()
            os.fsync(tmp.fileno())
            tmp_path = Path(tmp.name)
        os.replace(str(tmp_path), str(target_path))
        tmp_path = None
    finally:
        if tmp_path is not None and tmp_path.exists():
            tmp_path.unlink(missing_ok=True)


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Import & validate official TN annual public holidays Gazette.")
    parser.add_argument("--year", type=int, required=True, help="Target holiday year (e.g. 2027)")
    parser.add_argument("--pub-year", type=int, default=None, help="Gazette publication year (defaults to year-1)")
    parser.add_argument("--pdf-url", type=str, default=None, help="Explicit allowlisted official PDF URL")
    parser.add_argument("--fixture-text", type=Path, default=None, help="Offline layout text file for testing/review")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET_PATH, help="Existing shared dataset JSON")
    parser.add_argument("--out", type=Path, default=None, help="Write review-candidate JSON to this path")
    parser.add_argument("--apply", action="store_true", help="Atomically overwrite dataset ONLY for verified official PDF with zero errors")
    args = parser.parse_args(argv)

    if args.apply and args.fixture_text:
        print("Refused --apply: fixture text cannot be applied to the verified dataset.", file=sys.stderr)
        return 2

    target_year = args.year
    pub_year = args.pub_year if args.pub_year is not None else target_year - 1
    base_dataset = json.loads(args.dataset.read_text(encoding="utf-8"))

    if args.fixture_text:
        text = args.fixture_text.read_text(encoding="utf-8")
        source_url = f"fixture://{args.fixture_text.name}"
        sha256_hex = hashlib.sha256(text.encode("utf-8")).hexdigest()
    else:
        pdf_url = validate_official_url(args.pdf_url) if args.pdf_url else discover_annual_gazette_pdf(pub_year, target_year)
        pdf_bytes = fetch_official_bytes(pdf_url, max_bytes=MAX_PDF_BYTES)
        sha256_hex = hashlib.sha256(pdf_bytes).hexdigest()
        source_url = pdf_url
        # Use TemporaryDirectory so the PDF file is closed before extraction (Windows-safe reopen).
        with tempfile.TemporaryDirectory() as tmpdir:
            pdf_path = Path(tmpdir) / "gazette.pdf"
            pdf_path.write_bytes(pdf_bytes)
            text = extract_pdf_text(pdf_path)

    parsed = parse_gazette_table_text(text, target_year)
    existing_rows = base_dataset.get("years", {}).get(str(target_year), [])
    diff_text = compute_diff(existing_rows, parsed["entries"])

    print(f"Target year: {target_year}")
    print(f"Source: {source_url}")
    print(f"SHA256: {sha256_hex}")
    print(f"GO Ref: {parsed['goRef']}")
    print(f"Extracted rows: {len(parsed['entries'])}")
    if parsed["warnings"]:
        print("Warnings:")
        for w in parsed["warnings"]:
            print(f"  - {w}")
    if parsed["errors"]:
        print("VALIDATION ERRORS:")
        for e in parsed["errors"]:
            print(f"  ! {e}")
    print("Diff vs existing dataset:")
    print(diff_text)

    if parsed["errors"]:
        print("Aborted: existing dataset untouched due to validation errors.", file=sys.stderr)
        return 1

    candidate = build_candidate_dataset(base_dataset, target_year, parsed, source_url, sha256_hex)
    if args.out:
        _atomic_write_json(args.out, candidate)
        print(f"Wrote candidate JSON to {args.out}")

    if args.apply:
        if parsed["reviewRequired"]:
            print("Refused --apply: unknown holiday names require manual review first.", file=sys.stderr)
            return 2
        _atomic_write_json(args.dataset, candidate)
        print(f"Atomically applied validated {target_year} holidays to {args.dataset} (amendments preserved).")
    else:
        print("Dry-run complete (no changes written to dataset). Pass --apply after review.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
