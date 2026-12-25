import React, { useMemo, useState } from 'react';
import {
  ActivityKey,
  BirdKey,
  PANCHAPAKSHI_META,
  PanchangamMethod,
  PhaseOverride,
  birdForStarIndex,
  computeDailyPanchapakshi,
  formatSpanInZone,
  formatTimeInZone,
  getLocalTodayIso,
} from './engine';
import { MIN, MAX, places } from '../calendar/panchangam';

const ACTIVITY_STYLES: Record<ActivityKey, string> = {
  eat: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  rule: 'bg-amber-50 text-amber-900 border-amber-300',
  walk: 'bg-sky-50 text-sky-900 border-sky-200',
  sleep: 'bg-stone-100 text-stone-800 border-stone-300',
  die: 'bg-rose-50 text-rose-900 border-rose-200',
};

function clampIso(iso: string): string {
  if (iso < MIN) return MIN;
  if (iso > MAX) return MAX;
  return iso;
}

export default function PanchapakshiView() {
  const [placeIndex, setPlaceIndex] = useState(0);
  const place = places[placeIndex] ?? places[0];

  const [dateIso, setDateIso] = useState(() => clampIso(getLocalTodayIso(places[0].zone)));
  const [method, setMethod] = useState<PanchangamMethod>('drik');
  const [phaseOverride, setPhaseOverride] = useState<PhaseOverride>('auto');
  const [selectionMode, setSelectionMode] = useState<'bird' | 'star'>('bird');
  const [selectedBird, setSelectedBird] = useState<BirdKey>('vulture');
  const [starIndex1, setStarIndex1] = useState<number>(1);

  const computed = useMemo(() => {
    try {
      const result = computeDailyPanchapakshi({
        iso: dateIso,
        place,
        method,
        phaseOverride,
        bird: selectionMode === 'bird' ? selectedBird : null,
        starIndex1: selectionMode === 'star' ? starIndex1 : null,
      });
      return { result, error: '' };
    } catch (err) {
      return {
        result: null,
        error: err instanceof Error ? err.message : 'கணிப்பில் பிழை ஏற்பட்டது.',
      };
    }
  }, [dateIso, place, method, phaseOverride, selectionMode, selectedBird, starIndex1]);

  const data = computed.result;
  const starMappedBird = birdForStarIndex(starIndex1);

  const renderTable = (
    heading: string,
    subtitle: string,
    regionId: string,
    jamams: NonNullable<typeof data>['dayJamams'],
  ) => {
    if (!data) return null;
    return (
      <section
        aria-labelledby={regionId}
        className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm sm:p-5"
      >
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={regionId} className="font-tamil text-base font-bold text-[#254c42] sm:text-lg">
            {heading}
          </h2>
          <p className="font-tamil text-xs text-stone-600">{subtitle}</p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-stone-200">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-stone-300 bg-[#F4ECD3] text-stone-900">
                <th scope="col" className="px-3 py-2.5 font-tamil font-bold">
                  ஜாமம் & நேரம்
                </th>
                {data.birdOrder.map((bird) => {
                  const isChosen = bird === data.selectedBird;
                  const isPadu = bird === data.paduBird;
                  return (
                    <th
                      key={bird}
                      scope="col"
                      className={`px-3 py-2.5 text-center font-tamil font-bold ${
                        isChosen ? 'bg-[#254c42] text-white' : ''
                      }`}
                    >
                      <span className="block">{data.birdLabels[bird]}</span>
                      {isChosen && (
                        <span className="mt-0.5 block text-[10px] font-normal text-amber-200">
                          தேர்ந்த பட்சி
                        </span>
                      )}
                      {isPadu && (
                        <span
                          className={`mt-0.5 block text-[10px] font-semibold ${
                            isChosen ? 'text-rose-200' : 'text-rose-700'
                          }`}
                        >
                          படு பட்சி
                        </span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {jamams.map((slot) => (
                <tr key={slot.index} className="border-b border-stone-200 last:border-b-0">
                  <th
                    scope="row"
                    className="whitespace-nowrap bg-[#FDF7E3]/70 px-3 py-2.5 font-tamil font-semibold text-stone-800"
                  >
                    <span className="block">ஜாமம் {slot.index}</span>
                    <span className="block font-sans text-xs font-normal text-stone-600 tabular-nums">
                      {formatSpanInZone(slot.startMs, slot.endMs, data.zone, data.iso)}
                    </span>
                  </th>
                  {data.birdOrder.map((bird) => {
                    const act = slot.activities[bird];
                    const isChosen = bird === data.selectedBird;
                    return (
                      <td
                        key={bird}
                        className={`px-2 py-2 text-center ${
                          isChosen ? 'bg-emerald-50/70 ring-1 ring-inset ring-[#254c42]/20' : ''
                        }`}
                      >
                        <span
                          className={`inline-block min-w-[64px] rounded-md border px-2 py-1 font-tamil text-xs font-semibold ${ACTIVITY_STYLES[act]}`}
                        >
                          {data.activityLabels[act]}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3 py-5 sm:px-4">
      <section
        aria-labelledby="panchapakshi-heading"
        className="rounded-2xl border border-stone-300 bg-[#FFFDF6] p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1
              id="panchapakshi-heading"
              className="font-tamil text-xl font-bold text-[#254c42] sm:text-2xl"
            >
              பஞ்சபட்சி அட்டவணை
            </h1>
            <p className="mt-1 font-tamil text-xs text-stone-700 sm:text-sm">
              அகஸ்தியர் பஞ்சபட்சி சாஸ்திரம் (1879) — 5 முதன்மைப் பகல்/இரவு ஜாமங்கள் மட்டும்
            </p>
          </div>
          <div
            role="group"
            aria-label="பஞ்சாங்க முறை"
            className="flex rounded-xl border border-stone-300 bg-[#FDF7E3] p-1"
          >
            <button
              type="button"
              aria-pressed={method === 'drik'}
              onClick={() => setMethod('drik')}
              className={`rounded-lg px-3 py-1.5 font-tamil text-xs font-semibold transition-colors ${
                method === 'drik'
                  ? 'bg-[#254c42] text-white'
                  : 'text-stone-700 hover:bg-amber-100/70'
              }`}
            >
              திருக்கணிதம்
            </button>
            <button
              type="button"
              aria-pressed={method === 'vakya'}
              onClick={() => setMethod('vakya')}
              className={`rounded-lg px-3 py-1.5 font-tamil text-xs font-semibold transition-colors ${
                method === 'vakya'
                  ? 'bg-[#254c42] text-white'
                  : 'text-stone-700 hover:bg-amber-100/70'
              }`}
            >
              வாக்கியம்
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="pp-date"
              className="mb-1 block font-tamil text-xs font-semibold text-stone-800"
            >
              தேதி
            </label>
            <input
              id="pp-date"
              type="date"
              min={MIN}
              max={MAX}
              value={dateIso}
              onChange={(e) => {
                if (e.target.value) setDateIso(e.target.value);
              }}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#254c42] focus:outline-none focus:ring-2 focus:ring-[#254c42]/20"
            />
          </div>

          <div>
            <label
              htmlFor="pp-place"
              className="mb-1 block font-tamil text-xs font-semibold text-stone-800"
            >
              இடம்
            </label>
            <select
              id="pp-place"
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

          <div>
            <label
              htmlFor="pp-phase"
              className="mb-1 block font-tamil text-xs font-semibold text-stone-800"
            >
              பக்ஷம் (பிறை)
            </label>
            <select
              id="pp-phase"
              value={phaseOverride}
              onChange={(e) => setPhaseOverride(e.target.value as PhaseOverride)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-tamil text-sm text-stone-900 focus:border-[#254c42] focus:outline-none focus:ring-2 focus:ring-[#254c42]/20"
            >
              <option value="auto">
                தானியங்கி ({data ? (data.derivedPhase === 'waxing' ? 'வளர்பிறை' : 'தேய்பிறை') : 'உதய திதி'})
              </option>
              <option value="waxing">வளர்பிறை (சுக்ல பக்ஷம்)</option>
              <option value="waning">தேய்பிறை (கிருஷ்ண பக்ஷம்)</option>
            </select>
          </div>

          <div>
            <span className="mb-1 block font-tamil text-xs font-semibold text-stone-800">
              பட்சி தேர்வு முறை
            </span>
            <div className="flex rounded-lg border border-stone-300 bg-[#FDF7E3] p-0.5">
              <button
                type="button"
                aria-pressed={selectionMode === 'bird'}
                onClick={() => setSelectionMode('bird')}
                className={`flex-1 rounded-md px-2 py-1.5 font-tamil text-xs font-semibold ${
                  selectionMode === 'bird' ? 'bg-[#254c42] text-white' : 'text-stone-700'
                }`}
              >
                நேரடி பட்சி
              </button>
              <button
                type="button"
                aria-pressed={selectionMode === 'star'}
                onClick={() => setSelectionMode('star')}
                className={`flex-1 rounded-md px-2 py-1.5 font-tamil text-xs font-semibold ${
                  selectionMode === 'star' ? 'bg-[#254c42] text-white' : 'text-stone-700'
                }`}
              >
                நட்சத்திரம்
              </button>
            </div>
          </div>
        </div>

        {/* Bird or Star selector */}
        <div className="mt-4 rounded-xl border border-stone-200 bg-[#FDF7E3]/70 p-3">
          {selectionMode === 'bird' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 font-tamil text-xs font-semibold text-stone-800">
                பட்சி:
              </span>
              {PANCHAPAKSHI_META.birdOrder.map((b) => (
                <button
                  key={b}
                  type="button"
                  aria-pressed={selectedBird === b}
                  onClick={() => setSelectedBird(b)}
                  className={`rounded-lg border px-3 py-1.5 font-tamil text-xs font-semibold transition-colors ${
                    selectedBird === b
                      ? 'border-[#254c42] bg-[#254c42] text-white'
                      : 'border-stone-300 bg-white text-stone-800 hover:bg-amber-50'
                  }`}
                >
                  {PANCHAPAKSHI_META.birdLabels[b]}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="pp-star"
                className="font-tamil text-xs font-semibold text-stone-800"
              >
                ஜென்ம நட்சத்திரம் (1879 அத். 8 மரபு):
              </label>
              <select
                id="pp-star"
                value={starIndex1}
                onChange={(e) => setStarIndex1(Number(e.target.value))}
                className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-tamil text-sm text-stone-900 focus:border-[#254c42] focus:outline-none"
              >
                {PANCHAPAKSHI_META.nakshatras.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {idx + 1}. {name} → {PANCHAPAKSHI_META.birdLabels[birdForStarIndex(idx + 1)]}
                  </option>
                ))}
              </select>
              <span className="font-tamil text-xs text-stone-700">
                பொருந்தும் பட்சி:{' '}
                <strong className="text-[#254c42]">
                  {PANCHAPAKSHI_META.birdLabels[starMappedBird]}
                </strong>
              </span>
              <p className="w-full font-tamil text-[11px] text-stone-600">
                குறிப்பு: 1879 நூலின் அத்தியாயம் 8-இன் நட்சத்திரக் குழு (1–5 வல்லூறு, 6–11 ஆந்தை, 12–16 காகம்,
                17–21 கோழி, 22–27 மயில்) பக்ஷம் வாரியாகப் பிரிக்கப்படவில்லை. பிற மரபுகளில் மாறுபாடு இருக்கும்.
              </p>
            </div>
          )}
        </div>
      </section>

      {computed.error && (
        <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 font-tamil text-sm text-rose-900">
          {computed.error}
        </p>
      )}

      {data && (
        <>
          {/* Summary strip */}
          <section
            aria-label="பஞ்சபட்சி சுருக்கம்"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="rounded-xl border border-stone-300 bg-[#FFFDF6] p-3.5">
              <div className="font-tamil text-xs text-stone-600">கிழமை & பக்ஷம்</div>
              <div className="mt-1 font-tamil text-sm font-bold text-stone-900">
                {data.weekdayLabelTa} · {data.phase === 'waxing' ? 'வளர்பிறை' : 'தேய்பிறை'}
              </div>
              <div className="mt-0.5 font-tamil text-[11px] text-stone-600">
                {data.phaseOverridden ? 'கையால் தேர்வு செய்யப்பட்டது' : 'உதய திதியிலிருந்து கணிக்கப்பட்டது'}
              </div>
            </div>

            <div className="rounded-xl border border-stone-300 bg-[#FFFDF6] p-3.5">
              <div className="font-tamil text-xs text-stone-600">தேர்ந்த பட்சி</div>
              <div className="mt-1 font-tamil text-base font-bold text-[#254c42]">
                {data.selectedBirdLabelTa}
              </div>
              <div className="mt-0.5 font-tamil text-[11px] text-stone-600">
                {data.selectedStarIndex1
                  ? `நட்சத்திரம்: ${PANCHAPAKSHI_META.nakshatras[data.selectedStarIndex1 - 1]}`
                  : 'நேரடி பட்சி தேர்வு'}
              </div>
            </div>

            <div className="rounded-xl border border-stone-300 bg-[#FFFDF6] p-3.5">
              <div className="font-tamil text-xs text-stone-600">இன்றைய படு பட்சி</div>
              <div className="mt-1 font-tamil text-base font-bold text-rose-800">
                {data.paduBirdLabelTa}
              </div>
              <div className="mt-0.5 font-tamil text-[11px] text-stone-600">
                {data.phase === 'waxing' ? 'வளர்பிறை' : 'தேய்பிறை'} {data.weekdayLabelTa}
              </div>
            </div>

            <div className="rounded-xl border border-stone-300 bg-[#FFFDF6] p-3.5">
              <div className="font-tamil text-xs text-stone-600">உதயம் / அஸ்தமனம் / மறுஉதயம்</div>
              <div className="mt-1 font-sans text-xs font-semibold text-stone-900 tabular-nums sm:text-sm">
                {formatTimeInZone(data.riseMs, data.zone, data.iso)} /{' '}
                {formatTimeInZone(data.setMs, data.zone, data.iso)} /{' '}
                {formatTimeInZone(data.nextRiseMs, data.zone, data.iso)}
              </div>
              <div className="mt-0.5 font-tamil text-[11px] text-stone-600">
                {data.placeName} · {data.zone} · {data.sunriseBasisLabelTa}
              </div>
            </div>
          </section>

          {renderTable(
            'பகல் ஜாமம் (5 சமப் பிரிவுகள்)',
            `சூரிய உதயம் ${formatTimeInZone(data.riseMs, data.zone, data.iso)} → அஸ்தமனம் ${formatTimeInZone(data.setMs, data.zone, data.iso)}`,
            'pp-day-heading',
            data.dayJamams,
          )}

          {renderTable(
            'இரவு ஜாமம் (5 சமப் பிரிவுகள்)',
            `அஸ்தமனம் ${formatTimeInZone(data.setMs, data.zone, data.iso)} → அடுத்த உதயம் ${formatTimeInZone(data.nextRiseMs, data.zone, data.iso)}`,
            'pp-night-heading',
            data.nightJamams,
          )}

          {/* Legend */}
          <section
            aria-label="செயல் குறிப்புகள்"
            className="rounded-xl border border-stone-300 bg-[#FFFDF6] p-3.5 font-tamil text-xs text-stone-700"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-stone-900">செயல்கள்:</span>
              {PANCHAPAKSHI_META.activityOrder.map((a) => (
                <span
                  key={a}
                  className={`rounded-md border px-2 py-0.5 font-semibold ${ACTIVITY_STYLES[a]}`}
                >
                  {data.activityLabels[a]}
                </span>
              ))}
            </div>
          </section>

          {/* Source & cultural disclaimer */}
          <section
            aria-labelledby="pp-source-heading"
            className="space-y-2 rounded-2xl border border-amber-300/80 bg-[#FDF7E3] p-4 font-tamil text-xs text-stone-700"
          >
            <h2 id="pp-source-heading" className="text-sm font-bold text-stone-900">
              ஆதாரமும் பொறுப்புத்துறப்பும்
            </h2>
            <p>
              <strong>கலாச்சார நம்பிக்கை குறிப்பு:</strong> பஞ்சபட்சி என்பது பாரம்பரிய ஜோதிட/கலாச்சார
              நம்பிக்கை அட்டவணை மட்டுமே. இது உடல்நலம், ஆயுள்/இறப்பு, நிதி, அல்லது சட்ட முடிவுகளைக்
              கணிக்கும் அறிவியல் கருவி அல்ல.
            </p>
            <p>
              <strong>மூல ஆதாரம்:</strong> {data.source.edition} (
              <a
                href={data.source.scan}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#254c42]"
              >
                Archive.org ஸ்கேன்
              </a>
              ). வரம்பு: 5 முதன்மைப் பகல்/இரவு ஜாமங்கள் மட்டுமே; அபகார/அந்தர உபகாலங்கள் சேர்க்கப்படவில்லை.
            </p>
            <p>{data.source.note}</p>
            {!data.validation.physicalScanIndependentlyVerified && (
              <p className="font-medium text-amber-900">
                சரிபார்ப்புக் குறிப்பு: {data.validation.combinations} அட்டவணை இடங்களும் சுழற்சி/வரிசை
                முரண்பாடற்றவை எனத் தானியங்கியாகச் சரிபார்க்கப்பட்டன; அசல் அச்சுப் பிரதி (physical scan)
                தனித்தனியாக இன்னும் சரிபார்க்கப்படவில்லை.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
