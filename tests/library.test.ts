import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAathichudiPlainText,
  formatKuralPlainText,
  getAathichudiData,
  getDailyKural,
  getLibraryMeta,
  getThirukkuralChapter,
  getThirukkuralChapters,
  getThirukkuralVerse,
  normalizeTamil,
  searchLibrary,
} from '../src/library/library';

test('exact pinned dataset counts and variant metadata are preserved', () => {
  const meta = getLibraryMeta();
  const chapters = getThirukkuralChapters();
  const aathichudi = getAathichudiData();

  assert.equal(chapters.length, 133);
  assert.equal(meta.thirukkural.validation.total, 1330);
  assert.equal(meta.thirukkural.validation.normalizedTranscriptionAgreement, 1296);
  assert.equal(meta.thirukkural.validation.variantsCheckedAgainstCC0Edition.length, 34);
  assert.ok(meta.thirukkural.sources.length >= 4);

  assert.equal(aathichudi.invocation.length, 2);
  assert.equal(aathichudi.verses.length, 109);
  assert.equal(meta.aathichudi.validation.exactAfterWhitespacePunctuationNormalization, 57);
  assert.equal(meta.aathichudi.validation.variantNumbers.length, 52);
  assert.ok(meta.aathichudi.sources.length >= 2);

  // Verify Kural #1 and #1330 and chapter 1
  const k1 = getThirukkuralVerse(1);
  assert.equal(k1.chapter.number, 1);
  assert.equal(k1.verse.hasVariantNote, false);
  const k27 = getThirukkuralVerse(27);
  assert.equal(k27.verse.hasVariantNote, true);
  const ch1 = getThirukkuralChapter(1);
  assert.equal(ch1.verses.length, 10);
  const k1330 = getThirukkuralVerse(1330);
  assert.equal(k1330.chapter.number, 133);

  // Aathichudi #1 has variant note in pinned JSON
  assert.equal(aathichudi.verses[0].number, 1);
  assert.equal(aathichudi.verses[0].hasVariantNote, true);
});

test('Tamil normalization and search across phrase, number, chapter, and invocation', () => {
  assert.equal(normalizeTamil('  அகர\u200c முதல, எழுத்தெல்லாம்.  '), 'அகர முதல எழுத்தெல்லாம்');

  const phraseHit = searchLibrary('அகர, முதல.');
  assert.ok(phraseHit.thirukkural.some((h) => h.verse.number === 1 && h.matchType === 'text'));

  const numHit = searchLibrary('1');
  assert.equal(numHit.thirukkural[0].verse.number, 1);
  assert.equal(numHit.thirukkural[0].matchType, 'number');
  assert.equal(numHit.aathichudi[0].verse.number, 1);

  const chapterHit = searchLibrary('கடவுள் வாழ்த்து', 'thirukkural');
  assert.equal(chapterHit.thirukkural.length, 10);
  assert.equal(chapterHit.aathichudi.length, 0);

  const invHit = searchLibrary('ஆத்தி சூடி', 'aathichudi');
  assert.ok(invHit.aathichudi.some((h) => h.matchType === 'invocation'));

  const empty = searchLibrary('   ');
  assert.equal(empty.totalMatches, 0);
});

test('deterministic daily Kural matches Python formula across dates', () => {
  const epoch = getDailyKural('1970-01-01');
  assert.equal(epoch.verse.number, 1);

  const d1 = getDailyKural('2026-12-25');
  const d2 = getDailyKural('2026-12-25');
  assert.deepEqual(d1, d2);
  assert.ok(d1.verse.number >= 1 && d1.verse.number <= 1330);

  // Day after 1330 days wraps cleanly back to Kural #1
  const wrap = getDailyKural('1973-08-23'); // 1970-01-01 + 1330 days
  assert.equal(wrap.verse.number, 1);

  assert.throws(() => getDailyKural('2026-02-30'), RangeError);
  assert.match(formatKuralPlainText(d1.verse, d1.chapter), /திருக்குறள்/);
  assert.match(formatAathichudiPlainText(getAathichudiData().verses[0]), /ஆத்திச்சூடி 1/);
});
