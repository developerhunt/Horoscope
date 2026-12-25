import thirukkuralRaw from '../../backend/tamil_library/data/thirukkural.json';
import aathichudiRaw from '../../backend/tamil_library/data/aathichudi.json';

export type LibraryWorkId = 'thirukkural' | 'aathichudi';
export type LibrarySearchScope = 'all' | LibraryWorkId;

export interface SourceCredit {
  url: string;
  revision?: string;
  blob?: string;
  note: string;
}

export interface KuralChapter {
  number: number;
  title: string;
  paal: string;
  iyal: string;
  start: number;
  end: number;
}

export interface KuralVerse {
  number: number;
  chapterNumber: number;
  line1: string;
  line2: string;
  hasVariantNote?: boolean;
}

export interface AathichudiVerse {
  number: number;
  text: string;
  hasVariantNote?: boolean;
}

export interface ThirukkuralDataset {
  schemaVersion: number;
  work: { id: string; title: string; author: string; rights: string };
  sources: SourceCredit[];
  validation: {
    total: number;
    chapters: number;
    normalizedTranscriptionAgreement: number;
    variantsCheckedAgainstCC0Edition: number[];
  };
  chapters: KuralChapter[];
  verses: KuralVerse[];
}

export interface AathichudiDataset {
  schemaVersion: number;
  work: { id: string; title: string; author: string; rights: string };
  sources: SourceCredit[];
  validation: {
    numberedVerses: number;
    secondSourceCount: number;
    exactAfterWhitespacePunctuationNormalization: number;
    variantNumbers: number[];
  };
  invocation: string[];
  verses: AathichudiVerse[];
}

export interface LibrarySearchHitKural {
  matchType: 'number' | 'chapter' | 'text';
  verse: KuralVerse;
  chapter: KuralChapter;
}

export interface LibrarySearchHitAathichudi {
  matchType: 'number' | 'invocation' | 'text';
  verse: AathichudiVerse;
}

export interface LibrarySearchResult {
  query: string;
  normalizedQuery: string;
  totalMatches: number;
  thirukkural: LibrarySearchHitKural[];
  aathichudi: LibrarySearchHitAathichudi[];
}

export interface LibraryBookmark {
  work: LibraryWorkId;
  number: number;
  savedAt: string;
}

export interface LibraryLocalState {
  bookmarks: LibraryBookmark[];
  lastRead: { work: LibraryWorkId; number: number; chapterNumber?: number } | null;
  fontScale: number;
}

const TK = thirukkuralRaw as ThirukkuralDataset;
const AC = aathichudiRaw as AathichudiDataset;

