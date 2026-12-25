import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Search,
  Share2,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  LibraryLocalState,
  LibraryWorkId,
  formatAathichudiPlainText,
  formatKuralPlainText,
  getAathichudiData,
  getAathichudiVerse,
  getDailyKural,
  getLibraryMeta,
  getThirukkuralChapter,
  getThirukkuralChapters,
  getThirukkuralVerse,
  getTodayLocalIso,
  loadLibraryState,
  saveLibraryState,
  searchLibrary,
} from './library';

const FONT_SIZE_STEPS = [0.9, 1, 1.15, 1.3, 1.45] as const;
const FONT_CLASS_MAP: Record<number, string> = {
  0.9: 'text-sm sm:text-base leading-relaxed',
  1: 'text-base sm:text-lg leading-relaxed',
  1.15: 'text-lg sm:text-xl leading-relaxed',
  1.3: 'text-xl sm:text-2xl leading-relaxed',
  1.45: 'text-2xl sm:text-3xl leading-relaxed',
};

const PAAL_FILTERS = ['அனைத்தும்', 'அறத்துப்பால்', 'பொருட்பால்', 'காமத்துப்பால்'] as const;

export default function LibraryView() {
  const meta = useMemo(() => getLibraryMeta(), []);
  const chapters = useMemo(() => getThirukkuralChapters(), []);
  const aathichudi = useMemo(() => getAathichudiData(), []);
  const todayIso = useMemo(() => getTodayLocalIso(), []);
  const dailyKural = useMemo(() => getDailyKural(todayIso), [todayIso]);

  const [prefs, setPrefs] = useState<LibraryLocalState>(() => loadLibraryState());
  const [section, setSection] = useState<'thirukkural' | 'aathichudi' | 'bookmarks'>('thirukkural');
  const [paalFilter, setPaalFilter] = useState<(typeof PAAL_FILTERS)[number]>('அனைத்தும்');
  const [activeChapter, setActiveChapter] = useState<number>(1);
  const [selectedKuralNum, setSelectedKuralNum] = useState<number>(1);
  const [selectedAathiNum, setSelectedAathiNum] = useState<number>(1);
  const [query, setQuery] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');
  const [tamilVoice, setTamilVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Persist private on-device bookmarks / last-read / font size only
  useEffect(() => {
    saveLibraryState(prefs);
  }, [prefs]);

  // Detect optional built-in Tamil speechSynthesis voice (never fake audio)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const updateVoices = () => {
      const voices = synth.getVoices();
      const found =
        voices.find((v) => v.lang.toLowerCase().startsWith('ta-in')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ta')) ||
        null;
      setTamilVoice(found);
    };
    updateVoices();
    synth.addEventListener?.('voiceschanged', updateVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', updateVoices);
      synth.cancel();
    };
  }, []);

  const filteredChapters = useMemo(
    () =>
      paalFilter === 'அனைத்தும்' ? chapters : chapters.filter((c) => c.paal === paalFilter),
    [chapters, paalFilter],
  );

  const chapterData = useMemo(() => getThirukkuralChapter(activeChapter), [activeChapter]);
  const selectedKuralData = useMemo(() => getThirukkuralVerse(selectedKuralNum), [selectedKuralNum]);
  const selectedAathiVerse = useMemo(() => getAathichudiVerse(selectedAathiNum), [selectedAathiNum]);

  const searchResults = useMemo(() => {
    if (!query.trim()) return null;
    return searchLibrary(query, 'all', 60);
  }, [query]);

  const fontStepIndex = useMemo(() => {
    const idx = FONT_SIZE_STEPS.findIndex((s) => Math.abs(s - prefs.fontScale) < 0.01);
    return idx >= 0 ? idx : 1;
  }, [prefs.fontScale]);

  const readerTextClass = FONT_CLASS_MAP[FONT_SIZE_STEPS[fontStepIndex]] ?? FONT_CLASS_MAP[1];

  const isBookmarked = (work: LibraryWorkId, num: number) =>
    prefs.bookmarks.some((b) => b.work === work && b.number === num);

  const toggleBookmark = (work: LibraryWorkId, num: number) => {
    setPrefs((prev) => {
      const exists = prev.bookmarks.some((b) => b.work === work && b.number === num);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((b) => !(b.work === work && b.number === num))
          : [{ work, number: num, savedAt: new Date().toISOString() }, ...prev.bookmarks],
      };
    });
  };

  const openKural = (num: number) => {
    const safe = Math.max(1, Math.min(1330, num));
    const entry = getThirukkuralVerse(safe);
    setSelectedKuralNum(safe);
    setActiveChapter(entry.chapter.number);
    setSection('thirukkural');
    setPrefs((prev) => ({
      ...prev,
      lastRead: { work: 'thirukkural', number: safe, chapterNumber: entry.chapter.number },
    }));
  };

  const openAathichudi = (num: number) => {
    const safe = Math.max(1, Math.min(109, num));
    setSelectedAathiNum(safe);
    setSection('aathichudi');
    setPrefs((prev) => ({
      ...prev,
      lastRead: { work: 'aathichudi', number: safe },
    }));
  };

  const copyPlainText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback(`${label} நகலெடுக்கப்பட்டது.`);
    } catch {
      setCopyFeedback('நகலெடுக்க முடியவில்லை.');
    }
    setTimeout(() => setCopyFeedback(''), 2500);
  };

  const sharePlainText = async (title: string, text: string) => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    await copyPlainText(text, title);
  };

  const speakTamil = (text: string) => {
    if (!tamilVoice || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (isSpeaking) {
      synth.cancel();
      setIsSpeaking(false);
      return;
    }
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.voice = tamilVoice;
    utter.lang = tamilVoice.lang;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    synth.speak(utter);
  };

  const adjustFont = (delta: number) => {
    const nextIdx = Math.max(0, Math.min(FONT_SIZE_STEPS.length - 1, fontStepIndex + delta));
    setPrefs((prev) => ({ ...prev, fontScale: FONT_SIZE_STEPS[nextIdx] }));
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3 py-5 sm:px-4">
      {/* Header & Search */}
      <section
        aria-labelledby="library-heading"
        className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1
              id="library-heading"
              className="flex items-center gap-2 font-tamil text-xl font-bold text-[#254c42] sm:text-2xl"
            >
              <BookOpen className="h-5 w-5 shrink-0" />
              <span>தமிழ் நூலகம்</span>
            </h1>
            <p className="mt-1 font-tamil text-xs text-stone-700 sm:text-sm">
              திருக்குறள் (1,330 குறள்கள் · 133 அதிகாரங்கள்) & ஆத்திச்சூடி (109 வரிகள்) — மூலப் பாடல்கள் மட்டும்
            </p>
          </div>

          {/* Font Size Controls */}
          <div className="flex items-center gap-1 rounded-xl border border-stone-300 bg-[#FDF7E3] p-1">
            <span className="px-1.5 font-tamil text-xs text-stone-700">எழுத்து:</span>
            <button
              type="button"
              aria-label="எழுத்து அளவை குறை"
              disabled={fontStepIndex === 0}
              onClick={() => adjustFont(-1)}
              className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold text-stone-900 disabled:opacity-40"
            >
              A−
            </button>
            <button
              type="button"
              aria-label="எழுத்து அளவை பெரிதாக்கு"
              disabled={fontStepIndex === FONT_SIZE_STEPS.length - 1}
              onClick={() => adjustFont(1)}
              className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold text-stone-900 disabled:opacity-40"
            >
              A+
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={section === 'thirukkural'}
            onClick={() => setSection('thirukkural')}
            className={`rounded-lg px-3.5 py-2 font-tamil text-xs font-semibold ${
              section === 'thirukkural'
                ? 'bg-[#254c42] text-white'
                : 'border border-stone-300 bg-white text-stone-800 hover:bg-amber-50'
            }`}
          >
            திருக்குறள் (1330)
          </button>
          <button
            type="button"
            aria-pressed={section === 'aathichudi'}
            onClick={() => setSection('aathichudi')}
            className={`rounded-lg px-3.5 py-2 font-tamil text-xs font-semibold ${
              section === 'aathichudi'
                ? 'bg-[#254c42] text-white'
                : 'border border-stone-300 bg-white text-stone-800 hover:bg-amber-50'
            }`}
          >
            ஆத்திச்சூடி (109)
          </button>
          <button
            type="button"
            aria-pressed={section === 'bookmarks'}
            onClick={() => setSection('bookmarks')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-tamil text-xs font-semibold ${
              section === 'bookmarks'
                ? 'bg-[#254c42] text-white'
                : 'border border-stone-300 bg-white text-stone-800 hover:bg-amber-50'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>புத்தகக்குறிகள் ({prefs.bookmarks.length})</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="mt-4">
          <label htmlFor="lib-search" className="mb-1 block font-tamil text-xs font-semibold text-stone-800">
            சொல் / எண் / அதிகாரத் தேடல் (தமிழ் மூலப் பாடலில்)
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-500" />
            <input
              id="lib-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="உதாரணம்: அகர, அன்பு, அறம், 1, 1330..."
              className="w-full rounded-xl border border-stone-300 bg-white py-2 pl-9 pr-3 font-tamil text-sm text-stone-900 focus:border-[#254c42] focus:outline-none focus:ring-2 focus:ring-[#254c42]/20"
            />
          </div>
          {copyFeedback && (
            <p role="status" className="mt-2 flex items-center gap-1 font-tamil text-xs font-semibold text-emerald-800">
              <Check className="h-3.5 w-3.5" />
              {copyFeedback}
            </p>
          )}
        </div>
      </section>

      {/* Search Results */}
      {searchResults && (
        <section
          aria-labelledby="lib-search-heading"
          className="rounded-2xl border border-amber-300 bg-[#FFFDF6] p-4 shadow-sm sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="lib-search-heading" className="font-tamil text-base font-bold text-[#254c42]">
              தேடல் முடிவுகள்: {searchResults.totalMatches}
            </h2>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-tamil text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              தேடலை அழி
            </button>
          </div>
          {searchResults.totalMatches === 0 ? (
            <p className="font-tamil text-sm text-stone-600">பொருந்தும் வரிகள் கிடைக்கவில்லை.</p>
          ) : (
            <div className="space-y-2">
              {searchResults.thirukkural.map((hit) => (
                <div
                  key={`tk-${hit.verse.number}-${hit.matchType}`}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-stone-200 bg-[#FDF7E3]/50 p-3"
                >
                  <div>
                    <div className="font-tamil text-xs font-semibold text-amber-800">
                      திருக்குறள் {hit.verse.number} · {hit.chapter.title} ({hit.chapter.paal})
                    </div>
                    <p className={`mt-1 font-tamil text-stone-900 ${readerTextClass}`}>
                      {hit.verse.line1}
                      <br />
                      {hit.verse.line2}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openKural(hit.verse.number)}
                    className="rounded-lg bg-[#254c42] px-3 py-1.5 font-tamil text-xs font-semibold text-white"
                  >
                    வாசிக்க
                  </button>
                </div>
              ))}
              {searchResults.aathichudi.map((hit) => (
                <div
                  key={`ac-${hit.verse.number}-${hit.matchType}`}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-stone-200 bg-[#FDF7E3]/50 p-3"
                >
                  <div>
                    <div className="font-tamil text-xs font-semibold text-amber-800">
                      {hit.verse.number === 0
                        ? 'ஆத்திச்சூடி · காப்பு'
                        : `ஆத்திச்சூடி ${hit.verse.number}`}
                    </div>
                    <p className={`mt-1 font-tamil text-stone-900 ${readerTextClass}`}>
                      {hit.verse.text}
                    </p>
                  </div>
                  {hit.verse.number > 0 && (
                    <button
                      type="button"
                      onClick={() => openAathichudi(hit.verse.number)}
                      className="rounded-lg bg-[#254c42] px-3 py-1.5 font-tamil text-xs font-semibold text-white"
                    >
                      வாசிக்க
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Daily Kural Card */}
      <section
        aria-labelledby="daily-kural-heading"
        className="rounded-2xl border border-[#254c42]/30 bg-[#F4ECD3]/70 p-4 shadow-sm sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="daily-kural-heading" className="font-tamil text-sm font-bold text-[#254c42]">
            இன்றைய குறள் ({dailyKural.isoDate}) · குறள் {dailyKural.verse.number}
          </h2>
          <span className="font-tamil text-xs text-stone-700">
            {dailyKural.chapter.title} · {dailyKural.chapter.paal}
          </span>
        </div>
        <p className={`mt-2 font-tamil font-semibold text-stone-900 ${readerTextClass}`}>
          {dailyKural.verse.line1}
          <br />
          {dailyKural.verse.line2}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openKural(dailyKural.verse.number)}
            className="rounded-lg bg-[#254c42] px-3 py-1.5 font-tamil text-xs font-semibold text-white"
          >
            அதிகாரத்தில் திற
          </button>
          <button
            type="button"
            onClick={() =>
              copyPlainText(
                formatKuralPlainText(dailyKural.verse, dailyKural.chapter),
                `குறள் ${dailyKural.verse.number}`,
              )
            }
            className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-tamil text-xs font-semibold text-stone-800"
          >
            <Copy className="h-3.5 w-3.5" />
            நகலெடு
          </button>
          <button
            type="button"
            aria-pressed={isBookmarked('thirukkural', dailyKural.verse.number)}
            onClick={() => toggleBookmark('thirukkural', dailyKural.verse.number)}
            className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-tamil text-xs font-semibold text-stone-800"
          >
            <Bookmark className="h-3.5 w-3.5" />
            {isBookmarked('thirukkural', dailyKural.verse.number) ? 'சேமிக்கப்பட்டது' : 'புத்தகக்குறி'}
          </button>
        </div>
      </section>

      {/* Main Reader Section */}
      {section === 'thirukkural' && (
        <div className="grid gap-5 lg:grid-cols-[290px_1fr]">
          {/* Chapter List */}
          <section
            aria-labelledby="tk-chapters-heading"
            className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm"
          >
            <h2 id="tk-chapters-heading" className="font-tamil text-sm font-bold text-[#254c42]">
              அதிகாரங்கள் ({filteredChapters.length})
            </h2>
            <div className="mt-2 flex flex-wrap gap-1">
              {PAAL_FILTERS.map((paal) => (
                <button
                  key={paal}
                  type="button"
                  aria-pressed={paalFilter === paal}
                  onClick={() => setPaalFilter(paal)}
                  className={`rounded-md px-2 py-1 font-tamil text-[11px] font-semibold ${
                    paalFilter === paal
                      ? 'bg-amber-600 text-white'
                      : 'border border-stone-300 bg-white text-stone-700'
                  }`}
                >
                  {paal}
                </button>
              ))}
            </div>
            <div className="mt-3 max-h-[420px] space-y-1 overflow-y-auto pr-1">
              {filteredChapters.map((ch) => (
                <button
                  key={ch.number}
                  type="button"
                  aria-pressed={activeChapter === ch.number}
                  onClick={() => {
                    setActiveChapter(ch.number);
                    setSelectedKuralNum(ch.start);
                    setPrefs((prev) => ({
                      ...prev,
                      lastRead: { work: 'thirukkural', number: ch.start, chapterNumber: ch.number },
                    }));
                  }}
                  className={`w-full rounded-lg px-2.5 py-2 text-left font-tamil text-xs transition-colors ${
                    activeChapter === ch.number
                      ? 'bg-[#254c42] font-semibold text-white'
                      : 'hover:bg-amber-50 text-stone-800'
                  }`}
                >
                  <span className="font-sans font-semibold tabular-nums">{ch.number}.</span>{' '}
                  {ch.title}
                </button>
              ))}
            </div>
          </section>

          {/* Kural Reader & Chapter Verses */}
          <div className="space-y-4">
            <section
              aria-labelledby="tk-reader-heading"
              className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-tamil text-xs font-semibold text-amber-800">
                    {selectedKuralData.chapter.paal} · {selectedKuralData.chapter.iyal} · அதிகாரம்{' '}
                    {selectedKuralData.chapter.number}
                  </div>
                  <h2
                    id="tk-reader-heading"
                    className="mt-0.5 font-tamil text-lg font-bold text-[#254c42]"
                  >
                    குறள் {selectedKuralData.verse.number} — {selectedKuralData.chapter.title}
                  </h2>
                </div>
                {selectedKuralData.verse.hasVariantNote && (
                  <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 font-tamil text-[11px] font-semibold text-amber-900">
                    பாடபேதம் சரிபார்க்கப்பட்டது
                  </span>
                )}
              </div>

              <p className={`mt-4 font-tamil font-semibold text-stone-950 ${readerTextClass}`}>
                {selectedKuralData.verse.line1}
                <br />
                {selectedKuralData.verse.line2}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={selectedKuralNum <= 1}
                  onClick={() => openKural(selectedKuralNum - 1)}
                  className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-tamil text-xs font-semibold text-stone-800 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  முந்தைய
                </button>
                <button
                  type="button"
                  disabled={selectedKuralNum >= 1330}
                  onClick={() => openKural(selectedKuralNum + 1)}
                  className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-tamil text-xs font-semibold text-stone-800 disabled:opacity-40"
                >
                  அடுத்த
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-pressed={isBookmarked('thirukkural', selectedKuralNum)}
                  onClick={() => toggleBookmark('thirukkural', selectedKuralNum)}
                  className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 font-tamil text-xs font-semibold ${
                    isBookmarked('thirukkural', selectedKuralNum)
                      ? 'border-[#254c42] bg-[#254c42] text-white'
                      : 'border-stone-300 bg-white text-stone-800'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  {isBookmarked('thirukkural', selectedKuralNum) ? 'சேமிக்கப்பட்டது' : 'சேமி'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyPlainText(
                      formatKuralPlainText(selectedKuralData.verse, selectedKuralData.chapter),
                      `குறள் ${selectedKuralNum}`,
                    )
                  }
                  className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-tamil text-xs font-semibold text-stone-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  நகலெடு
                </button>
                <button
                  type="button"
                  onClick={() =>
                    sharePlainText(
                      `திருக்குறள் ${selectedKuralNum}`,
                      formatKuralPlainText(selectedKuralData.verse, selectedKuralData.chapter),
                    )
                  }
                  className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-tamil text-xs font-semibold text-stone-800"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  {canShare ? 'பகிர்' : 'பகிர்வு நகல்'}
                </button>
                {tamilVoice && (
                  <button
                    type="button"
                    aria-pressed={isSpeaking}
                    onClick={() =>
                      speakTamil(
                        `${selectedKuralData.verse.line1} ${selectedKuralData.verse.line2}`,
                      )
                    }
                    className="flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-tamil text-xs font-semibold text-emerald-900"
                  >
                    {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                    {isSpeaking ? 'நிறுத்து' : 'வாசித்துக் கேள்'}
                  </button>
                )}
              </div>
            </section>

            {/* Full 10 verses of current chapter */}
            <section
              aria-labelledby="tk-chapter-verses-heading"
              className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 id="tk-chapter-verses-heading" className="font-tamil text-sm font-bold text-[#254c42]">
                  அதிகாரம் {chapterData.chapter.number}: {chapterData.chapter.title} ({chapterData.chapter.start}–{chapterData.chapter.end})
                </h3>
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={activeChapter <= 1}
                    onClick={() => openKural(getThirukkuralChapter(activeChapter - 1).chapter.start)}
                    className="rounded border border-stone-300 bg-white px-2 py-1 font-tamil text-[11px] font-semibold disabled:opacity-40"
                  >
                    முன் அதிகாரம்
                  </button>
                  <button
                    type="button"
                    disabled={activeChapter >= 133}
                    onClick={() => openKural(getThirukkuralChapter(activeChapter + 1).chapter.start)}
                    className="rounded border border-stone-300 bg-white px-2 py-1 font-tamil text-[11px] font-semibold disabled:opacity-40"
                  >
                    அடுத்த அதிகாரம்
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {chapterData.verses.map((v) => (
                  <button
                    key={v.number}
                    type="button"
                    onClick={() => openKural(v.number)}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      v.number === selectedKuralNum
                        ? 'border-[#254c42] bg-emerald-50/70'
                        : 'border-stone-200 bg-[#FDF7E3]/40 hover:bg-amber-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-tamil text-xs font-bold text-[#254c42]">
                        குறள் {v.number}
                      </span>
                      {v.hasVariantNote && (
                        <span className="font-tamil text-[10px] text-amber-800">பாடபேதக் குறிப்பு</span>
                      )}
                    </div>
                    <p className="mt-1 font-tamil text-sm text-stone-900">
                      {v.line1}
                      <br />
                      {v.line2}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {section === 'aathichudi' && (
        <div className="space-y-4">
          {/* Invocation + Focused Reader */}
          <section
            aria-labelledby="ac-reader-heading"
            className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm sm:p-6"
          >
            <div className="mb-4 rounded-xl border border-amber-200 bg-[#FDF7E3] p-3">
              <div className="font-tamil text-xs font-bold text-amber-900">காப்பு (கடவுள் வாழ்த்து)</div>
              <p className="mt-1 font-tamil text-sm text-stone-900">
                {aathichudi.invocation[0]}
                <br />
                {aathichudi.invocation[1]}
              </p>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 id="ac-reader-heading" className="font-tamil text-lg font-bold text-[#254c42]">
                ஆத்திச்சூடி {selectedAathiVerse.number} / 109
              </h2>
              {selectedAathiVerse.hasVariantNote && (
                <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 font-tamil text-[11px] font-semibold text-amber-900">
                  எழுத்து/புணர்ச்சி பாடபேதம் உள்ளது
                </span>
              )}
            </div>
            <p className={`mt-3 font-tamil font-semibold text-stone-950 ${readerTextClass}`}>
              {selectedAathiVerse.text}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={selectedAathiNum <= 1}
                onClick={() => openAathichudi(selectedAathiNum - 1)}
                className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-tamil text-xs font-semibold text-stone-800 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                முந்தைய
              </button>
              <button
                type="button"
                disabled={selectedAathiNum >= 109}
                onClick={() => openAathichudi(selectedAathiNum + 1)}
                className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-tamil text-xs font-semibold text-stone-800 disabled:opacity-40"
              >
                அடுத்த
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-pressed={isBookmarked('aathichudi', selectedAathiNum)}
                onClick={() => toggleBookmark('aathichudi', selectedAathiNum)}
                className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 font-tamil text-xs font-semibold ${
                  isBookmarked('aathichudi', selectedAathiNum)
                    ? 'border-[#254c42] bg-[#254c42] text-white'
                    : 'border-stone-300 bg-white text-stone-800'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {isBookmarked('aathichudi', selectedAathiNum) ? 'சேமிக்கப்பட்டது' : 'சேமி'}
              </button>
              <button
                type="button"
                onClick={() =>
                  copyPlainText(
                    formatAathichudiPlainText(selectedAathiVerse),
                    `ஆத்திச்சூடி ${selectedAathiNum}`,
                  )
                }
                className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-tamil text-xs font-semibold text-stone-800"
              >
                <Copy className="h-3.5 w-3.5" />
                நகலெடு
              </button>
              {tamilVoice && (
                <button
                  type="button"
                  aria-pressed={isSpeaking}
                  onClick={() => speakTamil(selectedAathiVerse.text)}
                  className="flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-tamil text-xs font-semibold text-emerald-900"
                >
                  {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  {isSpeaking ? 'நிறுத்து' : 'வாசித்துக் கேள்'}
                </button>
              )}
            </div>
          </section>

          <section
            aria-labelledby="ac-list-heading"
            className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm"
          >
            <h3 id="ac-list-heading" className="mb-3 font-tamil text-sm font-bold text-[#254c42]">
              முழுப் பட்டியல் (109 வரிகள்)
            </h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {aathichudi.verses.map((v) => (
                <button
                  key={v.number}
                  type="button"
                  onClick={() => openAathichudi(v.number)}
                  className={`rounded-xl border px-3 py-2 text-left font-tamil text-xs transition-colors sm:text-sm ${
                    v.number === selectedAathiNum
                      ? 'border-[#254c42] bg-emerald-50 font-semibold text-stone-950'
                      : 'border-stone-200 bg-[#FDF7E3]/40 text-stone-800 hover:bg-amber-50'
                  }`}
                >
                  <span className="mr-1.5 font-sans text-xs font-bold text-[#254c42] tabular-nums">
                    {v.number}.
                  </span>
                  {v.text}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {section === 'bookmarks' && (
        <section
          aria-labelledby="lib-bookmarks-heading"
          className="space-y-4 rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm sm:p-6"
        >
          <div>
            <h2 id="lib-bookmarks-heading" className="font-tamil text-lg font-bold text-[#254c42]">
              புத்தகக்குறிகள் & கடைசியாகப் படித்தது
            </h2>
            <p className="mt-0.5 font-tamil text-xs text-stone-600">
              இவை உங்கள் சாதனத்தின் localStorage-இல் மட்டும் தனியாகச் சேமிக்கப்படுகின்றன (வெளியே அனுப்பப்படுவதில்லை).
            </p>
          </div>

          {prefs.lastRead && (
            <div className="rounded-xl border border-amber-300 bg-[#FDF7E3] p-3">
              <div className="font-tamil text-xs font-bold text-amber-900">கடைசியாகப் படித்தது</div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <span className="font-tamil text-sm font-semibold text-stone-900">
                  {prefs.lastRead.work === 'thirukkural'
                    ? `திருக்குறள் ${prefs.lastRead.number}`
                    : `ஆத்திச்சூடி ${prefs.lastRead.number}`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    prefs.lastRead!.work === 'thirukkural'
                      ? openKural(prefs.lastRead!.number)
                      : openAathichudi(prefs.lastRead!.number)
                  }
                  className="rounded-lg bg-[#254c42] px-3 py-1 font-tamil text-xs font-semibold text-white"
                >
                  தொடர்ந்து படி
                </button>
              </div>
            </div>
          )}

          {prefs.bookmarks.length === 0 ? (
            <p className="font-tamil text-sm text-stone-600">
              இதுவரை புத்தகக்குறிகள் சேமிக்கப்படவில்லை. குறள் அல்லது ஆத்திச்சூடி வரியில் “சேமி” என்பதை அழுத்தவும்.
            </p>
          ) : (
            <div className="space-y-2">
              {prefs.bookmarks.map((bm) => {
                if (bm.work === 'thirukkural') {
                  const data = getThirukkuralVerse(bm.number);
                  return (
                    <div
                      key={`bm-tk-${bm.number}`}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-stone-200 bg-[#FDF7E3]/50 p-3"
                    >
                      <div>
                        <div className="font-tamil text-xs font-bold text-[#254c42]">
                          திருக்குறள் {bm.number} · {data.chapter.title}
                        </div>
                        <p className="mt-1 font-tamil text-sm text-stone-900">
                          {data.verse.line1}
                          <br />
                          {data.verse.line2}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openKural(bm.number)}
                          className="rounded-lg bg-[#254c42] px-2.5 py-1 font-tamil text-xs font-semibold text-white"
                        >
                          திற
                        </button>
                        <button
                          type="button"
                          aria-label={`திருக்குறள் ${bm.number} புத்தகக்குறியை நீக்கு`}
                          onClick={() => toggleBookmark('thirukkural', bm.number)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-800"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }
                const verse = getAathichudiVerse(bm.number);
                return (
                  <div
                    key={`bm-ac-${bm.number}`}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-stone-200 bg-[#FDF7E3]/50 p-3"
                  >
                    <div>
                      <div className="font-tamil text-xs font-bold text-[#254c42]">
                        ஆத்திச்சூடி {bm.number}
                      </div>
                      <p className="mt-1 font-tamil text-sm text-stone-900">{verse.text}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openAathichudi(bm.number)}
                        className="rounded-lg bg-[#254c42] px-2.5 py-1 font-tamil text-xs font-semibold text-white"
                      >
                        திற
                      </button>
                      <button
                        type="button"
                        aria-label={`ஆத்திச்சூடி ${bm.number} புத்தகக்குறியை நீக்கு`}
                        onClick={() => toggleBookmark('aathichudi', bm.number)}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Sources & Validation Credits */}
      <section
        aria-labelledby="lib-sources-heading"
        className="space-y-3 rounded-2xl border border-stone-300 bg-[#FDF7E3] p-4 font-tamil text-xs text-stone-700"
      >
        <h2 id="lib-sources-heading" className="text-sm font-bold text-stone-900">
          ஆதாரங்களும் பாடபேதக் குறிப்புகளும்
        </h2>
        <p>
          <strong>உரிமை:</strong> பொதுக் களத்திலுள்ள (public domain) மூலத் தமிழ் பாடல்கள் மட்டுமே. நவீன
          உரைகள், மொழிபெயர்ப்புகள், அல்லது ஒலிப்பதிவுகள் எதுவும் இதில் சேர்க்கப்படவில்லை.
        </p>
        <div>
          <div className="font-bold text-stone-900">
            திருக்குறள் ({meta.thirukkural.validation.total} குறள்கள் · {meta.thirukkural.validation.chapters} அதிகாரங்கள்)
          </div>
          <p className="mt-0.5">
            இரண்டாம் படியெடுப்புடன் சீரான ஒற்றுமை: {meta.thirukkural.validation.normalizedTranscriptionAgreement}/1330 ·
            CC0 பதிப்புடன் சரிபார்க்கப்பட்ட பாடபேதக் குறள்கள்: {meta.thirukkural.validation.variantsCheckedAgainstCC0Edition.length}
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {meta.thirukkural.sources.map((src) => (
              <li key={src.url}>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#254c42]"
                >
                  {src.url}
                </a>{' '}
                — {src.note}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="font-bold text-stone-900">
            ஆத்திச்சூடி ({meta.aathichudi.validation.numberedVerses} வரிகள் + 2 வரி காப்பு)
          </div>
          <p className="mt-0.5">
            இரண்டாம் ஆதாரத்துடன் முழு ஒற்றுமை (இடைவெளி/நிறுத்தக்குறி நீக்கியபின்):{' '}
            {meta.aathichudi.validation.exactAfterWhitespacePunctuationNormalization}/109 ·
            எழுத்து/புணர்ச்சி பாடபேத வரிகள்: {meta.aathichudi.validation.variantNumbers.length}
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {meta.aathichudi.sources.map((src) => (
              <li key={src.url}>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#254c42]"
                >
                  {src.url}
                </a>{' '}
                — {src.note}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
