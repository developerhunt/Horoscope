import React, { useState } from 'react';
import { Calculator, Clock, Ruler, ShieldCheck } from 'lucide-react';
import { FinanceTools } from './FinanceTools';
import { EverydayTools } from './EverydayTools';
import { DeviceTools } from './DeviceTools';

type ToolGroup = 'finance' | 'everyday' | 'device';

export default function ToolsView() {
  const [group, setGroup] = useState<ToolGroup>('finance');

  return (
    <section className="p-3 sm:p-6 space-y-4" aria-label="கருவிகள்">
      <header className="bg-[#254c42] text-white rounded-2xl px-5 py-6 sm:px-8 space-y-2">
        <h1 className="text-2xl font-bold">தமிழ் கருவிகள்</h1>
        <p className="text-sm text-emerald-50">
          ஆஃப்லைன் நிதி, நில அளவீடு, தேதி வித்தியாசம், BMI மற்றும் கடிகாரக் கருவிகள்
        </p>
        <p className="flex items-center gap-1.5 text-xs text-emerald-100">
          <ShieldCheck size={14} className="shrink-0" />
          உங்கள் உள்ளீடுகள் எதுவும் சேவையகத்திற்கு அனுப்பப்படாது — அனைத்துக் கணக்கீடுகளும் உலாவியிலேயே இயங்குகின்றன.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="கருவி பிரிவுகள்"
        className="flex flex-wrap gap-1.5 rounded-xl border border-stone-300 bg-[#fffdf6] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={group === 'finance'}
          onClick={() => setGroup('finance')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
            group === 'finance' ? 'bg-[#254c42] text-white' : 'text-stone-700 hover:bg-stone-100'
          }`}
        >
          <Calculator size={14} />
          நிதி &amp; வரி
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={group === 'everyday'}
          onClick={() => setGroup('everyday')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
            group === 'everyday' ? 'bg-[#254c42] text-white' : 'text-stone-700 hover:bg-stone-100'
          }`}
        >
          <Ruler size={14} />
          தேதி, நிலம் &amp; BMI
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={group === 'device'}
          onClick={() => setGroup('device')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
            group === 'device' ? 'bg-[#254c42] text-white' : 'text-stone-700 hover:bg-stone-100'
          }`}
        >
          <Clock size={14} />
          கடிகாரம் &amp; திசைகாட்டி
        </button>
      </div>

      {group === 'finance' && <FinanceTools />}
      {group === 'everyday' && <EverydayTools />}
      {group === 'device' && <DeviceTools />}
    </section>
  );
}