const ZERO_WIDTH_RE = /[\u200b\u200c\u200d\ufeff]/g;
const PUNCT_RE = /[.,;:!?'"“”‘’()\[\]{}\-–—/\\|]+/g;
const SPACE_RE = /\s+/g;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;
const STORAGE_KEY = 'tamil_library_prefs_v1';

const CHAPTER_MAP = new Map<number, KuralChapter>(TK.chapters.map((c) => [c.number, c]));
const KURAL_MAP = new Map<number, KuralVerse>(TK.verses.map((v) => [v.number, v]));
const TK_VARIANTS = new Set<number>(TK.validation.variantsCheckedAgainstCC0Edition);
const AC_VARIANTS = new Set<number>(AC.validation.variantNumbers);

export function normalizeTamil(text: string): string {
  return (text || '')
    .normalize('NFC')
    .replace(ZERO_WIDTH_RE, '')
    .replace(PUNCT_RE, ' ')
    .replace(SPACE_RE, ' ')
    .trim()
    .toLowerCase();
}

export function getLibraryMeta() {
  return {
    thirukkural: {
      schemaVersion: TK.schemaVersion,
      work: TK.work,
      sources: TK.sources,
      validation: TK.validation,
    },
    aathichudi: {
      schemaVersion: AC.schemaVersion,
      work: AC.work,
      sources: AC.sources,
      validation: AC.validation,
    },
  };
}

export function getThirukkuralChapters(): KuralChapter[] {
  return TK.chapters;
}

export function getThirukkuralChapter(chapterNumber: number): {
  chapter: KuralChapter;
  verses: KuralVerse[];
} {
  const chapter = CHAPTER_MAP.get(chapterNumber);
  if (!chapter) {
    throw new RangeError('Chapter number must be between 1 and 133.');
  }
  const verses = TK.verses
    .filter((v) => v.chapterNumber === chapterNumber)
    .map((v) => ({ ...v, hasVariantNote: TK_VARIANTS.has(v.number) }));
  return { chapter, verses };
}

export function getThirukkuralVerse(number: number): {
  verse: KuralVerse;
  chapter: KuralChapter;
} {
  const verse = KURAL_MAP.get(number);
  if (!verse) {
    throw new RangeError('Kural number must be between 1 and 1330.');
  }
  const chapter = CHAPTER_MAP.get(verse.chapterNumber)!;
  return {
    verse: { ...verse, hasVariantNote: TK_VARIANTS.has(number) },
    chapter,
  };
}

export function getAathichudiData() {
  return {
    schemaVersion: AC.schemaVersion,
    work: AC.work,
    sources: AC.sources,
    validation: AC.validation,
    invocation: AC.invocation,
    verses: AC.verses.map((v) => ({ ...v, hasVariantNote: AC_VARIANTS.has(v.number) })),
  };
}

export function getAathichudiVerse(number: number): AathichudiVerse {
  const v = AC.verses.find((row) => row.number === number);
  if (!v) {
    throw new RangeError('Aathichudi verse number must be between 1 and 109.');
  }
  return { ...v, hasVariantNote: AC_VARIANTS.has(number) };
}

export function getDailyKural(isoDate: string): {
  isoDate: string;
  verse: KuralVerse;
  chapter: KuralChapter;
} {
  const m = ISO_DATE_RE.exec((isoDate || '').trim());
  if (!m) {
    throw new RangeError('date must be formatted as YYYY-MM-DD.');
  }
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const utc = Date.UTC(y, mo - 1, d);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    throw new RangeError('Invalid calendar date.');
  }
  const daysSinceEpoch = Math.floor(utc / MS_PER_DAY);
  const total = TK.verses.length;
  const index = ((daysSinceEpoch % total) + total) % total;
  const verse = TK.verses[index];
  const chapter = CHAPTER_MAP.get(verse.chapterNumber)!;
  return {
    isoDate: `${m[1]}-${m[2]}-${m[3]}`,
    verse: { ...verse, hasVariantNote: TK_VARIANTS.has(verse.number) },
    chapter,
  };
}

