# Official Tamil Nadu Holiday Import & Review Guide

`scripts/import_tn_holidays.py` discovers, validates, and converts the annual Tamil Nadu Public Department (Misc) Public Holidays Extraordinary Gazette PDF into a review-candidate JSON matching `backend/tamil_calendar/data/tn_holidays_2026_2027.json`.

No yearly holiday dates are hardcoded inside the importer. Annual Gazette discovery uses the official index URL with `base64(publication_year)`:

- 2025 (`MjAyNQ==`): 2026 annual list (GO 708, issue 721)
- 2026 (`MjAyNg==`): 2027 annual list (GO 613, issue 437)
- 2024 (`MjAyNA==`): 2025 reference index (issue 375)

## Safety Rules
- **Offline CLI only** — the live browser frontend never scrapes external sites.
- **Strict host allowlist** — HTTPS only on `stationeryprinting.tn.gov.in`, `www.stationeryprinting.tn.gov.in`, and `cms.tn.gov.in`; every redirect hop is validated, downloads are byte-bounded, timed out, and retried.
- **Dry-run by default** — refuses `--apply` on any validation error (bad serials, wrong weekday/year, missing date, duplicate entries) or unknown holiday names flagged for human review.
- **Non-destructive** — existing verified years and dated amendments (such as `GO (1D) No. 547` for `2026-11-09` govt/education-only closure with `2026-11-28` compensating working day) are preserved verbatim.
- **District / election notices** — never automatically mixed into statewide annual public holidays. Any statewide election amendment (e.g., verifying GO 239 before adding `2026-04-23`) must be reviewed from an official source first.

## Requirements (local `.venv` or CI)
Install either `pdfplumber` (Python) or system `poppler-utils` (`pdftotext -layout`).

## Usage
```bash
# Dry-run discovery + review candidate output (does not modify dataset)
python3 scripts/import_tn_holidays.py --year 2028 --out /tmp/tn_holidays_candidate.json

# Offline fixture verification (no network required)
python3 scripts/import_tn_holidays.py --year 2027 --fixture-text backend/tests/fixtures/tn_gazette/gazette_2027_sample.txt

# Apply ONLY after inspecting diff & confirming zero validation errors/unknown names
python3 scripts/import_tn_holidays.py --year 2028 --out /tmp/tn_holidays_candidate.json --apply
```

## Review Workflow
A read-only GitHub Actions template is provided at `.github/workflows/tn-holidays-candidate.yml.example`. It generates a candidate JSON artifact for manual review and **never** auto-commits to `main` or alters deployment workflows.
