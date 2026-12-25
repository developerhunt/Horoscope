import React from 'react';
import {
  AyanamInfo,
  buildMonthEventList,
  ChandrashtamamWindow,
  GowriSlot,
  GridDaySummary,
  HoraSlot,
  NokkuInfo,
  ObservanceBadge,
  SoolamInfo,
} from './observances';
import { TN_HOLIDAYS_SUPPORTED_YEARS } from './muhurtham';
import { Sparkles, Compass, Moon, Clock, CalendarDays } from 'lucide-react';

interface CalendarExtrasProps {
  ayanam: AyanamInfo;
  soolam: SoolamInfo;
  nokku: NokkuInfo;
  chandrashtamam: ChandrashtamamWindow[];
  observances: ObservanceBadge[];
  gowri: {
    day: GowriSlot[];
    night: GowriSlot[];
    nallaNeram: GowriSlot[];
  };
  horai: HoraSlot[];
  monthSummaries: Record<string, GridDaySummary>;
  selectedIso: string;
  clock: (ms: number) => string;
  onSelectDate: (iso: string) => void;
  placeZone: string;
  horizonLabel: string;
}

const badgeStyle = (cat: ObservanceBadge['category']) => {
  switch (cat) {
    case 'lunar':
      return 'bg-[#254c42]/10 text-[#1b3a32] border-[#254c42]/25';
    case 'solar':
      return 'bg-amber-100 text-amber-950 border-amber-400/50';
    case 'star':
      return 'bg-stone-100 text-stone-800 border-stone-300';
    default:
      return 'bg-emerald-50 text-emerald-950 border-emerald-300';
  }
};