export function searchLibrary(
  query: string,
  work: LibrarySearchScope = 'all',
  limit = 50,
): LibrarySearchResult {
  const capped = Math.max(1, Math.min(Math.trunc(limit), 200));
  const nq = normalizeTamil(query);
  if (!nq) {
    return {
      query,
      normalizedQuery: '',
      totalMatches: 0,
      thirukkural: [],
      aathichudi: [],
    };
  }

  const isNum = /^\d+$/.test(nq);
  const numVal = isNum ? Number(nq) : null;
  const tkHits: LibrarySearchHitKural[] = [];
  const acHits: LibrarySearchHitAathichudi[] = [];

  if (work === 'all' || work === 'thirukkural') {
    if (isNum && numVal !== null) {
      const exact = KURAL_MAP.get(numVal);
      if (exact) {
        tkHits.push({
          matchType: 'number',
          verse: { ...exact, hasVariantNote: TK_VARIANTS.has(exact.number) },
          chapter: CHAPTER_MAP.get(exact.chapterNumber)!,
        });
      }
      const chMatch = CHAPTER_MAP.get(numVal);
      if (chMatch && tkHits.length < capped) {
        for (const v of TK.verses) {
          if (v.chapterNumber === numVal && v.number !== numVal) {
            tkHits.push({
              matchType: 'chapter',
              verse: { ...v, hasVariantNote: TK_VARIANTS.has(v.number) },
              chapter: chMatch,
            });
            if (tkHits.length >= capped) break;
          }
        }
      }
    } else {
      for (const v of TK.verses) {
        const ch = CHAPTER_MAP.get(v.chapterNumber)!;
        const textNorm = normalizeTamil(`${v.line1} ${v.line2}`);
        const chNorm = normalizeTamil(`${ch.title} ${ch.paal} ${ch.iyal}`);
        if (textNorm.includes(nq)) {
          tkHits.push({
            matchType: 'text',
            verse: { ...v, hasVariantNote: TK_VARIANTS.has(v.number) },
            chapter: ch,
          });
        } else if (chNorm.includes(nq)) {
          tkHits.push({
            matchType: 'chapter',
            verse: { ...v, hasVariantNote: TK_VARIANTS.has(v.number) },
            chapter: ch,
          });
        }
        if (tkHits.length >= capped) break;
      }
    }
  }

  if (work === 'all' || work === 'aathichudi') {
    if (isNum && numVal !== null) {
      const found = AC.verses.find((row) => row.number === numVal);
      if (found) {
        acHits.push({
          matchType: 'number',
          verse: { ...found, hasVariantNote: AC_VARIANTS.has(found.number) },
        });
      }
    } else {
      const invText = AC.invocation.join(' / ');
      if (normalizeTamil(invText).includes(nq)) {
        acHits.push({
          matchType: 'invocation',
          verse: { number: 0, text: invText, hasVariantNote: false },
        });
      }
      for (const v of AC.verses) {
        if (normalizeTamil(v.text).includes(nq)) {
          acHits.push({
            matchType: 'text',
            verse: { ...v, hasVariantNote: AC_VARIANTS.has(v.number) },
          });
          if (acHits.length >= capped) break;
        }
      }
    }
  }

  return {
    query,
    normalizedQuery: nq,
    totalMatches: tkHits.length + acHits.length,
    thirukkural: tkHits,
    aathichudi: acHits,
  };
}

export function formatKuralPlainText(verse: KuralVerse, chapter?: KuralChapter): string {
  const header = chapter
    ? `திருக்குறள் ${verse.number} (${chapter.title} · ${chapter.paal})`
    : `திருக்குறள் ${verse.number}`;
  return `${header}\n${verse.line1}\n${verse.line2}`;
}

export function formatAathichudiPlainText(verse: AathichudiVerse): string {
  return verse.number === 0
    ? `ஆத்திச்சூடி · காப்பு\n${verse.text}`
    : `ஆத்திச்சூடி ${verse.number}\n${verse.text}`;
}

export function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DEFAULT_STATE: LibraryLocalState = {
  bookmarks: [],
  lastRead: null,
  fontScale: 1,
};

export function loadLibraryState(): LibraryLocalState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_STATE;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<LibraryLocalState>;
    const bookmarks = Array.isArray(parsed.bookmarks)
      ? parsed.bookmarks.filter(
          (b): b is LibraryBookmark =>
            !!b &&
            (b.work === 'thirukkural' || b.work === 'aathichudi') &&
            Number.isInteger(b.number) &&
            b.number > 0,
        )
      : [];
    const fontScale =
      typeof parsed.fontScale === 'number' && parsed.fontScale >= 0.85 && parsed.fontScale <= 1.6
        ? parsed.fontScale
        : 1;
    const lastRead =
      parsed.lastRead &&
      (parsed.lastRead.work === 'thirukkural' || parsed.lastRead.work === 'aathichudi') &&
      Number.isInteger(parsed.lastRead.number) &&
      parsed.lastRead.number > 0
        ? parsed.lastRead
        : null;
    return { bookmarks, lastRead, fontScale };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveLibraryState(state: LibraryLocalState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy-mode errors safely.
  }
}
