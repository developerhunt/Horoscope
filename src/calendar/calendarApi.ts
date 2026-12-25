/**
 * Optional Python FastAPI client for /api/calendar/... with strict offline fallback.
 *
 * - Never sends birth data.
 * - Probes /api/calendar/meta ONCE per session (short timeout, verifies JSON + ephemerisReady).
 * - Caches month and day responses in memory so clicking dates inside a month avoids repeated calls.
 * - Static/offline deployments (GitHub Pages, Vite-only preview) silently use the verified TS engine.
 */

import type { HorizonMode, ObservanceBadge, SolarLunarTimes } from './solarLunar';
import type { GridDaySummary } from './observances';

export interface CalendarApiMeta {
  supportedRange: { min: string; max: string };
  yearJumpRange: { min: number; max: number };
  ephemerisReady: boolean;
  acceptsBirthData: false;
}

export interface CalendarApiDayResponse {
  date: string;
  method: 'drik' | 'vakya';
  engineSource: string;
  rise: number;
  set: number;
  next: number;
  horizonMode: HorizonMode;
  solarLunar: SolarLunarTimes;
  initial: number[];
  events: {
    at: number;
    index: number;
    label: string;
    localClock: string;
    sourceKaliDay?: number;
    sourceDate?: string;
    sourceNazhigaiVinadi?: string;
    localNazhigaiVinadi?: string;
    pambuClock?: { nazhigaiVinadi: string; time: string; dayOffset: number; label: string };
  }[][];
  tamil: {
    index: number;
    start: string;
    next: string;
    day: number;
    cycleStartYear: number;
    year: string;
  };
  observances: ObservanceBadge[];
  amirthadi?: {
    sourceUrl: string;
    segments: {
      start: number;
      end: number;
      nakshatraIndex0: number;
      nakshatra1: number;
      nakshatraTamil: string;
      yogaKey: 'amirtha' | 'siddha' | 'marana';
      labelTamil: string;
    }[];
  };
  vivaha?: {
    sourceUrl: string;
    regionalSourceUrl: string;
    date: string;
    weekday: number;
    eligible: boolean;
    windows: {
      start: number;
      end: number;
      durationMinutes: number;
      paksha: 'valarpirai' | 'theipirai';
      pakshaLabelTamil: string;
    }[];
    pakshaSummary: 'valarpirai' | 'theipirai' | 'both' | 'none';
    excludedReasons: string[];
    excludedReasonsTa: string[];
  };
  tnHolidays?: unknown[];
  festivalReferences?: unknown[];
  kaliDay?: number;
  anchorMs?: number;
}

export interface CalendarApiMonthResponse {
  method: 'drik' | 'vakya';
  engineSource: string;
  start: string;
  end: string;
  summaries: Record<string, GridDaySummary>;
  vivahaCandidates?: unknown[];
  tnHolidays?: unknown[];
  festivalReferences?: unknown[];
}

const PROBE_TIMEOUT_MS = 1800;
const REQUEST_TIMEOUT_MS = 6000;

let metaPromise: Promise<CalendarApiMeta | null> | null = null;
const monthCache = new Map<string, CalendarApiMonthResponse>();
const dayCache = new Map<string, CalendarApiDayResponse>();

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<T | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') ?? '';
    // Reject SPA HTML 200 fallbacks (e.g. Vite-only / GitHub Pages)
    if (!ct.toLowerCase().includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Probes /api/calendar/meta once per session; returns null in offline/static mode. */
export function probeCalendarApi(): Promise<CalendarApiMeta | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!metaPromise) {
    metaPromise = fetchJsonWithTimeout<CalendarApiMeta>('/api/calendar/meta', PROBE_TIMEOUT_MS).then(
      (data) => {
        if (!data || data.ephemerisReady !== true || !data.supportedRange) return null;
        return data;
      },
    );
  }
  return metaPromise;
}

/** Single batched month request cached in memory per (method, location, start, end). */
export async function fetchCalendarMonth(
  method: 'drik' | 'vakya',
  locationIndex: number,
  startIso: string,
  endIso: string,
): Promise<CalendarApiMonthResponse | null> {
  const key = `${method}|${locationIndex}|${startIso}|${endIso}`;
  const cached = monthCache.get(key);
  if (cached) return cached;
  const meta = await probeCalendarApi();
  if (!meta) return null;
  const qs = new URLSearchParams({
    method,
    location: String(locationIndex),
    start: startIso,
    end: endIso,
  });
  const data = await fetchJsonWithTimeout<CalendarApiMonthResponse>(
    `/api/calendar/month?${qs.toString()}`,
    REQUEST_TIMEOUT_MS,
  );
  if (!data || !data.summaries) return null;
  monthCache.set(key, data);
  return data;
}

/** Single daily request cached in memory per (method, location, iso, horizon). */
export async function fetchCalendarDay(
  method: 'drik' | 'vakya',
  locationIndex: number,
  iso: string,
  horizon: HorizonMode,
): Promise<CalendarApiDayResponse | null> {
  const effectiveHorizon: HorizonMode = method === 'vakya' ? 'center' : horizon;
  const key = `${method}|${locationIndex}|${iso}|${effectiveHorizon}`;
  const cached = dayCache.get(key);
  if (cached) return cached;
  const meta = await probeCalendarApi();
  if (!meta) return null;
  const qs = new URLSearchParams({
    method,
    location: String(locationIndex),
    date: iso,
    horizon: effectiveHorizon,
  });
  const data = await fetchJsonWithTimeout<CalendarApiDayResponse>(
    `/api/calendar/day?${qs.toString()}`,
    REQUEST_TIMEOUT_MS,
  );
  if (!data || !data.events) return null;
  dayCache.set(key, data);
  return data;
}
