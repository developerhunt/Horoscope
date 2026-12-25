import React, { useMemo, useState } from 'react';
import {
  AMIRTHADI_CONVENTION_NOTE_TA,
  AMIRTHADI_SOURCE_URL,
  AmirthadiKey,
  AmirthadiSegment,
  FESTIVAL_REF_DISCLAIMER_TA,
  FESTIVAL_REF_SOURCE_LABEL_TA,
  FESTIVAL_REF_SOURCE_URL,
  FESTIVAL_REF_SUPPORTED_YEARS,
  FestivalReferenceEntry,
  getFestivalReferencesForYear,
  getTnHolidaysForYear,
  TN_HOLIDAYS_DISCLAIMER_TA,
  TnHolidayEntry,
  VIVAHA_DISCLAIMER_TA,
  VIVAHA_REGIONAL_SOURCE_URL,
  VIVAHA_SOURCE_URL,
  VivahaEvaluation,
} from './muhurtham';
import { Building2, CalendarCheck2, HeartHandshake, Sparkles } from 'lucide-react';

interface CalendarBatchSectionsProps {
  selectedIso: string;
  selectedYear: number;
  selectedMonth: number; // 1..12
  methodLabel: string;
  amirthadiSegments: AmirthadiSegment[];
  vivahaDay: VivahaEvaluation;
  vivahaMonthCandidates: VivahaEvaluation[];
  dayHolidays: TnHolidayEntry[];
  dayFestivals: FestivalReferenceEntry[];
  clock: (ms: number) => string;
  onSelectDate: (iso: string) => void;
}

const amirthadiStyle = (key: AmirthadiKey): string => {
  switch (key) {
    case 'amirtha':
      return 'border-emerald-700/30 bg-emerald-50 text-emerald-950';
    case 'siddha':
      return 'border-stone-300 bg-stone-50 text-stone-900';
    case 'marana':
      return 'border-amber-700/35 bg-amber-50 text-amber-950';
  }
};

const FESTIVAL_CATEGORY_LABELS: Record<string, string> = {
  all: 'அனைத்தும்',
  harvest: 'அறுவடை',
  solar: 'சௌர / பௌர்ணமி',
  shaiva: 'சைவம்',
  vaishnava: 'வைணவம்',
  shakti: 'சக்தி',
  murugan: 'முருகன்',
  ganesha: 'விநாயகர்',
  other: 'பிற',
};

const scopeBadge = (entry: TnHolidayEntry) => {
  if (entry.scope === 'bank_only') {
    return {
      label: 'வங்கி மட்டும்',
      cls: 'bg-sky-50 text-sky-900 border-sky-300',
    };
  }
  if (entry.scope === 'govt_education_only') {
    return {
      label: 'அரசு / கல்வி மட்டும்',
      cls: 'bg-violet-50 text-violet-900 border-violet-300',
    };
  }
  return {
    label: 'பொது விடுமுறை',
    cls: 'bg-emerald-50 text-emerald-950 border-emerald-300',
  };
};

