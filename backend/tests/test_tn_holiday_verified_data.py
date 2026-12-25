"""Validate the on-device holiday JSON independently against verified official 2026/27 data.

No PDF parsing or network dependencies. Government Gazette links remain provenance.
 Future years are validated structurally and require sourced review before release.
"""
import json
import unittest
from pathlib import Path
from datetime import date
ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "backend/tamil_calendar/data/tn_holidays_2026_2027.json"
EXPECTED = {
  "2026": [
    [
      "2026-01-01",
      "new_year",
      "public"
    ],
    [
      "2026-01-15",
      "pongal",
      "public"
    ],
    [
      "2026-01-16",
      "thiruvalluvar_day",
      "public"
    ],
    [
      "2026-01-17",
      "uzhavar_thirunal",
      "public"
    ],
    [
      "2026-01-26",
      "republic_day",
      "public"
    ],
    [
      "2026-02-01",
      "thaipusam",
      "public"
    ],
    [
      "2026-03-19",
      "telugu_new_year",
      "public"
    ],
    [
      "2026-03-21",
      "eid_fitr",
      "public"
    ],
    [
      "2026-03-31",
      "mahavir_jayanti",
      "public"
    ],
    [
      "2026-04-01",
      "bank_closing",
      "bank_only"
    ],
    [
      "2026-04-03",
      "good_friday",
      "public"
    ],
    [
      "2026-04-14",
      "tamil_new_year_ambedkar",
      "public"
    ],
    [
      "2026-05-01",
      "may_day",
      "public"
    ],
    [
      "2026-05-28",
      "eid_adha",
      "public"
    ],
    [
      "2026-06-26",
      "muharram",
      "public"
    ],
    [
      "2026-08-15",
      "independence_day",
      "public"
    ],
    [
      "2026-08-26",
      "milad_un_nabi",
      "public"
    ],
    [
      "2026-09-04",
      "krishna_jayanti",
      "public"
    ],
    [
      "2026-09-14",
      "vinayaka_chaturthi",
      "public"
    ],
    [
      "2026-10-02",
      "gandhi_jayanti",
      "public"
    ],
    [
      "2026-10-19",
      "ayudha_puja",
      "public"
    ],
    [
      "2026-10-20",
      "vijaya_dasami",
      "public"
    ],
    [
      "2026-11-08",
      "deepavali",
      "public"
    ],
    [
      "2026-12-25",
      "christmas",
      "public"
    ]
  ],
  "2027": [
    [
      "2027-01-01",
      "new_year",
      "public"
    ],
    [
      "2027-01-15",
      "pongal",
      "public"
    ],
    [
      "2027-01-16",
      "thiruvalluvar_day",
      "public"
    ],
    [
      "2027-01-17",
      "uzhavar_thirunal",
      "public"
    ],
    [
      "2027-01-22",
      "thaipusam",
      "public"
    ],
    [
      "2027-01-26",
      "republic_day",
      "public"
    ],
    [
      "2027-03-10",
      "eid_fitr",
      "public"
    ],
    [
      "2027-03-26",
      "good_friday",
      "public"
    ],
    [
      "2027-04-01",
      "bank_closing",
      "bank_only"
    ],
    [
      "2027-04-07",
      "telugu_new_year",
      "public"
    ],
    [
      "2027-04-14",
      "tamil_new_year_ambedkar",
      "public"
    ],
    [
      "2027-04-19",
      "mahavir_jayanti",
      "public"
    ],
    [
      "2027-05-01",
      "may_day",
      "public"
    ],
    [
      "2027-05-17",
      "eid_adha",
      "public"
    ],
    [
      "2027-06-15",
      "muharram",
      "public"
    ],
    [
      "2027-08-15",
      "independence_day",
      "public"
    ],
    [
      "2027-08-15",
      "milad_un_nabi",
      "public"
    ],
    [
      "2027-08-25",
      "krishna_jayanti",
      "public"
    ],
    [
      "2027-09-04",
      "vinayaka_chaturthi",
      "public"
    ],
    [
      "2027-10-02",
      "gandhi_jayanti",
      "public"
    ],
    [
      "2027-10-08",
      "ayudha_puja",
      "public"
    ],
    [
      "2027-10-09",
      "vijaya_dasami",
      "public"
    ],
    [
      "2027-10-28",
      "deepavali",
      "public"
    ],
    [
      "2027-12-25",
      "christmas",
      "public"
    ]
  ]
}
class TestVerifiedHolidayData(unittest.TestCase):
    def test_official_annual_entries_exact(self):
        data = json.loads(DATA.read_text(encoding="utf-8"))
        for year, expected in EXPECTED.items():
            actual = sorted([[r["date"], r["id"], r["scope"]] for r in data["years"][year]])
            self.assertEqual(actual, sorted(expected), year)
    def test_all_supported_years_valid_and_sourced(self):
        data = json.loads(DATA.read_text(encoding="utf-8"))
        for year in data["supportedYears"]:
            key = str(year)
            rows = data["years"][key]
            self.assertGreaterEqual(len(rows), 23)
            self.assertEqual(len({(r["date"],r["id"]) for r in rows}), len(rows))
            self.assertTrue(data["sources"][key]["url"].startswith("https://"))
            self.assertTrue(data["sources"][key]["goRef"])
            for row in rows:
                self.assertEqual(date.fromisoformat(row["date"]).year, year)
            self.assertEqual([r["scope"] for r in rows if r["id"] == "bank_closing"], ["bank_only"])
        self.assertEqual({r["id"] for r in data["years"]["2027"] if r["date"] == "2027-08-15"}, {"independence_day","milad_un_nabi"})
        self.assertEqual(data["amendments"]["2026"][0]["scope"], "govt_education_only")
