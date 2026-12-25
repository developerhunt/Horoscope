import React, { useMemo, useState } from 'react';
import {
  calculateBmi,
  calculateDateDiff,
  convertUnit,
  DATE_DIFF_SOURCE_URL,
  NIST_UNITS_SOURCE_URL,
  UnitCategory,
  WHO_BMI_SOURCE_URL,
} from './calculators';

const fieldCls =
  'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-[#254c42] focus:outline-none focus:ring-2 focus:ring-[#254c42]/20';
const cardCls = 'rounded-2xl border border-stone-300 bg-[#fffdf6] p-4 space-y-3';

const UNIT_OPTIONS: Record<UnitCategory, { key: string; label: string }[]> = {
  area: [
    { key: 'sq_ft', label: 'சதுர அடி (sq ft)' },
    { key: 'cent', label: 'சென்ட் (1 = 435.6 sq ft)' },
    { key: 'ground', label: 'கிரவுண்ட் (TN · 2400 sq ft)' },
    { key: 'acre', label: 'ஏக்கர் (100 சென்ட்)' },
    { key: 'hectare', label: 'ஹெக்டேர் (10,000 m²)' },
    { key: 'are', label: 'ஆர் (100 m²)' },
    { key: 'sq_m', label: 'சதுர மீட்டர் (m²)' },
    { key: 'sq_yd', label: 'சதுர கெஜம் (sq yd)' },
  ],
  length: [
    { key: 'ft', label: 'அடி (ft · 0.3048 m)' },
    { key: 'm', label: 'மீட்டர் (m)' },
    { key: 'cm', label: 'சென்டிமீட்டர் (cm)' },
    { key: 'mm', label: 'மில்லிமீட்டர் (mm)' },
    { key: 'km', label: 'கிலோமீட்டர் (km)' },
    { key: 'in', label: 'அங்குலம் (in)' },
    { key: 'yd', label: 'கெஜம் (yd)' },
    { key: 'mile', label: 'மைல் (mile)' },
  ],
  temperature: [
    { key: 'C', label: 'செல்சியஸ் (°C)' },
    { key: 'F', label: 'ஃபாரன்ஹீட் (°F)' },
    { key: 'K', label: 'கெல்வின் (K)' },
  ],
};

function todayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function EverydayTools() {
  return (
    <div className="space-y-4">
      <DateDiffCard />
      <UnitConverterCard />
      <BmiCard />
    </div>
  );
}

