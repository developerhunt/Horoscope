import { HoroscopeInput } from '../types';
import { enrichBackendDataWithPredictions } from './astroEngine';

export async function requestHoroscope(input: HoroscopeInput) {
  if (!input.lat || !input.lon) {
    throw new Error('பட்டியலில் இருந்து பிறந்த ஊரைத் தேர்ந்தெடுக்கவும்.');
  }
  const response = await fetch('/api/v1/generate-horoscope', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(60000)
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body.detail === 'string' ? body.detail :
      'பிறந்த விவரங்களைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.');
  }
  return enrichBackendDataWithPredictions(await response.json());
}
