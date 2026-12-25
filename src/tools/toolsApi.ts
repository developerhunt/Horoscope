/**
 * Optional Python FastAPI client for /api/tools/* with strict offline TS fallback.
 * - Probes /api/tools/meta once per session.
 * - Never sends or persists personal data to external servers.
 */

export interface ToolsApiMeta {
  ready: boolean;
  storesPersonalData: false;
  endpoints: string[];
}

const PROBE_TIMEOUT_MS = 1500;
let metaPromise: Promise<ToolsApiMeta | null> | null = null;

export function probeToolsApi(): Promise<ToolsApiMeta | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!metaPromise) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
    metaPromise = fetch('/api/tools/meta', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const ct = res.headers.get('content-type') ?? '';
        if (!ct.toLowerCase().includes('application/json')) return null;
        const data = (await res.json()) as ToolsApiMeta;
        return data && data.ready === true ? data : null;
      })
      .catch(() => null)
      .finally(() => window.clearTimeout(timer));
  }
  return metaPromise;
}

export async function postToolsApi<T>(path: string, body: unknown): Promise<T | null> {
  const meta = await probeToolsApi();
  if (!meta) return null;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.toLowerCase().includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}