export default function CalendarBatchSections({
  selectedIso,
  selectedYear,
  selectedMonth,
  methodLabel,
  amirthadiSegments,
  vivahaDay,
  vivahaMonthCandidates,
  dayHolidays,
  dayFestivals,
  clock,
  onSelectDate,
}: CalendarBatchSectionsProps) {
  const [festMonthFilter, setFestMonthFilter] = useState<'current' | 'all'>('current');
  const [festCategoryFilter, setFestCategoryFilter] = useState<string>('all');

  const holidayYear = useMemo(() => getTnHolidaysForYear(selectedYear), [selectedYear]);
  const festivalYear = useMemo(() => getFestivalReferencesForYear(selectedYear), [selectedYear]);

  const monthPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-`;

  const visibleFestivals = useMemo(() => {
    if (!festivalYear.available) return [];
    return festivalYear.festivals.filter((f) => {
      if (festMonthFilter === 'current' && !f.date.startsWith(monthPrefix)) return false;
      if (festCategoryFilter !== 'all' && f.category !== festCategoryFilter) return false;
      return true;
    });
  }, [festivalYear, festMonthFilter, festCategoryFilter, monthPrefix]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const f of festivalYear.festivals) set.add(f.category);
    return ['all', ...Array.from(set)];
  }, [festivalYear]);

  return (
    <div className="space-y-4">
      {/* Daily civil holiday & Pambu-style festival reference strip (distinct from viratham) */}
      {(dayHolidays.length > 0 || dayFestivals.length > 0) && (
        <section
          aria-label="இன்றைய அரசு விடுமுறை மற்றும் பண்டிகை குறிப்பு"
          className={`grid gap-3 ${dayHolidays.length > 0 && dayFestivals.length > 0 ? 'md:grid-cols-2' : ''}`}
        >
          {dayHolidays.length > 0 && (
            <div className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4 space-y-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <Building2 size={16} className="text-[#254c42]" />
                இன்றைய தமிழ்நாடு அரசு விடுமுறை ({selectedIso})
              </h2>
              <ul className="space-y-2 text-sm">
                {dayHolidays.map((h) => {
                  const sb = scopeBadge(h);
                  return (
                    <li
                      key={`${h.date}-${h.id}`}
                      className="rounded-xl border border-stone-200 bg-white px-3 py-2 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-stone-900">{h.nameTa}</span>
                        <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${sb.cls}`}>
                          {sb.label}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600">
                        {h.nameEn} · {h.goRef}
                        {h.provisional && !h.noteTa ? ' · அறிவிப்பின்படி மாற்றத்திற்கு உட்பட்டது' : ''}
                      </p>
                      {h.noteTa && <p className="text-xs text-amber-900">{h.noteTa}</p>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {dayFestivals.length > 0 && (
            <div className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4 space-y-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <CalendarCheck2 size={16} className="text-[#254c42]" />
                பண்டிகை குறிப்பு · பாம்பு-வகை சென்னை ({selectedIso})
              </h2>
              <ul className="space-y-2 text-sm">
                {dayFestivals.map((f) => (
                  <li
                    key={`${f.date}-${f.id}`}
                    className="rounded-xl border border-stone-200 bg-white px-3 py-2 space-y-1"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold text-stone-900">{f.nameTa}</span>
                      <span className="text-[11px] text-stone-600">{f.tradition}</span>
                    </div>
                    <p className="text-xs text-stone-600">
                      {f.nameEn} · {FESTIVAL_CATEGORY_LABELS[f.category] ?? f.category}
                    </p>
                    {f.civilDateNoteTa && (
                      <p className="text-xs text-amber-900">{f.civilDateNoteTa}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* 1. Amirthadi Yogam (distinct from 27 nitya yogas) */}
      <section
        aria-label="அமிர்தாதி யோகம்"
        className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 font-bold text-stone-900">
            <Sparkles size={18} className="text-[#254c42]" />
            அமிர்தாதி யோகம் (அமிர்த / சித்த / மரண)
          </h2>
          <span className="text-xs text-stone-600">{methodLabel} · நட்சத்திரக் கடப்பு அடிப்படையில்</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {amirthadiSegments.map((seg) => (
            <div
              key={`${seg.start}-${seg.nakshatra1}`}
              className={`rounded-xl border px-3 py-2 text-sm ${amirthadiStyle(seg.yogaKey)}`}
            >
              <div className="flex items-center justify-between gap-2">
                <b>{seg.labelTamil}</b>
                <span className="text-xs opacity-80">{seg.nakshatraTamil}</span>
              </div>
              <p className="mt-1 text-xs tabular-nums opacity-90">
                {clock(seg.start)} – {clock(seg.end)}
              </p>
            </div>
          ))}
        </div>
        <p className="text-xs text-stone-600">
          {AMIRTHADI_CONVENTION_NOTE_TA}{' '}
          <a
            href={AMIRTHADI_SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-[#254c42]"
          >
            ஆதாரம்: Nava Panchangam
          </a>
        </p>
      </section>

      {/* 2. General Vivaha candidate windows (documented limited screen) */}
      <section
        aria-label="பொது விவாஹ முகூர்த்தத் திரை"
        className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 font-bold text-stone-900">
            <HeartHandshake size={18} className="text-[#254c42]" />
            பொது விவாஹ முகூர்த்தத் திரை (முதற்கட்ட வடிகட்டி)
          </h2>
          <span className="text-xs text-stone-600">{methodLabel} · பகல் ≥ 48 நிமிடம்</span>
        </div>

        {vivahaDay.eligible ? (
          <div className="rounded-xl border border-emerald-700/25 bg-emerald-50/70 p-3 space-y-2">
            <p className="text-sm font-bold text-emerald-950">
              பொதுத் தகுதி சாளரம் உள்ளது ({vivahaDay.windows.length})
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {vivahaDay.windows.map((w) => (
                <li
                  key={`${w.start}-${w.end}`}
                  className="rounded-lg border border-emerald-700/20 bg-white px-3 py-2 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <b className="tabular-nums text-stone-900">
                      {clock(w.start)} – {clock(w.end)}
                    </b>
                    <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-950">
                      {w.pakshaLabelTamil}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-stone-600 tabular-nums">
                    தொடர் நேரம்: {w.durationMinutes} நிமிடங்கள் (ராகு / எமகண்டம் விலக்கப்பட்டது)
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-1.5">
            <p className="text-sm font-semibold text-stone-800">
              இந்நாளில் பொது விவாஹ முதற்கட்டத் தகுதி சாளரம் இல்லை
            </p>
            <ul className="list-disc pl-5 text-xs text-stone-700 space-y-0.5">
              {vivahaDay.excludedReasonsTa.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="text-xs text-stone-600">
          {VIVAHA_DISCLAIMER_TA} ஆதாரம்:{' '}
          <a
            href={VIVAHA_SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-[#254c42]"
          >
            ePanchang Muhurtham
          </a>{' '}
          ·{' '}
          <a
            href={VIVAHA_REGIONAL_SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-[#254c42]"
          >
            DrikPanchang (பிராந்திய வேறுபாடுகள்)
          </a>
        </p>

        <details className="border-t border-stone-200 pt-3">
          <summary className="cursor-pointer text-sm font-bold text-[#254c42]">
            இம்மாத பொது விவாஹ தகுதி நாட்கள் ({vivahaMonthCandidates.length})
          </summary>
          {vivahaMonthCandidates.length > 0 ? (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-sm">
              {vivahaMonthCandidates.map((item) => {
                const pakshaLabel =
                  item.pakshaSummary === 'valarpirai'
                    ? 'வளர்பிறை'
                    : item.pakshaSummary === 'theipirai'
                      ? 'தேய்பிறை'
                      : 'வளர் + தேய்';
                return (
                  <li key={item.date}>
                    <button
                      type="button"
                      onClick={() => onSelectDate(item.date)}
                      className={
                        'w-full rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ' +
                        (item.date === selectedIso
                          ? 'border-[#254c42] bg-[#254c42] text-white'
                          : 'border-stone-200 bg-white hover:bg-amber-50 text-stone-900')
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold tabular-nums">{item.date}</span>
                        <span
                          className={
                            'text-[11px] ' +
                            (item.date === selectedIso ? 'text-emerald-100' : 'text-stone-600')
                          }
                        >
                          {pakshaLabel}
                        </span>
                      </div>
                      <span
                        className={
                          'block text-xs mt-0.5 tabular-nums ' +
                          (item.date === selectedIso ? 'text-emerald-50' : 'text-stone-600')
                        }
                      >
                        {item.windows.length} சாளரம் · மொத்தம்{' '}
                        {item.windows.reduce((s, w) => s + w.durationMinutes, 0)} நி.
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-stone-600">
              இந்த மாதத்தில் பொது முதற்கட்ட வடிகட்டியில் தேர்ந்தெடுக்கப்பட்ட நாட்கள் இல்லை.
            </p>
          )}
        </details>
      </section>

      {/* 3. Tamil Nadu Government Holidays (shared authoritative dataset) */}
      <details className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4">
        <summary className="cursor-pointer font-bold text-stone-900">
          தமிழ்நாடு அரசு விடுமுறைகள் · {selectedYear}{' '}
          {holidayYear.available
            ? `(${holidayYear.holidays.length} பொது/வங்கி${holidayYear.amendments.length > 0 ? ` + ${holidayYear.amendments.length} திருத்தம்` : ''})`
            : '(அதிகாரப்பூர்வ பட்டியல் இல்லை)'}
        </summary>
        {!holidayYear.available ? (
          <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            {holidayYear.messageTa}
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {holidayYear.source && (
              <p className="text-xs text-stone-600">
                ஆதாரம்:{' '}
                <a
                  href={holidayYear.source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#254c42]"
                >
                  {holidayYear.source.labelTa} ({holidayYear.source.goRef})
                </a>
              </p>
            )}
            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-stone-100 text-stone-800">
                  <tr>
                    <th className="px-3 py-2 whitespace-nowrap">தேதி</th>
                    <th className="px-3 py-2">விடுமுறை</th>
                    <th className="px-3 py-2 whitespace-nowrap">வகை</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 bg-white">
                  {holidayYear.holidays.map((h) => {
                    const sb = scopeBadge(h);
                    return (
                      <tr
                        key={`${h.date}-${h.id}`}
                        className={h.date === selectedIso ? 'bg-amber-50' : ''}
                      >
                        <td className="px-3 py-2 tabular-nums whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectDate(h.date)}
                            className="underline text-[#254c42] cursor-pointer"
                          >
                            {h.date}
                          </button>
                        </td>
                        <td className="px-3 py-2">
                          <b className="text-stone-900">{h.nameTa}</b>
                          <span className="block text-xs text-stone-600">
                            {h.nameEn}
                            {h.provisional ? ' · (மாற்றத்திற்கு உட்பட்டது)' : ''}
                          </span>
                          {h.noteTa && (
                            <span className="block text-xs text-amber-900 mt-0.5">{h.noteTa}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${sb.cls}`}>
                            {sb.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {holidayYear.amendments.length > 0 && (
              <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-3 space-y-2">
                <h3 className="text-xs font-bold text-violet-950">
                  அரசு / கல்வி நிறுவனங்களுக்கான தனித் திருத்த அறிவிப்பு
                </h3>
                {holidayYear.amendments.map((a) => (
                  <div key={a.id} className="text-xs text-stone-800 space-y-0.5">
                    <p>
                      <button
                        type="button"
                        onClick={() => onSelectDate(a.date)}
                        className="font-semibold underline text-[#254c42] tabular-nums cursor-pointer"
                      >
                        {a.date}
                      </button>{' '}
                      — <b>{a.nameTa}</b> ({a.goRef})
                    </p>
                    {a.noteTa && <p className="text-stone-700">{a.noteTa}</p>}
                    {a.sourceUrl && (
                      <a
                        href={a.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-[#254c42]"
                      >
                        மாநிலப் பல்கலைக்கழகச் சுற்றறிக்கை (PDF)
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}

            <p className="text-xs text-stone-600">{TN_HOLIDAYS_DISCLAIMER_TA}</p>
          </div>
        )}
      </details>

      {/* 4. Festival reference list (Pambu-style Chennai published reference) */}
      <details className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4">
        <summary className="cursor-pointer font-bold text-stone-900">
          பண்டிகை குறிப்புப் பட்டியல் · {FESTIVAL_REF_SOURCE_LABEL_TA} · {selectedYear}{' '}
          {festivalYear.available ? `(${visibleFestivals.length} / ${festivalYear.festivals.length})` : '(குறிப்பு இல்லை)'}
        </summary>
        {!festivalYear.available ? (
          <p className="mt-3 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700">
            பாம்பு-வகை சென்னை வெளியீட்டு பண்டிகை குறிப்புப் பட்டியல் தற்போது{' '}
            {FESTIVAL_REF_SUPPORTED_YEARS.length > 0
              ? `${Math.min(...FESTIVAL_REF_SUPPORTED_YEARS)}–${Math.max(...FESTIVAL_REF_SUPPORTED_YEARS)}`
              : '—'}{' '}
            ஆண்டுகளுக்கு மட்டுமே சேர்க்கப்பட்டுள்ளது.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setFestMonthFilter('current')}
                  aria-pressed={festMonthFilter === 'current'}
                  className={
                    'rounded-lg border px-2.5 py-1 cursor-pointer ' +
                    (festMonthFilter === 'current'
                      ? 'border-[#254c42] bg-[#254c42] text-white font-semibold'
                      : 'border-stone-300 bg-white text-stone-800')
                  }
                >
                  இம்மாதம் ({String(selectedMonth).padStart(2, '0')}/{selectedYear})
                </button>
                <button
                  type="button"
                  onClick={() => setFestMonthFilter('all')}
                  aria-pressed={festMonthFilter === 'all'}
                  className={
                    'rounded-lg border px-2.5 py-1 cursor-pointer ' +
                    (festMonthFilter === 'all'
                      ? 'border-[#254c42] bg-[#254c42] text-white font-semibold'
                      : 'border-stone-300 bg-white text-stone-800')
                  }
                >
                  முழு ஆண்டு ({festivalYear.festivals.length})
                </button>
              </div>
              <label className="flex items-center gap-1.5 text-xs text-stone-700">
                வகை
                <select
                  aria-label="பண்டிகை வகை"
                  value={festCategoryFilter}
                  onChange={(e) => setFestCategoryFilter(e.target.value)}
                  className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs"
                >
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>
                      {FESTIVAL_CATEGORY_LABELS[c] ?? c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {visibleFestivals.length === 0 ? (
              <p className="text-xs text-stone-600">
                தேர்ந்தெடுக்கப்பட்ட மாதம் / வகையில் பண்டிகை குறிப்புகள் இல்லை.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-stone-100 text-stone-800">
                    <tr>
                      <th className="px-3 py-2 whitespace-nowrap">தேதி</th>
                      <th className="px-3 py-2">பண்டிகை</th>
                      <th className="px-3 py-2">மரபு / வகை</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 bg-white">
                    {visibleFestivals.map((f) => (
                      <tr
                        key={`${f.date}-${f.id}`}
                        className={f.date === selectedIso ? 'bg-amber-50' : ''}
                      >
                        <td className="px-3 py-2 tabular-nums whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectDate(f.date)}
                            className="underline text-[#254c42] cursor-pointer"
                          >
                            {f.date}
                          </button>
                        </td>
                        <td className="px-3 py-2">
                          <b className="text-stone-900">{f.nameTa}</b>
                          <span className="block text-xs text-stone-600">{f.nameEn}</span>
                          {f.civilDateNoteTa && (
                            <span className="block text-xs text-amber-900 mt-0.5">
                              {f.civilDateNoteTa}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-xs text-stone-700">
                          <span className="block font-medium">{f.tradition}</span>
                          <span className="text-stone-500">
                            {FESTIVAL_CATEGORY_LABELS[f.category] ?? f.category}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="text-xs text-stone-600">
              {FESTIVAL_REF_DISCLAIMER_TA}{' '}
              <a
                href={FESTIVAL_REF_SOURCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-[#254c42]"
              >
                ஆதாரம்: ePanchang (பாம்பு-வகை சென்னை)
              </a>
            </p>
          </div>
        )}
      </details>
    </div>
  );
}
