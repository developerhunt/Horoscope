import { HoroscopeInput } from '../types';
import { calculateHoroscope, enrichBackendDataWithPredictions } from './astroEngine';

export async function requestHoroscope(input: HoroscopeInput) {
  if (!input.lat || !input.lon) {
    throw new Error('Pattiyal-la irundhu pirandha oorai select pannunga.');
  }
  try {
    const response = await fetch('/api/v1/generate-horoscope', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(3000)
    });
    if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
      const body = await response.json();
      return enrichBackendDataWithPredictions(body, input);
    }
  } catch {
    // GitHub Pages / Offline mode: fallback to client-side astrology engine
  }
  return calculateHoroscope(input);
}
