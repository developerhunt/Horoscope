import React, { useState, useRef } from 'react';
import { HoroscopeInput, HoroscopeData } from './types';
import { requestHoroscope } from './data/requestHoroscope';
import { InputForm } from './components/InputForm';
import { JathagamLayout } from './components/JathagamLayout';
import { MarriageMatchingTab } from './components/MarriageMatchingTab';
import { exportToPdf } from './utils/pdfExport';
import { ArrowLeft, Check, Download, Compass, Sparkles, Heart } from 'lucide-react';

const CalendarView = React.lazy(() => import('./calendar/CalendarView'));
const ToolsView = React.lazy(() => import('./tools/ToolsView'));
const PanchapakshiView = React.lazy(() => import('./panchapakshi/PanchapakshiView'));
const LibraryView = React.lazy(() => import('./library/LibraryView'));
const GocaraView = React.lazy(() => import('./gocara/GocaraView'));

export default function App() {
  const [activeTab, setActiveTab] = useState<'horoscope' | 'compatibility' | 'calendar' | 'tools' | 'panchapakshi' | 'gocara' | 'library'>('horoscope');

  const [formData, setFormData] = useState<HoroscopeInput>({
    name: '',
    gender: 'ஆண்',
    fatherName: '',
    motherName: '',
    dob: '',
    tob: '',
    pob: '',
    lat: undefined,
    lon: undefined
  });
  
  const [horoscopeData, setHoroscopeData] = useState<HoroscopeData | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [includePrivate, setIncludePrivate] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [showPdfSuccess, setShowPdfSuccess] = useState(false);
  const [generationStepText, setGenerationStepText] = useState('');

  const jathagamContainerRef = useRef<HTMLDivElement>(null);

  const [generationError, setGenerationError] = useState('');
  const handleFormSubmit = async (data: HoroscopeInput) => {
    setIsGenerating(true);
    setFormData(data);
    setGenerationError('');
    setHoroscopeData(null);
    setIncludePrivate(false);
    setGenerationStepText('ஜாதகம் கணிக்கப்படுகிறது…');
    try {
      setHoroscopeData(await requestHoroscope(data));
      setTimeout(() => jathagamContainerRef.current?.scrollIntoView({ behavior: 'smooth' }), 150);
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : 'மீண்டும் முயற்சிக்கவும்.');
    } finally {
      setIsGenerating(false);
      setGenerationStepText('');
    }
  };

  // Handle PDF Export
  const handleDownloadPdf = async () => {
    if (!horoscopeData) return;
    setIsDownloadingPdf(true);

    const safeName = (formData.name || 'Jathagam').replace(/\s+/g, '_');
    const fileName = `${safeName}_Thirukanidappadi_Jathagam.pdf`;

    const success = await exportToPdf(horoscopeData, fileName, includePrivate);
    setIsDownloadingPdf(false);

    if (!success) setGenerationError('PDF உருவாக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.');
    if (success) {
      setShowPdfSuccess(true);
      setTimeout(() => setShowPdfSuccess(false), 3500);
    }
  };

  return (
    <div className="min-h-screen h-auto bg-[#FDF7E3] text-stone-900 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950 overflow-x-hidden overflow-y-visible">
      
      {/* Top Minimal Bar */}
      <header className="border-b border-stone-400/80 bg-[#FDF7E3]/80 backdrop-blur-md px-4 py-2.5 sticky top-0 z-50 no-print">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          
          {/* Logo & Title */}
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold text-amber-700 font-tamil">௨</span>
            <div className="flex flex-col">
              <span className="font-bold text-sm sm:text-base text-stone-900 font-tamil">
                திருக்கணித ஜோதிட கணிப்பான்
              </span>
              <span className="text-[10px] text-amber-700/80 font-tamil hidden sm:inline">
                வேத ஜோதிடம் & திருமணப் பொருத்தம்
              </span>
            </div>
          </div>

          {/* Navigation Tab Switcher */}
          <div className="flex flex-wrap items-center gap-1 bg-[#FFFDF7] border border-stone-400 p-1 rounded-xl shadow-inner">
            <button type="button" aria-pressed={activeTab === 'calendar'}
              className={'rounded-lg px-3 py-2 text-xs font-semibold ' + (activeTab === 'calendar' ? 'bg-[#254c42] text-white' : '')}
              onClick={() => setActiveTab('calendar')}>நாட்காட்டி</button>
            <button type="button" aria-pressed={activeTab === 'tools'}
              className={'rounded-lg px-3 py-2 text-xs font-semibold ' + (activeTab === 'tools' ? 'bg-[#254c42] text-white' : '')}
              onClick={() => setActiveTab('tools')}>கருவிகள்</button>
            <button type="button" aria-pressed={activeTab === 'panchapakshi'}
              className={'rounded-lg px-3 py-2 text-xs font-semibold font-tamil ' + (activeTab === 'panchapakshi' ? 'bg-[#254c42] text-white' : '')}
              onClick={() => setActiveTab('panchapakshi')}>பஞ்சபட்சி</button>
            <button type="button" aria-pressed={activeTab === 'gocara'}
              className={'rounded-lg px-3 py-2 text-xs font-semibold font-tamil ' + (activeTab === 'gocara' ? 'bg-[#254c42] text-white' : '')}
              onClick={() => setActiveTab('gocara')}>ராசிபலன் / கோச்சாரம்</button>
            <button type="button" aria-pressed={activeTab === 'library'}
              className={'rounded-lg px-3 py-2 text-xs font-semibold font-tamil ' + (activeTab === 'library' ? 'bg-[#254c42] text-white' : '')}
              onClick={() => setActiveTab('library')}>திருக்குறள்</button>
            <button
              type="button"
              onClick={() => setActiveTab('horoscope')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-tamil flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'horoscope'
                  ? 'bg-amber-500 text-slate-950 shadow-md'
                  : 'text-stone-700 hover:text-stone-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>தனிநபர் ஜாதகம்</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('compatibility')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-tamil flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'compatibility'
                  ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 shadow-md font-bold'
                  : 'text-stone-700 hover:text-stone-900'
              }`}
            >
              <Heart className="w-3.5 h-3.5" />
              <span>திருமணப் பொருத்தம் (10 Porutham)</span>
            </button>
          </div>

          {/* Action Button for Horoscope PDF */}
          {activeTab === 'horoscope' && horoscopeData && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-stone-200 text-stone-900 text-xs font-medium flex items-center gap-1 transition-all cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>விபரம் மாற்ற</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isDownloadingPdf}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-md transition-all cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloadingPdf ? 'தயாராகிறது...' : 'PDF அறிக்கை'}</span>
              </button>
            </div>
          )}

        </div>
      </header>

      {/* PDF Download Success Toast */}
      {showPdfSuccess && (
        <div className="fixed top-14 right-4 z-50 bg-[#FDF7E3] border border-emerald-500/60 text-emerald-900 px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 text-xs animate-in fade-in slide-in-from-top-2 duration-200">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>PDF பதிவிறக்கம் தொடங்கியது.</span>
        </div>
      )}

      {/* Main Content Area */}
      {activeTab === 'horoscope' && generationError && <p role="alert" className="text-center text-red-900">{generationError}</p>}
      <main className="flex-1 w-full max-w-5xl mx-auto pb-16 overflow-visible">
        
        {activeTab === 'horoscope' ? (
          <>
            {/* STATE 1: Clean Input Form */}
            <section className="no-print">
              <InputForm
                initialValues={formData}
                onSubmit={handleFormSubmit}
                isGenerating={isGenerating}
              />

              {/* Progress Status Pill during generation */}
              {isGenerating && generationStepText && (
                <div className="max-w-md mx-auto -mt-3 mb-6 px-4">
                  <div className="bg-[#FFFDF7] border border-amber-500/40 rounded-xl p-3 text-center shadow-lg flex items-center justify-center gap-2.5 text-xs text-amber-900 font-tamil animate-pulse">
                    <Compass className="w-4 h-4 text-amber-700 animate-spin" />
                    <span>{generationStepText}</span>
                  </div>
                </div>
              )}
            </section>

            {/* STATE 2: Generated Horoscope View (Classic A4 Template) */}
            {horoscopeData && (
              <section className="mt-2 animate-in fade-in duration-300">
                {horoscopeData.dsPredictions?.intimacy && <label className="mx-auto flex max-w-[860px] items-center gap-2 px-3 text-sm">
                  <input type="checkbox" checked={includePrivate} onChange={e => setIncludePrivate(e.target.checked)} />
                  அந்தரங்கப் பகுதியை PDF அறிக்கையில் சேர்க்கவும்
                </label>}
                <JathagamLayout
                  data={horoscopeData}
                  containerRef={jathagamContainerRef}
                  onDownloadPdf={handleDownloadPdf}
                  isDownloadingPdf={isDownloadingPdf}
                />
              </section>
            )}
          </>
        ) : activeTab === 'calendar' ? (
          <React.Suspense fallback={<p role="status">நாட்காட்டி திறக்கிறது…</p>}><CalendarView /></React.Suspense>
        ) : activeTab === 'tools' ? (
          <React.Suspense fallback={<p role="status">கருவிகள் திறக்கின்றன…</p>}><ToolsView /></React.Suspense>
        ) : activeTab === 'panchapakshi' ? (
          <React.Suspense fallback={<p role="status">பஞ்சபட்சி திறக்கிறது…</p>}><PanchapakshiView /></React.Suspense>
        ) : activeTab === 'gocara' ? (
          <React.Suspense fallback={<p role="status">கோச்சாரம் திறக்கிறது…</p>}><GocaraView /></React.Suspense>
        ) : activeTab === 'library' ? (
          <React.Suspense fallback={<p role="status">திருக்குறள் திறக்கிறது…</p>}><LibraryView /></React.Suspense>
        ) : (
          /* TAB 2: MARRIAGE COMPATIBILITY ENGINE */
          <section className="animate-in fade-in duration-300">
            <MarriageMatchingTab onBackToSingle={() => setActiveTab('horoscope')} />
          </section>
        )}

      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-stone-400 py-4 text-center text-xs text-stone-700 no-print">
        திருக்கணித முறைப்படி துல்லியமாக கணிக்கப்பட்ட ஜாதக கட்டங்கள் & திருமணப் பொருத்த அமைப்பு • Classic Vedic Astrology Engine
      </footer>

    </div>
  );
}