function DateDiffCard() {
  const [startDate, setStartDate] = useState('2000-02-29');
  const [endDate, setEndDate] = useState(todayIsoLocal);

  const outcome = useMemo(() => {
    try {
      return { error: null, data: calculateDateDiff(startDate, endDate) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'செல்லாத தேதி.', data: null };
    }
  }, [startDate, endDate]);

  return (
    <section className={cardCls} aria-labelledby="tool-datediff-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="tool-datediff-heading" className="text-base font-bold text-stone-900">
          வயது &amp; தேதி வித்தியாசம் (காலண்டர் முறை)
        </h2>
        <a
          href={DATE_DIFF_SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs underline text-[#254c42]"
        >
          TC39 PlainDate முறை
        </a>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          தொடக்க / பிறந்த தேதி
          <input type="date" className={fieldCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          முடிவு / கணக்கிடும் தேதி
          <input type="date" className={fieldCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
      </div>
      {outcome.error && (
        <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {outcome.error}
        </p>
      )}
      {outcome.data && (
        <div className="grid gap-2 sm:grid-cols-3 text-sm">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
            <span className="block text-xs text-stone-600">வயது / இடைவெளி</span>
            <strong className="text-base tabular-nums text-emerald-950">
              {outcome.data.years} ஆண்டு, {outcome.data.months} மாதம், {outcome.data.days} நாள்
            </strong>
          </div>
          <div className="rounded-xl bg-stone-100 border border-stone-200 p-3">
            <span className="block text-xs text-stone-600">மொத்த நாட்கள் / வாரங்கள்</span>
            <strong className="tabular-nums text-stone-900">
              {outcome.data.totalDays.toLocaleString('en-IN')} நாட்கள் ({outcome.data.totalWeeks} வா. + {outcome.data.remainingDaysAfterWeeks} நா.)
            </strong>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
            <span className="block text-xs text-stone-600">அடுத்த ஆண்டு நிறைவு</span>
            <strong className="tabular-nums text-stone-900">
              {outcome.data.nextBirthdayDate} ({outcome.data.daysToNextBirthday} நாட்கள்)
            </strong>
          </div>
        </div>
      )}
    </section>
  );
}

function UnitConverterCard() {
  const [category, setCategory] = useState<UnitCategory>('area');
  const [value, setValue] = useState('2400');
  const [fromUnit, setFromUnit] = useState('sq_ft');
  const [toUnit, setToUnit] = useState('cent');

  const handleCategoryChange = (next: UnitCategory) => {
    setCategory(next);
    if (next === 'area') {
      setValue('2400');
      setFromUnit('sq_ft');
      setToUnit('cent');
    } else if (next === 'length') {
      setValue('1');
      setFromUnit('ft');
      setToUnit('m');
    } else {
      setValue('37');
      setFromUnit('C');
      setToUnit('F');
    }
  };

  const outcome = useMemo(() => {
    if (value.trim() === '' || !Number.isFinite(Number(value))) {
      return { error: 'செல்லுபடியாகும் எண்ணை உள்ளிடவும்.', data: null };
    }
    try {
      return { error: null, data: convertUnit(category, Number(value), fromUnit, toUnit) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'மாற்றம் இயலவில்லை.', data: null };
    }
  }, [category, value, fromUnit, toUnit]);

  const opts = UNIT_OPTIONS[category];

  return (
    <section className={cardCls} aria-labelledby="tool-unit-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="tool-unit-heading" className="text-base font-bold text-stone-900">
          நிலம், நீளம் &amp; வெப்பநிலை மாற்றி
        </h2>
        <a
          href={NIST_UNITS_SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs underline text-[#254c42]"
        >
          NIST அளவீட்டு ஆதாரம்
        </a>
      </div>
      <div className="flex flex-wrap gap-1 rounded-lg border border-stone-300 bg-white p-0.5 text-xs w-fit">
        {([
          ['area', 'நிலம் / பரப்பு'],
          ['length', 'நீளம்'],
          ['temperature', 'வெப்பநிலை'],
        ] as [UnitCategory, string][]).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={category === key}
            onClick={() => handleCategoryChange(key)}
            className={`rounded-md px-3 py-1 font-semibold ${category === key ? 'bg-[#254c42] text-white' : 'text-stone-700'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          மதிப்பு
          <input type="number" inputMode="decimal" step="any" className={fieldCls} value={value} onChange={(e) => setValue(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          இருந்து
          <select className={fieldCls} value={fromUnit} onChange={(e) => setFromUnit(e.target.value)}>
            {opts.map((o) => (
              <option key={o.key} value={o.key}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          க்கு
          <select className={fieldCls} value={toUnit} onChange={(e) => setToUnit(e.target.value)}>
            {opts.map((o) => (
              <option key={o.key} value={o.key}>{o.label}</option>
            ))}
          </select>
        </label>
      </div>
      {outcome.error && (
        <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {outcome.error}
        </p>
      )}
      {outcome.data && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm">
          <span className="block text-xs text-stone-600">மாற்றப்பட்ட மதிப்பு</span>
          <strong className="text-lg tabular-nums text-emerald-950" data-testid="unit-result">
            {outcome.data.result} {opts.find((o) => o.key === toUnit)?.key}
          </strong>
        </div>
      )}
    </section>
  );
}

function BmiCard() {
  const [weight, setWeight] = useState('70');
  const [height, setHeight] = useState('175');
  const [age, setAge] = useState('');
  const [pregnant, setPregnant] = useState(false);

  const outcome = useMemo(() => {
    const w = Number(weight);
    const h = Number(height);
    if (weight.trim() === '' || height.trim() === '' || !Number.isFinite(w) || !Number.isFinite(h)) {
      return { error: 'எடை (கிலோ) மற்றும் உயரம் (செ.மீ) இரண்டையும் உள்ளிடவும்.', data: null };
    }
    const a = age.trim() === '' ? null : Number(age);
    if (a !== null && !Number.isFinite(a)) {
      return { error: 'செல்லுபடியாகும் வயதை உள்ளிடவும்.', data: null };
    }
    try {
      return { error: null, data: calculateBmi(w, h, a, pregnant) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'செல்லாத உள்ளீடு.', data: null };
    }
  }, [weight, height, age, pregnant]);

  return (
    <section className={cardCls} aria-labelledby="tool-bmi-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="tool-bmi-heading" className="text-base font-bold text-stone-900">
          BMI உடல் நிறை குறியீடு (பெரியோர் தகவல் மட்டும்)
        </h2>
        <a
          href={WHO_BMI_SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs underline text-[#254c42]"
        >
          WHO தகவல் ஆதாரம்
        </a>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          எடை (கிலோ)
          <input type="number" inputMode="decimal" min="1" step="any" className={fieldCls} value={weight} onChange={(e) => setWeight(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          உயரம் (செ.மீ)
          <input type="number" inputMode="decimal" min="50" max="280" step="any" className={fieldCls} value={height} onChange={(e) => setHeight(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          வயது (விருப்பத்திற்குரியது)
          <input type="number" inputMode="numeric" min="0" max="130" step="1" placeholder="18+" className={fieldCls} value={age} onChange={(e) => setAge(e.target.value)} />
        </label>
      </div>
      <label className="inline-flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
        <input
          type="checkbox"
          className="h-4 w-4 accent-[#254c42]"
          checked={pregnant}
          onChange={(e) => setPregnant(e.target.checked)}
        />
        கர்ப்ப காலம் (வகைப்பாடு தவிர்க்கப்படும்)
      </label>
      {outcome.error && (
        <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {outcome.error}
        </p>
      )}
      {outcome.data && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-1 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <strong className="text-xl tabular-nums text-emerald-950" data-testid="bmi-value">
              BMI: {outcome.data.bmi.toFixed(2)}
            </strong>
            {outcome.data.categoryLabelTa && (
              <span className="text-xs font-semibold text-stone-800">{outcome.data.categoryLabelTa}</span>
            )}
          </div>
          <p className="text-xs text-stone-700">{outcome.data.noteTa}</p>
        </div>
      )}
    </section>
  );
}
