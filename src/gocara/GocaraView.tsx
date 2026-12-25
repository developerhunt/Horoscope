import React, { useMemo, useState } from 'react';
import { Temporal } from '@js-temporal/polyfill';
import {
  ALL_PLANETS,
  GOCARA_META,
  NodeMode,
  PEYARCHI_PLANETS,
  computeDailyGocara,
  findSignIngresses,
  formatIngressDateTime,
  getLocalNowParts,
  localDateTimeToEpochMs,
} from './engine';
import { places } from '../calendar/panchangam';

type RangeMode = 'daily' | 'week' | 'month' | 'peyarchi';

function badgeStyle(covered: boolean, favourable: boolean | null): string {
  if (!covered) return 'bg-stone-100 text-stone-700 border-stone-300';
  if (favourable) return 'bg-emerald-50 text-emerald-900 border-emerald-300';
  return 'bg-amber-50 text-amber-900 border-amber-300';
}

export default function GocaraView() {
  const [placeIndex, setPlaceIndex] = useState(0);
  const place = places[placeIndex] ?? places[0];

  const [natalMoonSign0, setNatalMoonSign0] = useState(0); // 0 = Mesham
  const [dateIso, setDateIso] = useState(() => getLocalNowParts(places[0].zone).dateIso);
  const [timeStr, setTimeStr] = useState(() => getLocalNowParts(places[0].zone).timeStr);
  const [nodeMode, setNodeMode] = useState<NodeMode>('mean');
  const [rangeMode, setRangeMode] = useState<RangeMode>('daily');

  const snapshotResult = useMemo(() => {
    try {
      const snapshot = computeDailyGocara({
        dateIso,
        timeStr,
        place,
        natalMoonSign0,
        nodeMode,
      });
      return { snapshot, error: '' };
    } catch (err) {
      return {
        snapshot: null,
        error: err instanceof Error ? err.message : 'கோச்சாரக் கணிப்பில் பிழை ஏற்பட்டது.',
      };
    }
  }, [dateIso, timeStr, place, natalMoonSign0, nodeMode]);

  const ingressResult = useMemo(() => {
    if (rangeMode === 'daily') return null;
    try {
      const base = Temporal.PlainDate.from(dateIso);
      let startMs: number;
      let endMs: number;
      let planets = ALL_PLANETS;
      let labelTa: string;

      if (rangeMode === 'week') {
        startMs = localDateTimeToEpochMs(dateIso, '00:00', place.zone);
        endMs = localDateTimeToEpochMs(base.add({ days: 7 }).toString(), '00:00', place.zone);
        labelTa = `${dateIso} → ${base.add({ days: 7 }).toString()} (7 நாட்கள்)`;
      } else if (rangeMode === 'month') {
        startMs = localDateTimeToEpochMs(dateIso, '00:00', place.zone);
        endMs = localDateTimeToEpochMs(base.add({ days: 30 }).toString(), '00:00', place.zone);
        labelTa = `${dateIso} → ${base.add({ days: 30 }).toString()} (30 நாட்கள்)`;
      } else {
        const yStart = `${base.year - 1}-01-01`;
        const yEnd = `${base.year + 2}-12-31`;
        startMs = localDateTimeToEpochMs(yStart, '00:00', place.zone);
        endMs = localDateTimeToEpochMs(yEnd, '23:59', place.zone);
        planets = PEYARCHI_PLANETS;
        labelTa = `${yStart} → ${yEnd} (குரு / சனி / ராகு–கேது பெயர்ச்சிகள்)`;
      }

      const events = findSignIngresses({
        startMs,
        endMs,
        natalMoonSign0,
        planets,
        nodeMode,
      });
      return { events, labelTa, error: '' };
    } catch (err) {
      return {
        events: [],
        labelTa: '',
        error: err instanceof Error ? err.message : 'பெயர்ச்சிக் கணிப்பில் பிழை ஏற்பட்டது.',
      };
    }
  }, [rangeMode, dateIso, place, natalMoonSign0, nodeMode]);

  const snap = snapshotResult.snapshot;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3 py-5 sm:px-4">
      {/* Header & Controls */}
      <section
        aria-labelledby="gocara-heading"
        className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1
              id="gocara-heading"
              className="font-tamil text-xl font-bold text-[#254c42] sm:text-2xl"
            >
              ராசிபலன் / கோச்சாரம்
            </h1>
            <p className="mt-1 font-tamil text-xs text-stone-700 sm:text-sm">
              ஜென்ம சந்திர ராசி அடிப்படையிலான உண்மையான நிரயனக் (Lahiri) கோச்சார நிலைகள் · பிருஹத் சம்ஹிதை 104.4
            </p>
          </div>

          <div
            role="group"
            aria-label="ராகு/கேது கணிப்பு முறை"
            className="flex rounded-xl border border-stone-300 bg-[#FDF7E3] p-1"
          >
            <button
              type="button"
              aria-pressed={nodeMode === 'mean'}
              onClick={() => setNodeMode('mean')}
              className={`rounded-lg px-2.5 py-1.5 font-tamil text-xs font-semibold ${
                nodeMode === 'mean' ? 'bg-[#254c42] text-white' : 'text-stone-700'
              }`}
            >
              சராசரி (Mean)
            </button>
            <button
              type="button"
              aria-pressed={nodeMode === 'true'}
              onClick={() => setNodeMode('true')}
              className={`rounded-lg px-2.5 py-1.5 font-tamil text-xs font-semibold ${
                nodeMode === 'true' ? 'bg-[#254c42] text-white' : 'text-stone-700'
              }`}
            >
              உண்மை (True)
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="gc-moon-sign"
              className="mb-1 block font-tamil text-xs font-semibold text-stone-800"
            >
              ஜென்ம ராசி (சந்திரன்)
            </label>
            <select
              id="gc-moon-sign"
              value={natalMoonSign0}
              onChange={(e) => setNatalMoonSign0(Number(e.target.value))}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-tamil text-sm text-stone-900 focus:border-[#254c42] focus:outline-none focus:ring-2 focus:ring-[#254c42]/20"
            >
              {GOCARA_META.rasisTa.map((name, i) => (
                <option key={name} value={i}>
                  {i + 1}. {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="gc-date"
              className="mb-1 block font-tamil text-xs font-semibold text-stone-800"
            >
              தேதி
            </label>
            <input
              id="gc-date"
              type="date"
              value={dateIso}
              onChange={(e) => {
                if (e.target.value) setDateIso(e.target.value);
              }}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#254c42] focus:outline-none focus:ring-2 focus:ring-[#254c42]/20"
            />
          </div>

          <div>
            <label
              htmlFor="gc-time"
              className="mb-1 block font-tamil text-xs font-semibold text-stone-800"
            >
              நேரம்
            </label>
            <input
              id="gc-time"
              type="time"
              value={timeStr}
              onChange={(e) => {
                if (e.target.value) setTimeStr(e.target.value);
              }}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#254c42] focus:outline-none focus:ring-2 focus:ring-[#254c42]/20"
            />
          </div>

          <div>
            <label
              htmlFor="gc-place"
              className="mb-1 block font-tamil text-xs font-semibold text-stone-800"
            >
              இடம்
            </label>
            <select
              id="gc-place"
              value={placeIndex}
              onChange={(e) => setPlaceIndex(Number(e.target.value))}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-tamil text-sm text-stone-900 focus:border-[#254c42] focus:outline-none focus:ring-2 focus:ring-[#254c42]/20"
            >
              {places.map((p, i) => (
                <option key={p.name} value={i}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* View range tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {([
            ['daily', 'இன்றைய கோச்சாரம்'],
            ['week', 'வாரம் (7 நாட்கள்)'],
            ['month', 'மாதம் (30 நாட்கள்)'],
            ['peyarchi', 'குரு / சனி / ராகு–கேது பெயர்ச்சி'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={rangeMode === key}
              onClick={() => setRangeMode(key)}
              className={`rounded-lg px-3 py-1.5 font-tamil text-xs font-semibold ${
                rangeMode === key
                  ? 'bg-[#254c42] text-white'
                  : 'border border-stone-300 bg-white text-stone-800 hover:bg-amber-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {snapshotResult.error && (
        <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 font-tamil text-sm text-rose-900">
          {snapshotResult.error}
        </p>
      )}

      {/* Saturn cultural label strip */}
      {snap && (
        <section
          aria-label="சனி பெயர்ச்சி கலாச்சாரக் குறிப்பு"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="rounded-xl border border-stone-300 bg-[#FFFDF6] p-3.5">
            <div className="font-tamil text-xs text-stone-600">தேர்ந்த சந்திர ராசி & இடம்</div>
            <div className="mt-1 font-tamil text-sm font-bold text-[#254c42]">
              {snap.natalMoonSignTa} · {snap.placeName}
            </div>
            <div className="mt-0.5 font-sans text-[11px] text-stone-600">
              {snap.dateIso} {snap.timeStr} ({snap.zone})
            </div>
          </div>

          <div className="rounded-xl border border-stone-300 bg-[#FFFDF6] p-3.5">
            <div className="font-tamil text-xs text-stone-600">ஏழரைச் சனி / அஷ்டமச் சனி (கலாச்சாரக் குறிப்பு)</div>
            <div className="mt-1 font-tamil text-sm font-bold text-stone-900">
              {snap.saturnLabels.isSadeSati
                ? snap.saturnLabels.sadeSatiPhaseTa
                : snap.saturnLabels.isAshtamaSaturn
                  ? snap.saturnLabels.ashtamaLabelTa
                  : `சனி ${snap.saturnLabels.houseFromMoon}-ஆம் இடம் (${snap.saturnLabels.saturnSignTa})`}
            </div>
            <div className="mt-0.5 font-tamil text-[11px] text-stone-600">
              {snap.saturnLabels.noteTa}
            </div>
          </div>

          <div className="rounded-xl border border-stone-300 bg-[#FFFDF6] p-3.5">
            <div className="font-tamil text-xs text-stone-600">அயனாம்சம் (Lahiri)</div>
            <div className="mt-1 font-sans text-sm font-bold text-stone-900 tabular-nums">
              {snap.ayanamsaDms}
            </div>
            <div className="mt-0.5 font-tamil text-[11px] text-stone-600">
              {snap.nodeMode === 'mean' ? 'சராசரி ராகு/கேது (Mean Node)' : 'உண்மை ராகு/கேது (True Node)'}
            </div>
          </div>
        </section>
      )}

      {/* Daily planet table */}
      {rangeMode === 'daily' && snap && (
        <section
          aria-labelledby="gc-daily-heading"
          className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="gc-daily-heading" className="font-tamil text-base font-bold text-[#254c42] sm:text-lg">
              கோச்சார கிரக நிலைகள் ({snap.natalMoonSignTa} ராசிக்கு)
            </h2>
            <p className="font-tamil text-xs text-stone-600">
              சூத்திரம்: ((கோச்சார ராசி − சந்திர ராசி + 12) mod 12) + 1
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-stone-200">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-stone-300 bg-[#F4ECD3] text-stone-900">
                  <th scope="col" className="px-3 py-2.5 font-tamil font-bold">கிரகம்</th>
                  <th scope="col" className="px-3 py-2.5 font-tamil font-bold">கோச்சார ராசி</th>
                  <th scope="col" className="px-3 py-2.5 font-tamil font-bold">பாகை (DMS)</th>
                  <th scope="col" className="px-3 py-2.5 text-center font-tamil font-bold">வீடு</th>
                  <th scope="col" className="px-3 py-2.5 font-tamil font-bold">BS 104.4 வகைப்பாடு</th>
                </tr>
              </thead>
              <tbody>
                {snap.planets.map((row) => (
                  <tr key={row.planet} className="border-b border-stone-200 last:border-b-0">
                    <th scope="row" className="px-3 py-2.5 font-tamil font-semibold text-stone-900">
                      {row.planetTa}
                      {row.isRetrograde && (
                        <span className="ml-1.5 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                          வக்ரம்
                        </span>
                      )}
                    </th>
                    <td className="px-3 py-2.5 font-tamil text-stone-900">{row.transitSignTa}</td>
                    <td className="px-3 py-2.5 font-sans tabular-nums text-stone-700">{row.dms}</td>
                    <td className="px-3 py-2.5 text-center font-sans font-bold tabular-nums text-[#254c42]">
                      {row.house}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 font-tamil text-xs font-semibold ${badgeStyle(
                          row.coveredBySource,
                          row.favourable,
                        )}`}
                      >
                        {row.classificationTa}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Ingress / Peyarchi list */}
      {rangeMode !== 'daily' && ingressResult && (
        <section
          aria-labelledby="gc-ingress-heading"
          className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="gc-ingress-heading" className="font-tamil text-base font-bold text-[#254c42] sm:text-lg">
              உண்மையான ராசி பெயர்ச்சிகள் ({ingressResult.events.length})
            </h2>
            <p className="font-tamil text-xs text-stone-600">
              {ingressResult.labelTa} · {place.zone}
            </p>
          </div>

          {ingressResult.error && (
            <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 font-tamil text-xs text-rose-900">
              {ingressResult.error}
            </p>
          )}

          {ingressResult.events.length === 0 ? (
            <p className="font-tamil text-sm text-stone-600">
              இந்தக் கால அளவில் ராசி மாற்றம் (பெயர்ச்சி) இல்லை.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-stone-300 bg-[#F4ECD3] text-stone-900">
                    <th scope="col" className="px-3 py-2.5 font-tamil font-bold">தேதி & உள்ளூர் நேரம்</th>
                    <th scope="col" className="px-3 py-2.5 font-tamil font-bold">கிரகம்</th>
                    <th scope="col" className="px-3 py-2.5 font-tamil font-bold">மாற்றம்</th>
                    <th scope="col" className="px-3 py-2.5 text-center font-tamil font-bold">புதிய வீடு</th>
                    <th scope="col" className="px-3 py-2.5 font-tamil font-bold">BS 104.4 வகைப்பாடு</th>
                  </tr>
                </thead>
                <tbody>
                  {ingressResult.events.map((ev) => (
                    <tr key={`${ev.planet}-${ev.atMs}`} className="border-b border-stone-200 last:border-b-0">
                      <td className="whitespace-nowrap px-3 py-2.5 font-sans text-xs tabular-nums text-stone-800 sm:text-sm">
                        {formatIngressDateTime(ev.atMs, place.zone)}
                      </td>
                      <th scope="row" className="px-3 py-2.5 font-tamil font-semibold text-stone-900">
                        {ev.planetTa}
                        {ev.isRetrograde && (
                          <span className="ml-1.5 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                            வக்ரம்
                          </span>
                        )}
                      </th>
                      <td className="px-3 py-2.5 font-tamil text-stone-800">
                        {ev.fromSignTa} → <strong>{ev.toSignTa}</strong>
                      </td>
                      <td className="px-3 py-2.5 text-center font-sans font-bold tabular-nums text-[#254c42]">
                        {ev.toHouse}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 font-tamil text-xs font-semibold ${badgeStyle(
                            ev.coveredBySource,
                            ev.favourable,
                          )}`}
                        >
                          {ev.classificationTa}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Source & Method Disclaimer */}
      <section
        aria-labelledby="gc-source-heading"
        className="space-y-2 rounded-2xl border border-amber-300/80 bg-[#FDF7E3] p-4 font-tamil text-xs text-stone-700"
      >
        <h2 id="gc-source-heading" className="text-sm font-bold text-stone-900">
          ஆதாரம், கணிப்பு முறை மற்றும் பொறுப்புத்துறப்பு
        </h2>
        <p>
          <strong>மூல நூல்:</strong> {GOCARA_META.source.author} — {GOCARA_META.source.work},
          அத்தியாயம் {GOCARA_META.source.chapter}, ஸ்லோகம் {GOCARA_META.source.verse} (
          {GOCARA_META.source.edition}).{' '}
          <a
            href={GOCARA_META.source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[#254c42]"
          >
            ஆங்கில மொழிபெயர்ப்பு
          </a>{' '}
          ·{' '}
          <a
            href={GOCARA_META.source.sanskrit}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[#254c42]"
          >
            சமஸ்கிருத மூலம்
          </a>
        </p>
        <p>
          <strong>கணிப்பு முறை:</strong> {GOCARA_META.method}. தேர்ந்த ஜென்ம சந்திர ராசியைக் கொண்டு
          (லக்னம் அல்லது சூரிய ராசி அல்ல) கணிக்கப்படுகிறது.
        </p>
        <p>
          <strong>குறிப்பு:</strong> இவை பாரம்பரிய நம்பிக்கை வகைப்பாடுகள் மட்டுமே; உறுதிப்படுத்தப்பட்ட
          நிகழ்வுக் கணிப்புகள், செல்வம்/ஆரோக்கியம்/திருமண முடிவுகள் அல்லது சதவீத மதிப்பெண்கள் அல்ல.
          பிருஹத் சம்ஹிதை 104.4-இல் ராகு/கேதுவிற்கு சுப/அசுப வகைப்பாடு வழங்கப்படவில்லை.
        </p>
      </section>
    </div>
  );
}
