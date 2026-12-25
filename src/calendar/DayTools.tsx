import React, { useState } from 'react';
import { NAKSHATRAS } from '../data/astroEngine';
import { dateDifference, taraBala } from './calendarTools';

export default function DayTools({
  date,
  star,
}: {
  date: string;
  star: number;
}) {
  const [birthStar, setBirthStar] = useState('');
  const [from, setFrom] = useState('');
  const tara = birthStar === '' ? null : taraBala(Number(birthStar), star);
  const delta = from ? dateDifference(from, date) : null;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <details className="rounded-xl border border-stone-300 bg-[#fffdf6] p-4">
        <summary className="cursor-pointer font-bold">தாரா பலம்</summary>
        <label className="my-3 block text-sm">
          பிறந்த நட்சத்திரம்
          <select
            aria-label="பிறந்த நட்சத்திரம்"
            className="ml-2 rounded-lg border p-2"
            value={birthStar}
            onChange={(e) => setBirthStar(e.target.value)}
          >
            <option value="">தேர்வு செய்க</option>
            {NAKSHATRAS.map((n, i) => (
              <option value={i} key={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {tara && (
          <p aria-live="polite">
            {tara.name} தாரை · எண்ணிக்கை {tara.count}
          </p>
        )}
        <p className="mt-2 text-sm text-stone-600">
          பாரம்பரிய முறை. பிறந்த நட்சத்திரத்தையும் சேர்த்து அன்றைய உதய நட்சத்திரம் வரை எண்ணி,
          ஒன்பது தாரைகளின் சுழற்சியில் இடம் காணப்படுகிறது.
        </p>
      </details>
      <details className="rounded-xl border border-stone-300 bg-[#fffdf6] p-4">
        <summary className="cursor-pointer font-bold">தேதி இடைவெளி</summary>
        <label className="my-3 block text-sm">
          தொடக்கத் தேதி{' '}
          <input
            aria-label="தொடக்கத் தேதி"
            type="date"
            className="rounded-lg border p-2"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <p className="text-sm">முடிவுத் தேதி {date}</p>
        {delta && (
          <p className="mt-2" aria-live="polite">
            {delta.days} நாட்கள் · {delta.calendar.years} ஆண்டு,{' '}
            {delta.calendar.months} மாதம், {delta.calendar.days} நாள்
          </p>
        )}
      </details>
    </div>
  );
}