export default function CalendarExtras({
  ayanam,
  soolam,
  nokku,
  chandrashtamam,
  observances,
  gowri,
  horai,
  monthSummaries,
  selectedIso,
  clock,
  onSelectDate,
  placeZone,
  horizonLabel,
}: CalendarExtrasProps) {
  const ritualBadges = observances.filter((b) => b.kind !== 'astro');
  const astroNotes = observances.filter((b) => b.kind === 'astro');

  const monthEvents = buildMonthEventList(monthSummaries);

  const dayHorai = horai.filter((h) => h.period === 'day');
  const nightHorai = horai.filter((h) => h.period === 'night');

  return (
    <div className="space-y-4">
      {/* Daily Observances / Viratham strip (strictly separated from astro-only notes) */}
      {(ritualBadges.length > 0 || astroNotes.length > 0) && (
        <section
          aria-label="இன்றைய விரத மற்றும் சிறப்பு நாட்கள்"
          className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4 space-y-3"
        >
          {ritualBadges.length > 0 && (
            <div>
              <h2 className="flex items-center gap-2 font-bold text-stone-900">
                <CalendarDays size={18} className="text-[#254c42]" />
                விரத &amp; சிறப்பு நாட்கள்
              </h2>
              <ul className="mt-2.5 space-y-2">
                {ritualBadges.map((b) => (
                  <li key={b.key} className="flex flex-wrap items-baseline gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm font-medium ${badgeStyle(b.category)}`}
                    >
                      <span aria-hidden="true">{b.symbol}</span>
                      {b.labelTamil}
                    </span>
                    <span className="text-xs text-stone-600">{b.ruleNoteTamil}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {astroNotes.length > 0 && (
            <div className={ritualBadges.length > 0 ? 'border-t border-stone-200 pt-2.5' : ''}>
              <h3 className="text-xs font-bold text-stone-600">
                திதி / நட்சத்திரக் குறிப்பு (வானியல் மட்டும் · விரத நாள் அல்ல)
              </h3>
              <ul className="mt-2 space-y-1.5">
                {astroNotes.map((b) => (
                  <li key={b.key} className="flex flex-wrap items-baseline gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-stone-300 bg-stone-50 px-2.5 py-0.5 text-xs font-medium text-stone-700">
                      <span aria-hidden="true">{b.symbol}</span>
                      {b.labelTamil}
                    </span>
                    <span className="text-xs text-stone-500">{b.ruleNoteTamil}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-xs text-stone-600">
            விரத நாட்கள் தர்மசிந்து / பஞ்சாங்க நியமங்களின் (பிரதோஷம், மத்யாஹ்னம், நிஷீதம்,
            சந்திரோதயம், பகல் சஷ்டி சேர்க்கை) அடிப்படையில் கணிக்கப்படுகின்றன. தமிழ்நாடு அரசு
            விடுமுறைகள் ({TN_HOLIDAYS_SUPPORTED_YEARS.length > 0
              ? `${Math.min(...TN_HOLIDAYS_SUPPORTED_YEARS)}–${Math.max(...TN_HOLIDAYS_SUPPORTED_YEARS)}`
              : '—'}) மற்றும் பண்டிகை குறிப்புகள் கீழே தனித்த பிரிவுகளில் காட்டப்படுகின்றன.
          </p>
        </section>
      )}

      {/* Compact traditional metadata row: Chandrashtamam, Soolam, Nokku Naal, Ayanam */}
      <section
        aria-label="சந்திராஷ்டமம், சூலம், நோக்கு நாள்"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-stone-700">
            <Moon size={16} className="text-[#254c42]" />
            சந்திராஷ்டமம்
          </h3>
          <div className="mt-2 space-y-1.5 text-sm">
            {chandrashtamam.map((seg) => (
              <div key={`${seg.moonSignIndex}-${seg.start}`}>
                <b className="text-stone-900">{seg.affectedRasiTamil}</b>
                {chandrashtamam.length > 1 && (
                  <span className="block text-xs text-stone-600 tabular-nums">
                    {clock(seg.start)} – {clock(seg.end)}
                  </span>
                )}
                <span className="block text-xs text-stone-600">
                  சந்திரன்: {seg.moonSignTamil} (8-ஆம் ராசி)
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-stone-700">
            <Compass size={16} className="text-[#254c42]" />
            சூலம் & பரிகாரம்
          </h3>
          <p className="mt-2 text-sm">
            <b className="text-stone-900">{soolam.direction}</b>
            <span className="block text-xs text-stone-600 mt-1">
              பரிகாரம்: {soolam.remedy}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-stone-700">
            <Sparkles size={16} className="text-[#254c42]" />
            நோக்கு நாள்
          </h3>
          <p className="mt-2 text-sm">
            <b className="text-stone-900">{nokku.labelTamil}</b>
            <span className="block text-xs text-stone-600 mt-1">{nokku.summaryTamil}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-stone-700">
            <Clock size={16} className="text-[#254c42]" />
            அயனம்
          </h3>
          <p className="mt-2 text-sm">
            <b className="text-stone-900">{ayanam.labelTamil}</b>
            <span className="block text-xs text-stone-600 mt-1">{ayanam.labelEnglish}</span>
          </p>
        </div>
      </section>

      {/* Gowri Nalla Neram summary (local solar-based, excluding Rahu/Yama overlaps) */}
      <section
        aria-label="கௌரி நல்ல நேரம்"
        className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-bold text-stone-900">கௌரி நல்ல நேரம் (உள்ளூர் உதயம் அடிப்படையில்)</h2>
          <span className="text-xs text-stone-600">
            {placeZone} · {horizonLabel}
          </span>
        </div>
        {gowri.nallaNeram.length > 0 ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {gowri.nallaNeram.map((slot) => (
              <div
                key={slot.part}
                className="rounded-xl border border-emerald-700/20 bg-emerald-50/70 px-3 py-2 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <b className="text-emerald-950">{slot.labelTamil}</b>
                  <span className="text-xs text-emerald-900/80">{slot.noteTamil}</span>
                </div>
                <p className="mt-1 font-semibold tabular-nums text-stone-900">
                  {clock(slot.start)} – {clock(slot.end)}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-stone-700">
            ராகு காலம் / எமகண்டம் விலக்கிய சுப கௌரி பகுதி இல்லை.
          </p>
        )}
        <p className="mt-2 text-xs text-stone-600">
          ராகு காலம் மற்றும் எமகண்டத்துடன் மோதாத சுப கௌரி நேரங்கள் மட்டுமே இங்கு காட்டப்படுகின்றன.
          அச்சிடப்பட்ட நாட்காட்டி நிலையான &ldquo;நல்ல நேரம்&rdquo; அட்டவணை பதிப்பிற்குப் பதிப்பு மாறுபடும்.
        </p>

        {/* Full Day & Night Gowri Table */}
        <details className="mt-3 border-t border-stone-200 pt-3">
          <summary className="cursor-pointer text-sm font-bold text-[#254c42]">
            முழு கௌரி பஞ்சாங்கம் (பகல் 8 & இரவு 8 பகுதிகள்)
          </summary>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {[
              { title: 'பகல் கௌரி (உதயம் → மறைவு)', rows: gowri.day },
              { title: 'இரவு கௌரி (மறைவு → அடுத்த உதயம்)', rows: gowri.night },
            ].map(({ title, rows }) => (
              <div key={title} className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <caption className="bg-stone-100 px-3 py-2 text-left font-bold text-stone-800">
                    {title}
                  </caption>
                  <tbody className="divide-y divide-stone-200">
                    {rows.map((slot) => (
                      <tr
                        key={slot.part}
                        className={
                          slot.auspicious && !slot.overlapsRahuOrYama
                            ? 'bg-emerald-50/60'
                            : !slot.auspicious
                              ? 'bg-amber-50/40'
                              : ''
                        }
                      >
                        <td className="px-3 py-2 tabular-nums whitespace-nowrap text-stone-800">
                          {clock(slot.start)} – {clock(slot.end)}
                        </td>
                        <td className="px-2 py-2 font-semibold">
                          <span
                            className={
                              slot.auspicious ? 'text-emerald-900' : 'text-amber-900'
                            }
                          >
                            {slot.labelTamil}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-xs text-stone-600">
                          {slot.conflictName ?? slot.noteTamil}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </details>
      </section>

      {/* Planetary Horai (24 solar hours) */}
      <details className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4">
        <summary className="cursor-pointer font-bold text-stone-900">
          கிரக ஹோரை அட்டவணை (பகல் 12 & இரவு 12)
        </summary>
        <p className="mt-2 text-xs text-stone-600">
          உள்ளூர் சூரிய உதயம் முதல் அடுத்த உதயம் வரை பகல்/இரவு 12 சம பகுதிகளாகப் பிரிக்கப்பட்டு
          கிழமை அதிபதி வரிசையில் கணிக்கப்பட்டுள்ளது.
        </p>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {[
            { title: 'பகல் ஹோரை', rows: dayHorai },
            { title: 'இரவு ஹோரை', rows: nightHorai },
          ].map(({ title, rows }) => (
            <div key={title} className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full text-left text-xs sm:text-sm">
                <caption className="bg-stone-100 px-3 py-2 text-left font-bold text-stone-800">
                  {title}
                </caption>
                <tbody className="divide-y divide-stone-200">
                  {rows.map((h) => (
                    <tr key={h.hour}>
                      <td className="px-3 py-1.5 tabular-nums whitespace-nowrap text-stone-700">
                        {clock(h.start)} – {clock(h.end)}
                      </td>
                      <td className="px-3 py-1.5 font-semibold text-stone-900">{h.lord}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </details>

      {/* Month Observances quick jump list (all distinct verified ritual events) */}
      {monthEvents.length > 0 && (
        <details className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4">
          <summary className="cursor-pointer font-bold text-stone-900">
            இம்மாத விரத &amp; சிறப்பு நாட்கள் பட்டியல் ({monthEvents.length})
          </summary>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            {monthEvents.map(({ iso, badge }) => (
              <li key={`${iso}-${badge.key}`}>
                <button
                  type="button"
                  onClick={() => onSelectDate(iso)}
                  aria-current={iso === selectedIso ? 'date' : undefined}
                  className={
                    'w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ' +
                    (iso === selectedIso
                      ? 'border-[#254c42] bg-[#254c42] text-white'
                      : 'border-stone-200 bg-white hover:bg-amber-50 text-stone-900')
                  }
                >
                  <span className="truncate font-medium">
                    <span aria-hidden="true" className="mr-1.5">
                      {badge.symbol}
                    </span>
                    {badge.labelTamil}
                  </span>
                  <span
                    className={
                      'tabular-nums text-xs shrink-0 ' +
                      (iso === selectedIso ? 'text-emerald-100' : 'text-stone-600')
                    }
                  >
                    {iso}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="text-xs text-stone-600">
        குறிப்பு: ஜோதிடம் மற்றும் விரதக் குறிப்புகள் பாரம்பரிய நம்பிக்கை அடிப்படையிலான வழிகாட்டுதல் மட்டுமே.
      </p>
    </div>
  );
}
