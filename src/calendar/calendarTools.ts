import { Temporal } from '@js-temporal/polyfill';

const taraNames = [
  'ஜன்ம',
  'சம்பத்து',
  'விபத்து',
  'க்ஷேம',
  'பிரத்யக்கு',
  'சாதக',
  'வதை',
  'மைத்ர',
  'பரம மைத்ர',
];

export function taraBala(birthStar: number, dailyStar: number) {
  const count = ((dailyStar - birthStar + 27) % 27) + 1;
  return { count, name: taraNames[(count - 1) % 9] };
}

export function dateDifference(from: string, to: string) {
  const a = Temporal.PlainDate.from(from);
  const b = Temporal.PlainDate.from(to);
  return {
    days: a.until(b).days,
    calendar: a.until(b, { largestUnit: 'years' }),
  };
}
