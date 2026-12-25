import React, { useEffect, useMemo, useState } from 'react';
import {
  calculateCashDenominations,
  calculateCompoundInterest,
  calculateDiscount,
  calculateEmi,
  calculateGst,
  calculatePercentage,
  calculateSimpleInterest,
  CompoundingFrequency,
  GST_SOURCE_URL,
  INR_DENOMINATIONS,
  PercentageMode,
} from './calculators';

const fieldCls =
  'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-[#254c42] focus:outline-none focus:ring-2 focus:ring-[#254c42]/20';
const cardCls = 'rounded-2xl border border-stone-300 bg-[#fffdf6] p-4 space-y-3';
const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);

const CASH_STORAGE_KEY = 'tamil_tools_cash_counts_v1';

function parseFiniteInput(raw: string): number | null {
  if (raw.trim() === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export function FinanceTools() {
  return (
    <div className="space-y-4">
      <EmiCard />
      <InterestCard />
      <GstCard />
      <div className="grid gap-4 md:grid-cols-2">
        <DiscountCard />
        <PercentageCard />
      </div>
      <CashCounterCard />
    </div>
  );
}

function EmiCard() {
  const [principal, setPrincipal] = useState('100000');
  const [rate, setRate] = useState('12');
  const [months, setMonths] = useState('12');
  const [showSchedule, setShowSchedule] = useState(false);

  const outcome = useMemo(() => {
    const p = parseFiniteInput(principal);
    const r = parseFiniteInput(rate);
    const m = parseFiniteInput(months);
    if (p === null || r === null || m === null) {
      return { error: 'கடன் தொகை, வட்டி விகிதம் மற்றும் மாதங்களை உள்ளிடவும்.', data: null };
    }
    try {
      return { error: null, data: calculateEmi(p, r, m) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'செல்லாத உள்ளீடு.', data: null };
    }
  }, [principal, rate, months]);

  return (
    <section className={cardCls} aria-labelledby="tool-emi-heading">
      <h2 id="tool-emi-heading" className="text-base font-bold text-stone-900">
        EMI கடன் தவணைக் கணிப்பான் (குறையும் இருப்பு முறை)
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          கடன் தொகை (₹)
          <input
            type="number"
            inputMode="decimal"
            min="1"
            step="any"
            className={fieldCls}
            value={principal}
            onChange={(e) => setPrincipal(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          ஆண்டு வட்டி விகிதம் (%)
          <input
            type="number"
            inputMode="decimal"
            min="0"
            max="200"
            step="any"
            className={fieldCls}
            value={rate}
            onChange={(e) => setRate(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          காலம் (மாதங்கள்)
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="1200"
            step="1"
            className={fieldCls}
            value={months}
            onChange={(e) => setMonths(e.target.value)}
          />
        </label>
      </div>
      {outcome.error && (
        <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {outcome.error}
        </p>
      )}
      {outcome.data && (
        <>
          <div className="grid gap-2 sm:grid-cols-3 text-sm">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
              <span className="block text-xs text-stone-600">மாதத் தவணை (EMI)</span>
              <strong className="text-lg tabular-nums text-emerald-950" data-testid="emi-monthly">
                {inr(outcome.data.monthlyEmi)}
              </strong>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
              <span className="block text-xs text-stone-600">மொத்த வட்டி</span>
              <strong className="text-base tabular-nums text-stone-900">
                {inr(outcome.data.totalInterest)}
              </strong>
            </div>
            <div className="rounded-xl bg-stone-100 border border-stone-200 p-3">
              <span className="block text-xs text-stone-600">மொத்தத் தொகை</span>
              <strong className="text-base tabular-nums text-stone-900">
                {inr(outcome.data.totalPayment)}
              </strong>
            </div>
          </div>
          <p className="text-[11px] text-stone-600">
            சூத்திரம்: P × r × (1+r)^n / ((1+r)^n − 1), r = ஆண்டு% / 1200. 0% வட்டியில் P/n. கடைசித் தவணையில் பைசா சமப்படுத்தப்பட்டு இருப்பு ₹0.00 ஆகும்.
          </p>
          <button
            type="button"
            aria-expanded={showSchedule}
            onClick={() => setShowSchedule((s) => !s)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#254c42] hover:bg-stone-50"
          >
            {showSchedule ? 'அட்டவணையை மறை' : `தவணை அட்டவணை (${outcome.data.schedule.length} மாதங்கள்)`}
          </button>
          {showSchedule && (
            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="bg-stone-100 text-stone-700">
                  <tr>
                    <th className="px-2.5 py-2">மாதம்</th>
                    <th className="px-2.5 py-2 text-right">தவணை</th>
                    <th className="px-2.5 py-2 text-right">அசல்</th>
                    <th className="px-2.5 py-2 text-right">வட்டி</th>
                    <th className="px-2.5 py-2 text-right">இருப்பு</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 bg-white">
                  {outcome.data.schedule.map((row) => (
                    <tr key={row.month}>
                      <td className="px-2.5 py-1.5">{row.month}</td>
                      <td className="px-2.5 py-1.5 text-right">{inr(row.emi)}</td>
                      <td className="px-2.5 py-1.5 text-right">{inr(row.principalPaid)}</td>
                      <td className="px-2.5 py-1.5 text-right">{inr(row.interestPaid)}</td>
                      <td className="px-2.5 py-1.5 text-right">{inr(row.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function InterestCard() {
  const [mode, setMode] = useState<'simple' | 'compound'>('compound');
  const [principal, setPrincipal] = useState('10000');
  const [rate, setRate] = useState('8');
  const [years, setYears] = useState('2');
  const [frequency, setFrequency] = useState<CompoundingFrequency>('yearly');

  const outcome = useMemo(() => {
    const p = parseFiniteInput(principal);
    const r = parseFiniteInput(rate);
    const y = parseFiniteInput(years);
    if (p === null || r === null || y === null) {
      return { error: 'அசல், வட்டி விகிதம் மற்றும் ஆண்டுகளை உள்ளிடவும்.', data: null };
    }
    try {
      const data =
        mode === 'simple'
          ? calculateSimpleInterest(p, r, y)
          : calculateCompoundInterest(p, r, y, frequency);
      return { error: null, data };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'செல்லாத உள்ளீடு.', data: null };
    }
  }, [mode, principal, rate, years, frequency]);

  return (
    <section className={cardCls} aria-labelledby="tool-interest-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="tool-interest-heading" className="text-base font-bold text-stone-900">
          தனிவட்டி &amp; கூட்டுவட்டி கணிப்பான்
        </h2>
        <div className="flex gap-1 rounded-lg border border-stone-300 bg-white p-0.5 text-xs">
          <button
            type="button"
            aria-pressed={mode === 'simple'}
            onClick={() => setMode('simple')}
            className={`rounded-md px-2.5 py-1 font-semibold ${mode === 'simple' ? 'bg-[#254c42] text-white' : 'text-stone-700'}`}
          >
            தனிவட்டி
          </button>
          <button
            type="button"
            aria-pressed={mode === 'compound'}
            onClick={() => setMode('compound')}
            className={`rounded-md px-2.5 py-1 font-semibold ${mode === 'compound' ? 'bg-[#254c42] text-white' : 'text-stone-700'}`}
          >
            கூட்டுவட்டி
          </button>
        </div>
      </div>
      <div className={`grid gap-3 ${mode === 'compound' ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          அசல் (₹)
          <input type="number" inputMode="decimal" min="1" step="any" className={fieldCls} value={principal} onChange={(e) => setPrincipal(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          ஆண்டு வட்டி (%)
          <input type="number" inputMode="decimal" min="0" step="any" className={fieldCls} value={rate} onChange={(e) => setRate(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          காலம் (ஆண்டுகள்)
          <input type="number" inputMode="decimal" min="0" step="any" className={fieldCls} value={years} onChange={(e) => setYears(e.target.value)} />
        </label>
        {mode === 'compound' && (
          <label className="grid gap-1 text-xs font-medium text-stone-700">
            கூட்டு வட்டி இடைவெளி
            <select className={fieldCls} value={frequency} onChange={(e) => setFrequency(e.target.value as CompoundingFrequency)}>
              <option value="yearly">ஆண்டுக்கொருமுறை (1)</option>
              <option value="half_yearly">அரையாண்டு (2)</option>
              <option value="quarterly">காலாண்டு (4)</option>
              <option value="monthly">மாதாந்திரம் (12)</option>
              <option value="daily">தினசரி (365)</option>
            </select>
          </label>
        )}
      </div>
      {outcome.error && (
        <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {outcome.error}
        </p>
      )}
      {outcome.data && (
        <div className="grid gap-2 sm:grid-cols-3 text-sm">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
            <span className="block text-xs text-stone-600">வட்டித் தொகை</span>
            <strong className="text-base tabular-nums text-stone-900">{inr(outcome.data.interest)}</strong>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
            <span className="block text-xs text-stone-600">மொத்தத் தொகை</span>
            <strong className="text-base tabular-nums text-emerald-950">{inr(outcome.data.totalAmount)}</strong>
          </div>
          {outcome.data.mode === 'compound' && (
            <div className="rounded-xl bg-stone-100 border border-stone-200 p-3">
              <span className="block text-xs text-stone-600">செயல்முறை ஆண்டு வட்டி (EAR)</span>
              <strong className="text-base tabular-nums text-stone-900">
                {outcome.data.effectiveAnnualRatePct.toFixed(2)}%
              </strong>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function GstCard() {
  const [amount, setAmount] = useState('1000');
  const [rate, setRate] = useState(''); // Intentionally blank — no unverified default legal tax rate
  const [mode, setMode] = useState<'exclusive' | 'inclusive'>('exclusive');
  const [supplyType, setSupplyType] = useState<'intra_state' | 'inter_state'>('intra_state');

  const outcome = useMemo(() => {
    const a = parseFiniteInput(amount);
    const r = parseFiniteInput(rate);
    if (rate.trim() === '') {
      return { error: null, prompt: 'அதிகாரப்பூர்வ CBIC பட்டியலில் சரிபார்த்து GST விகிதத்தை (%) நீங்களே உள்ளிடவும்.', data: null };
    }
    if (a === null || r === null) {
      return { error: 'செல்லுபடியாகும் தொகை மற்றும் GST விகிதத்தை உள்ளிடவும்.', prompt: null, data: null };
    }
    try {
      return { error: null, prompt: null, data: calculateGst(a, r, mode, supplyType) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'செல்லாத உள்ளீடு.', prompt: null, data: null };
    }
  }, [amount, rate, mode, supplyType]);

  return (
    <section className={cardCls} aria-labelledby="tool-gst-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="tool-gst-heading" className="text-base font-bold text-stone-900">
          GST கணிப்பான் (சேர்த்து / தவிர்த்து)
        </h2>
        <a
          href={GST_SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs underline text-[#254c42]"
        >
          CBIC அதிகாரப்பூர்வ GST விகிதங்கள்
        </a>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          தொகை (₹)
          <input type="number" inputMode="decimal" min="0" step="any" className={fieldCls} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          GST விகிதம் (%) — நீங்களே உள்ளிடவும்
          <input
            type="number"
            inputMode="decimal"
            min="0"
            max="100"
            step="any"
            placeholder="எ.கா. விகிதம் (%)"
            className={fieldCls}
            value={rate}
            onChange={(e) => setRate(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          கணக்கீட்டு முறை
          <select className={fieldCls} value={mode} onChange={(e) => setMode(e.target.value as 'exclusive' | 'inclusive')}>
            <option value="exclusive">GST தவிர்த்து (Exclusive)</option>
            <option value="inclusive">GST சேர்த்து (Inclusive)</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          வழங்கல் வகை
          <select className={fieldCls} value={supplyType} onChange={(e) => setSupplyType(e.target.value as 'intra_state' | 'inter_state')}>
            <option value="intra_state">மாநிலத்திற்குள் (CGST + SGST)</option>
            <option value="inter_state">மாநிலத்திற்கு வெளியே (IGST)</option>
          </select>
        </label>
      </div>
      {outcome.prompt && (
        <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {outcome.prompt}
        </p>
      )}
      {outcome.error && (
        <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {outcome.error}
        </p>
      )}
      {outcome.data && (
        <div className="grid gap-2 sm:grid-cols-4 text-sm">
          <div className="rounded-xl bg-stone-100 border border-stone-200 p-3">
            <span className="block text-xs text-stone-600">அடிப்படைத் தொகை</span>
            <strong className="tabular-nums text-stone-900">{inr(outcome.data.baseAmount)}</strong>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
            <span className="block text-xs text-stone-600">மொத்த GST</span>
            <strong className="tabular-nums text-stone-900">{inr(outcome.data.gstAmount)}</strong>
          </div>
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
            {outcome.data.supplyType === 'intra_state' ? (
              <>
                <span className="block text-xs text-stone-600">CGST + SGST</span>
                <strong className="text-xs tabular-nums text-stone-900">
                  {inr(outcome.data.cgst)} + {inr(outcome.data.sgst)}
                </strong>
              </>
            ) : (
              <>
                <span className="block text-xs text-stone-600">IGST</span>
                <strong className="tabular-nums text-stone-900">{inr(outcome.data.igst)}</strong>
              </>
            )}
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
            <span className="block text-xs text-stone-600">மொத்தத் தொகை</span>
            <strong className="tabular-nums text-emerald-950">{inr(outcome.data.totalAmount)}</strong>
          </div>
        </div>
      )}
    </section>
  );
}

function DiscountCard() {
  const [price, setPrice] = useState('1000');
  const [d1, setD1] = useState('15');
  const [d2, setD2] = useState('0');

  const outcome = useMemo(() => {
    const p = parseFiniteInput(price);
    const a = parseFiniteInput(d1);
    const b = parseFiniteInput(d2);
    if (p === null || a === null || b === null) return { error: 'செல்லாத எண்கள்.', data: null };
    try {
      return { error: null, data: calculateDiscount(p, a, b) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'செல்லாத உள்ளீடு.', data: null };
    }
  }, [price, d1, d2]);

  return (
    <section className={cardCls} aria-labelledby="tool-discount-heading">
      <h2 id="tool-discount-heading" className="text-base font-bold text-stone-900">
        தள்ளுபடி கணிப்பான்
      </h2>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          அசல் விலை (₹)
          <input type="number" inputMode="decimal" min="0" step="any" className={fieldCls} value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          தள்ளுபடி (%)
          <input type="number" inputMode="decimal" min="0" max="100" step="any" className={fieldCls} value={d1} onChange={(e) => setD1(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          கூடுதல் தள்ளுபடி (%)
          <input type="number" inputMode="decimal" min="0" max="100" step="any" className={fieldCls} value={d2} onChange={(e) => setD2(e.target.value)} />
        </label>
      </div>
      {outcome.error && <p role="alert" className="text-xs text-red-800">{outcome.error}</p>}
      {outcome.data && (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
            <span className="block text-xs text-stone-600">சேமிப்பு ({outcome.data.effectiveDiscountPct}%)</span>
            <strong className="tabular-nums text-stone-900">{inr(outcome.data.savings)}</strong>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
            <span className="block text-xs text-stone-600">இறுதி விலை</span>
            <strong className="tabular-nums text-emerald-950">{inr(outcome.data.finalPrice)}</strong>
          </div>
        </div>
      )}
    </section>
  );
}

function PercentageCard() {
  const [mode, setMode] = useState<PercentageMode>('percent_of');
  const [a, setA] = useState('15');
  const [b, setB] = useState('200');

  const outcome = useMemo(() => {
    const va = parseFiniteInput(a);
    const vb = parseFiniteInput(b);
    if (va === null || vb === null) return { error: 'இரு எண்களையும் உள்ளிடவும்.', data: null };
    try {
      return { error: null, data: calculatePercentage(mode, va, vb) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'செல்லாத உள்ளீடு.', data: null };
    }
  }, [mode, a, b]);

  return (
    <section className={cardCls} aria-labelledby="tool-pct-heading">
      <h2 id="tool-pct-heading" className="text-base font-bold text-stone-900">
        சதவீதக் கணிப்பான்
      </h2>
      <label className="grid gap-1 text-xs font-medium text-stone-700">
        முறை
        <select className={fieldCls} value={mode} onChange={(e) => setMode(e.target.value as PercentageMode)}>
          <option value="percent_of">Y இல் X% எவ்வளவு?</option>
          <option value="what_percent">Y இல் X என்பது எத்தனை %?</option>
          <option value="percent_change">A இலிருந்து B க்கு % மாற்றம்</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          {mode === 'percent_of' ? 'X (%)' : mode === 'what_percent' ? 'X' : 'ஆரம்ப மதிப்பு (A)'}
          <input type="number" inputMode="decimal" step="any" className={fieldCls} value={a} onChange={(e) => setA(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          {mode === 'percent_of' ? 'Y' : mode === 'what_percent' ? 'Y (மொத்தம்)' : 'புதிய மதிப்பு (B)'}
          <input type="number" inputMode="decimal" step="any" className={fieldCls} value={b} onChange={(e) => setB(e.target.value)} />
        </label>
      </div>
      {outcome.error && <p role="alert" className="text-xs text-red-800">{outcome.error}</p>}
      {outcome.data && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-sm">
          <span className="block text-xs text-stone-600">விடை</span>
          <strong className="text-lg tabular-nums text-emerald-950">
            {outcome.data.result}
            {mode !== 'percent_of' ? '%' : ''}
          </strong>
        </div>
      )}
    </section>
  );
}

function CashCounterCard() {
  const [counts, setCounts] = useState<Record<string, string>>(() => {
    try {
      const saved = window.localStorage.getItem(CASH_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as Record<string, string>;
    } catch {
      // Ignore storage access errors
    }
    return {};
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(CASH_STORAGE_KEY, JSON.stringify(counts));
    } catch {
      // Ignore storage quota/privacy errors
    }
  }, [counts]);

  const outcome = useMemo(() => {
    const parsed: Record<string, number> = {};
    for (const d of INR_DENOMINATIONS) {
      const raw = (counts[String(d)] ?? '').trim();
      if (raw === '') {
        parsed[String(d)] = 0;
        continue;
      }
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 0) {
        return { error: `₹${d} எண்ணிக்கை 0 அல்லது நேர்மறை முழு எண்ணாக இருக்க வேண்டும்.`, data: null };
      }
      parsed[String(d)] = n;
    }
    try {
      return { error: null, data: calculateCashDenominations(parsed) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'செல்லாத உள்ளீடு.', data: null };
    }
  }, [counts]);

  return (
    <section className={cardCls} aria-labelledby="tool-cash-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="tool-cash-heading" className="text-base font-bold text-stone-900">
          பண நோட்டு எண்ணும் கணிப்பான் (INR)
        </h2>
        <button
          type="button"
          onClick={() => setCounts({})}
          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
        >
          அனைத்தையும் அழி
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-5">
        {INR_DENOMINATIONS.map((d) => {
          const cntRaw = counts[String(d)] ?? '';
          const cnt = Number(cntRaw);
          const sub = Number.isInteger(cnt) && cnt >= 0 ? d * cnt : 0;
          return (
            <label key={d} className="rounded-xl border border-stone-200 bg-white p-2.5 grid gap-1 text-xs">
              <span className="font-bold text-stone-900">₹{d}</span>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                placeholder="0"
                aria-label={`₹${d} எண்ணிக்கை`}
                className="w-full rounded border border-stone-300 px-2 py-1 text-sm tabular-nums"
                value={cntRaw}
                onChange={(e) => setCounts((prev) => ({ ...prev, [String(d)]: e.target.value }))}
              />
              <span className="text-[11px] text-stone-600 tabular-nums">= {inr(sub)}</span>
            </label>
          );
        })}
      </div>
      {outcome.error && <p role="alert" className="text-xs text-red-800">{outcome.error}</p>}
      {outcome.data && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-sm">
          <span className="text-stone-700 tabular-nums">
            மொத்த நோட்டுகள் / நாணயங்கள்: <strong>{outcome.data.totalNotes}</strong>
          </span>
          <span className="text-emerald-950 font-bold text-base tabular-nums">
            மொத்தத் தொகை: {inr(outcome.data.totalAmount)}
          </span>
        </div>
      )}
      <p className="text-[11px] text-stone-500">
        இந்த எண்ணிக்கைகள் உங்கள் உலாவியில் (localStorage) மட்டுமே சேமிக்கப்படுகின்றன; எங்கும் பதிவேற்றப்படாது.
      </p>
    </section>
  );
}
