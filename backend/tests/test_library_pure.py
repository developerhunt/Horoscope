"""Pure-stdlib Python unit tests for Tamil Library (Thirukkural & Aathichudi)."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.tamil_library import (
    get_aathichudi,
    get_daily_kural,
    get_meta,
    get_thirukkural_chapter,
    get_thirukkural_chapters,
    get_thirukkural_verse,
    normalize_tamil,
    search_library,
)


class TestTamilLibraryPure(unittest.TestCase):
    def test_exact_counts_and_variant_metadata(self) -> None:
        meta = get_meta()
        self.assertEqual(len(get_thirukkural_chapters()), 133)
        self.assertEqual(meta["thirukkural"]["validation"]["total"], 1330)
        self.assertEqual(meta["thirukkural"]["validation"]["normalizedTranscriptionAgreement"], 1296)
        self.assertEqual(len(meta["thirukkural"]["validation"]["variantsCheckedAgainstCC0Edition"]), 34)

        ac = get_aathichudi()
        self.assertEqual(len(ac["invocation"]), 2)
        self.assertEqual(len(ac["verses"]), 109)
        self.assertEqual(meta["aathichudi"]["validation"]["exactAfterWhitespacePunctuationNormalization"], 57)
        self.assertEqual(len(meta["aathichudi"]["validation"]["variantNumbers"]), 52)
        self.assertTrue(ac["verses"][0]["hasVariantNote"])

        self.assertEqual(len(get_thirukkural_chapter(1)["verses"]), 10)
        self.assertTrue(get_thirukkural_verse(27)["verse"]["hasVariantNote"])
        self.assertEqual(get_thirukkural_verse(1330)["chapter"]["number"], 133)

    def test_normalize_and_search(self) -> None:
        self.assertEqual(normalize_tamil("  அகர\u200c முதல, எழுத்தெல்லாம்.  "), "அகர முதல எழுத்தெல்லாம்")

        phrase = search_library("அகர, முதல.")
        self.assertTrue(any(h["verse"]["number"] == 1 and h["matchType"] == "text" for h in phrase["thirukkural"]))

        num = search_library("1")
        self.assertEqual(num["thirukkural"][0]["verse"]["number"], 1)
        self.assertEqual(num["aathichudi"][0]["verse"]["number"], 1)

        ch = search_library("கடவுள் வாழ்த்து", work="thirukkural")
        self.assertEqual(len(ch["thirukkural"]), 10)
        self.assertEqual(ch["aathichudi"], [])

        inv = search_library("ஆத்தி சூடி", work="aathichudi")
        self.assertTrue(any(h["matchType"] == "invocation" for h in inv["aathichudi"]))

    def test_daily_kural_deterministic_and_parity(self) -> None:
        self.assertEqual(get_daily_kural("1970-01-01")["verse"]["number"], 1)
        self.assertEqual(get_daily_kural("1973-08-23")["verse"]["number"], 1)
        self.assertEqual(get_daily_kural("2026-12-25"), get_daily_kural("2026-12-25"))
        with self.assertRaises(ValueError):
            get_daily_kural("2026-02-30")


if __name__ == "__main__":
    unittest.main()
