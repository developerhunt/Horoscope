"""Pure-stdlib Python unit tests for Thirukkural-only library module."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.tamil_library import (
    get_daily_kural,
    get_meta,
    get_thirukkural_chapter,
    get_thirukkural_chapters,
    get_thirukkural_verse,
    normalize_tamil,
    search_library,
)


class TestTamilLibraryPure(unittest.TestCase):
    def test_exact_counts_variant_metadata_and_no_aathichudi(self) -> None:
        meta = get_meta()
        self.assertNotIn("aathichudi", meta)
        self.assertFalse((ROOT / "backend" / "tamil_library" / "data" / "aathichudi.json").exists())
        self.assertEqual(len(get_thirukkural_chapters()), 133)
        self.assertEqual(meta["thirukkural"]["validation"]["total"], 1330)
        self.assertEqual(meta["thirukkural"]["validation"]["normalizedTranscriptionAgreement"], 1296)
        self.assertEqual(len(meta["thirukkural"]["validation"]["variantsCheckedAgainstCC0Edition"]), 34)

        self.assertEqual(len(get_thirukkural_chapter(1)["verses"]), 10)
        self.assertTrue(get_thirukkural_verse(27)["verse"]["hasVariantNote"])
        self.assertEqual(get_thirukkural_verse(1330)["chapter"]["number"], 133)

    def test_normalize_and_search(self) -> None:
        self.assertEqual(normalize_tamil("  அகர\u200c முதல, எழுத்தெல்லாம்.  "), "அகர முதல எழுத்தெல்லாம்")

        phrase = search_library("அகர, முதல.")
        self.assertNotIn("aathichudi", phrase)
        self.assertTrue(any(h["verse"]["number"] == 1 and h["matchType"] == "text" for h in phrase["thirukkural"]))

        num = search_library("1")
        self.assertEqual(num["thirukkural"][0]["verse"]["number"], 1)

        ch = search_library("கடவுள் வாழ்த்து")
        self.assertEqual(len(ch["thirukkural"]), 10)

    def test_daily_kural_deterministic_and_parity(self) -> None:
        self.assertEqual(get_daily_kural("1970-01-01")["verse"]["number"], 1)
        self.assertEqual(get_daily_kural("1973-08-23")["verse"]["number"], 1)
        self.assertEqual(get_daily_kural("2026-12-25"), get_daily_kural("2026-12-25"))
        with self.assertRaises(ValueError):
            get_daily_kural("2026-02-30")


if __name__ == "__main__":
    unittest.main()
