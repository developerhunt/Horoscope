import React from 'react';
import {
  ABHIJIT_SOURCE_URL,
  AbhijitMuhurtham,
  ADVISORY_FAITH_DISCLAIMER_TA,
  BRAHMA_SOURCE_URL,
  BrahmaMuhurtham,
  DURMUHURTHAM_CONVENTION_TA,
  DURMUHURTHAM_SOURCE_URL,
  DurmuhurthamSlot,
  KARI_NAAL_SOURCE_URL,
  KariNaalInfo,
  THYAJYAM_CONVENTION_TA,
  THYAJYAM_SOURCE_URL,
  ThyajyamWindow,
} from './advisoryWindows';
import { AlertTriangle, Clock3, MoonStar, Sun } from 'lucide-react';

interface CalendarAdvisorySectionProps {
  methodLabel: string;
  tamilMonthName: string;
  brahma: BrahmaMuhurtham;
  abhijit: AbhijitMuhurtham;
  durmuhurtham: DurmuhurthamSlot[];
  thyajyam: ThyajyamWindow[];
  thyajyamUnavailableReasonTa?: string | null;
  kariNaal: KariNaalInfo;
  clock: (ms: number) => string;
}

export default function CalendarAdvisorySection({
  methodLabel,
  tamilMonthName,
  brahma,
  abhijit,
  durmuhurtham,
  thyajyam,
  thyajyamUnavailableReasonTa,
  kariNaal,
  clock,
}: CalendarAdvisorySectionProps) {
  return (
    <section
      aria-label="நாள் ஆலோசனை மற்றும் முகூர்த்த நேரங்கள்"
      className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4 space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold text-stone-900">
          <Clock3 size={18} className="text-[#254c42]" />
          நாள் ஆலோசனை &amp; முகூர்த்த நேரங்கள்
        </h2>
        <span className="text-xs text-stone-600">{methodLabel} · உள்ளூர் உதய / மறைவு</span>
      </div>

      {/* Kari Naal separate caution badge (independent of Vivaha screen) */}
      {kariNaal.isKariNaal && (
        <div
          role="note"
          className="rounded-xl border border-amber-600/40 bg-amber-50 px-3 py-2.5 text-sm text-amber-950 space-y-1"
        >
          <p className="flex flex-wrap items-center gap-2 font-bold">
            <AlertTriangle size={16} className="text-amber-700 shrink-0" />
            கரி நாள் ({tamilMonthName} {kariNaal.day})
          </p>
          <p className="text-xs text-amber-900">
            பாரம்பரிய வருஷாதி சூரிய மாதப் பட்டியல் குறிப்பு (விவாஹத் திரையிலிருந்து தனித்து காட்டப்படுகிறது).{' '}
            {kariNaal.variantNoteTa ?? ''}{' '}
            <a
              href={KARI_NAAL_SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-[#254c42]"
            >
              ஆதாரம்
            </a>
          </p>
        </div>
      )}

      {/* Brahma & Abhijit */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-emerald-700/20 bg-emerald-50/60 p-3 space-y-1.5">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-emerald-950">
            <MoonStar size={16} className="text-[#254c42]" />
            பிரம்ம முகூர்த்தம்
          </h3>
          {brahma.available && brahma.start !== null && brahma.end !== null ? (
            <>
              <p className="text-base font-bold tabular-nums text-stone-900">
                {clock(brahma.start)} – {clock(brahma.end)}
              </p>
              <p className="text-xs text-stone-600 tabular-nums">
                முந்தைய மறைவு → உதயம் 15 பகுதிகளில் 14-ஆம் பகுதி
                {brahma.fixedStart !== null && brahma.fixedEnd !== null && (
                  <> (நிலையான 96–48 நி. குறிப்பு: {clock(brahma.fixedStart)} – {clock(brahma.fixedEnd)})</>
                )}.{' '}
                <a
                  href={BRAHMA_SOURCE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#254c42]"
                >
                  ஆதாரம்
                </a>
              </p>
            </>
          ) : (
            <p className="text-xs text-stone-700">
              {brahma.noteTa}{' '}
              {brahma.fixedStart !== null && brahma.fixedEnd !== null && (
                <span className="tabular-nums block mt-1">
                  நிலையான 96–48 நி. குறிப்பு: {clock(brahma.fixedStart)} – {clock(brahma.fixedEnd)}.
                </span>
              )}{' '}
              <a
                href={BRAHMA_SOURCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-[#254c42]"
              >
                ஆதாரம்
              </a>
            </p>
          )}
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-3 space-y-1.5">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-stone-900">
            <Sun size={16} className="text-amber-700" />
            அபிஜித் முகூர்த்தம்
          </h3>
          {abhijit.available ? (
            <>
              <p className="text-base font-bold tabular-nums text-stone-900">
                {clock(abhijit.start)} – {clock(abhijit.end)}
              </p>
              {abhijit.overlapsRahu && abhijit.noteTa && (
                <p className="text-xs font-medium text-amber-900">{abhijit.noteTa}</p>
              )}
              <p className="text-xs text-stone-600">
                பகல் 15 பகுதிகளில் 8-ஆம் பகுதி.{' '}
                <a
                  href={ABHIJIT_SOURCE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#254c42]"
                >
                  ஆதாரம்
                </a>
              </p>
            </>
          ) : (
            <p className="text-sm text-stone-700">
              {abhijit.noteTa}{' '}
              <a
                href={ABHIJIT_SOURCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-[#254c42] text-xs"
              >
                ஆதாரம்
              </a>
            </p>
          )}
        </div>
      </div>

      {/* Durmuhurtham & Thyajyam */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-stone-200 bg-white p-3 space-y-2">
          <h3 className="text-sm font-bold text-stone-900">துர்முகூர்த்தம்</h3>
          <ul className="space-y-1 text-sm">
            {durmuhurtham.map((s) => (
              <li
                key={`${s.period}-${s.index1}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50/70 px-2.5 py-1.5 border border-amber-200/80"
              >
                <span className="font-semibold tabular-nums text-stone-900">
                  {clock(s.start)} – {clock(s.end)}
                </span>
                <span className="text-xs text-stone-700">
                  {s.period === 'day' ? `பகல் ${s.index1}/15` : `இரவு ${s.index1}/15`}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-stone-600">
            {DURMUHURTHAM_CONVENTION_TA}{' '}
            <a
              href={DURMUHURTHAM_SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-[#254c42]"
            >
              ஆதாரம்
            </a>
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-3 space-y-2">
          <h3 className="text-sm font-bold text-stone-900">தியாஜ்யம் / வர்ஜ்யம்</h3>
          {thyajyam.length > 0 ? (
            <ul className="space-y-1.5 text-sm">
              {thyajyam.map((w) => (
                <li
                  key={`${w.nakshatra1}-${w.rawStart}`}
                  className="rounded-lg bg-stone-50 px-2.5 py-1.5 border border-stone-200 space-y-0.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold tabular-nums text-stone-900">
                      {clock(w.displayStart)} – {clock(w.displayEnd)}
                    </span>
                    <span className="text-xs text-stone-700">
                      {w.nakshatraTamil} ({w.offsetGhatis}/60)
                    </span>
                  </div>
                  {w.clipped && (
                    <p className="text-[11px] text-stone-600 tabular-nums">
                      முழு நட்சத்திரக் கணிப்பு: {clock(w.rawStart)} – {clock(w.rawEnd)} (இன்றைய உதய நாளிற்குள் வெட்டப்பட்டது)
                    </p>
                  )}
                  {w.noteTa && <p className="text-[11px] text-amber-900">{w.noteTa}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-stone-600">
              {thyajyamUnavailableReasonTa ?? 'இந்த உதயம்–அடுத்த உதயம் இடைவெளியில் தியாஜ்யம் பகுதி இல்லை.'}
            </p>
          )}
          <p className="text-[11px] text-stone-600">
            {THYAJYAM_CONVENTION_TA}{' '}
            <a
              href={THYAJYAM_SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-[#254c42]"
            >
              ஆதாரம்
            </a>
          </p>
        </div>
      </div>

      <p className="text-xs text-stone-600 border-t border-stone-200 pt-2.5">
        {ADVISORY_FAITH_DISCLAIMER_TA}
      </p>
    </section>
  );
}
