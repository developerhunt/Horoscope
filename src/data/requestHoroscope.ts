import { HoroscopeInput } from '../types';
import { enrichBackendDataWithPredictions } from './astroEngine';

const serviceError = 'Jathagam kanikkura server-ai thodarbu kolla mudiyala. Konjam neram kazhichu meendum try pannunga.';

export async function requestHoroscope(input: HoroscopeInput) {
  if (!input.lat || !input.lon) {
    throw new Error('Pattiyal-la irundhu pirandha oorai select pannunga.');
  }
  let response: Response;
  try {
    response = await fetch('/api/v1/generate-horoscope', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(60000)
    });
  } catch {
    throw new Error(serviceError);
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(serviceError);
  }
  const body = await response.json();
  if (response.status === 422) {
    if (Array.isArray(body.detail)) {
      const fields = body.detail.map((item: { loc: string[] }) => item.loc.slice(1).join('.'));
      throw new Error('Indha birth details-ai check pannunga: ' + fields.join(', '));
    }
    throw new Error(typeof body.detail === 'string' ? body.detail : 'Birth details-ai check pannunga.');
  }
  if (!response.ok) throw new Error(serviceError);
  return enrichBackendDataWithPredictions(body);
}
