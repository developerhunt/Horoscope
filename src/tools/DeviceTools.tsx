import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Pause, Play, RotateCcw, Timer } from 'lucide-react';

const cardCls = 'rounded-2xl border border-stone-300 bg-[#fffdf6] p-4 space-y-3';
const btnCls =
  'inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 hover:bg-stone-50 disabled:opacity-40';
const primaryBtnCls =
  'inline-flex items-center gap-1.5 rounded-lg bg-[#254c42] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1d3b33] disabled:opacity-40';

function fmtMs(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((clamped % 1000) / 100);
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0
    ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}.${tenths}`
    : `${pad(mins)}:${pad(secs)}.${tenths}`;
}

function playGentleAlert() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 528;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    window.setTimeout(() => ctx.close().catch(() => {}), 500);
  } catch {
    // Gracefully silent when audio context is blocked
  }
}

export function DeviceTools() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <StopwatchCard />
        <CountdownCard />
      </div>
      <CompassCard />
    </div>
  );
}

function StopwatchCard() {
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const baseElapsedRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    let rafId = 0;
    const tick = () => {
      if (startedAtRef.current !== null) {
        setElapsedMs(baseElapsedRef.current + (performance.now() - startedAtRef.current));
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [running]);

  const handleToggle = () => {
    if (running) {
      if (startedAtRef.current !== null) {
        baseElapsedRef.current += performance.now() - startedAtRef.current;
        startedAtRef.current = null;
        setElapsedMs(baseElapsedRef.current);
      }
      setRunning(false);
    } else {
      startedAtRef.current = performance.now();
      setRunning(true);
    }
  };

  const handleReset = () => {
    setRunning(false);
    startedAtRef.current = null;
    baseElapsedRef.current = 0;
    setElapsedMs(0);
    setLaps([]);
  };

  const handleLap = () => {
    const cur =
      running && startedAtRef.current !== null
        ? baseElapsedRef.current + (performance.now() - startedAtRef.current)
        : baseElapsedRef.current;
    setLaps((prev) => [cur, ...prev.slice(0, 19)]);
  };

  return (
    <section className={cardCls} aria-labelledby="tool-sw-heading">
      <h2 id="tool-sw-heading" className="text-base font-bold text-stone-900">
        நிறுத்தக் கடிகாரம் (Stopwatch)
      </h2>
      <p
        aria-live="off"
        data-testid="stopwatch-display"
        className="rounded-xl bg-stone-100 border border-stone-200 px-4 py-4 text-center text-3xl font-bold tabular-nums text-stone-900"
      >
        {fmtMs(elapsedMs)}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryBtnCls} onClick={handleToggle}>
          {running ? <Pause size={14} /> : <Play size={14} />}
          {running ? 'நிறுத்து' : elapsedMs > 0 ? 'தொடர்' : 'தொடங்கு'}
        </button>
        <button type="button" className={btnCls} disabled={elapsedMs === 0} onClick={handleLap}>
          சுற்று (Lap)
        </button>
        <button type="button" className={btnCls} disabled={elapsedMs === 0 && !running} onClick={handleReset}>
          <RotateCcw size={14} />
          மீட்டமை
        </button>
      </div>
      {laps.length > 0 && (
        <ol className="max-h-36 overflow-y-auto space-y-1 text-xs tabular-nums border-t border-stone-200 pt-2">
          {laps.map((lap, idx) => (
            <li key={`${lap}-${idx}`} className="flex justify-between px-1">
              <span className="text-stone-600">சுற்று {laps.length - idx}</span>
              <strong className="text-stone-900">{fmtMs(lap)}</strong>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function CountdownCard() {
  const [minutesInput, setMinutesInput] = useState('1');
  const [secondsInput, setSecondsInput] = useState('0');
  const [remainingMs, setRemainingMs] = useState(60000);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const baseRemRef = useRef(60000);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    let rafId = 0;
    const tick = () => {
      if (startedAtRef.current !== null) {
        const next = baseRemRef.current - (performance.now() - startedAtRef.current);
        if (next <= 0) {
          baseRemRef.current = 0;
          startedAtRef.current = null;
          setRemainingMs(0);
          setRunning(false);
          setDone(true);
          playGentleAlert();
          return;
        }
        setRemainingMs(next);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [running]);

  const applyPreset = useCallback((mRaw: string, sRaw: string) => {
    const m = Math.max(0, Math.floor(Number(mRaw) || 0));
    const s = Math.max(0, Math.min(59, Math.floor(Number(sRaw) || 0)));
    const total = (m * 60 + s) * 1000;
    setRunning(false);
    setDone(false);
    startedAtRef.current = null;
    baseRemRef.current = total;
    setRemainingMs(total);
  }, []);

  const handleToggle = () => {
    if (running) {
      if (startedAtRef.current !== null) {
        baseRemRef.current = Math.max(0, baseRemRef.current - (performance.now() - startedAtRef.current));
        startedAtRef.current = null;
        setRemainingMs(baseRemRef.current);
      }
      setRunning(false);
    } else if (baseRemRef.current > 0) {
      setDone(false);
      startedAtRef.current = performance.now();
      setRunning(true);
    }
  };

  return (
    <section className={cardCls} aria-labelledby="tool-timer-heading">
      <h2 id="tool-timer-heading" className="flex items-center gap-1.5 text-base font-bold text-stone-900">
        <Timer size={16} className="text-[#254c42]" />
        கவுண்டவுன் டைமர்
      </h2>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          நிமிடம்
          <input
            type="number"
            inputMode="numeric"
            min="0"
            max="999"
            disabled={running}
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
            value={minutesInput}
            onChange={(e) => {
              setMinutesInput(e.target.value);
              applyPreset(e.target.value, secondsInput);
            }}
          />
        </label>
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          விநாடி
          <input
            type="number"
            inputMode="numeric"
            min="0"
            max="59"
            disabled={running}
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
            value={secondsInput}
            onChange={(e) => {
              setSecondsInput(e.target.value);
              applyPreset(minutesInput, e.target.value);
            }}
          />
        </label>
      </div>
      <p className="rounded-xl bg-stone-100 border border-stone-200 px-4 py-3 text-center text-3xl font-bold tabular-nums text-stone-900">
        {fmtMs(remainingMs)}
      </p>
      {done && (
        <p role="alert" className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-950">
          நேரம் முடிந்தது!
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryBtnCls} disabled={remainingMs === 0 && !running} onClick={handleToggle}>
          {running ? <Pause size={14} /> : <Play size={14} />}
          {running ? 'நிறுத்து' : 'தொடங்கு'}
        </button>
        <button type="button" className={btnCls} onClick={() => applyPreset(minutesInput, secondsInput)}>
          <RotateCcw size={14} />
          மீட்டமை
        </button>
      </div>
    </section>
  );
}

const CARDINALS_TA = ['வடக்கு', 'வடகிழக்கு', 'கிழக்கு', 'தென்கிழக்கு', 'தெற்கு', 'தென்மேற்கு', 'மேற்கு', 'வடமேற்கு'];

interface DeviceOrientationEvtWithWebkit extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

function CompassCard() {
  const supported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  const [status, setStatus] = useState<'idle' | 'listening' | 'denied' | 'no_sensor'>('idle');
  const [heading, setHeading] = useState<number | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const handleEnable = async () => {
    if (!supported) {
      setStatus('no_sensor');
      return;
    }
    try {
      const ctor = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof ctor.requestPermission === 'function') {
        const res = await ctor.requestPermission();
        if (res !== 'granted') {
          setStatus('denied');
          return;
        }
      }
    } catch {
      setStatus('denied');
      return;
    }

    cleanupRef.current?.();
    let gotReading = false;
    const onOrientation = (evt: Event) => {
      const e = evt as DeviceOrientationEvtWithWebkit;
      let deg: number | null = null;
      if (typeof e.webkitCompassHeading === 'number' && Number.isFinite(e.webkitCompassHeading)) {
        deg = e.webkitCompassHeading;
      } else if (e.absolute && typeof e.alpha === 'number' && Number.isFinite(e.alpha)) {
        deg = (360 - e.alpha) % 360;
      }
      if (deg !== null) {
        gotReading = true;
        setHeading(Math.round(((deg % 360) + 360) % 360));
        setStatus('listening');
      }
    };

    window.addEventListener('deviceorientationabsolute', onOrientation, true);
    window.addEventListener('deviceorientation', onOrientation, true);
    setStatus('listening');

    const fallbackTimer = window.setTimeout(() => {
      if (!gotReading) setStatus('no_sensor');
    }, 2500);

    cleanupRef.current = () => {
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('deviceorientationabsolute', onOrientation, true);
      window.removeEventListener('deviceorientation', onOrientation, true);
    };
  };

  const cardinal =
    heading !== null ? CARDINALS_TA[Math.round(heading / 45) % 8] : null;

  return (
    <section className={cardCls} aria-labelledby="tool-compass-heading">
      <h2 id="tool-compass-heading" className="flex items-center gap-1.5 text-base font-bold text-stone-900">
        <Compass size={16} className="text-[#254c42]" />
        திசைகாட்டி (உண்மையான சென்சார் மட்டும்)
      </h2>
      {heading !== null ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-1">
          <p className="text-3xl font-bold tabular-nums text-emerald-950">{heading}°</p>
          <p className="text-sm font-semibold text-stone-800">{cardinal}</p>
        </div>
      ) : (
        <p role="status" className="rounded-xl bg-stone-100 border border-stone-200 p-3 text-xs text-stone-700">
          {status === 'denied'
            ? 'சென்சார் அனுமதி மறுக்கப்பட்டது. போலித் திசை எதுவும் காட்டப்படவில்லை.'
            : status === 'no_sensor'
              ? 'இந்தச் சாதனம் / உலாவியில் உண்மையான திசைகாட்டி (DeviceOrientation) சென்சார் கிடைக்கவில்லை. போலித் திசை காட்டப்படவில்லை.'
              : 'திசைகாட்டியைப் பயன்படுத்த உங்கள் அனுமதியுடன் சென்சார் இயக்கப்படும். டெஸ்க்டாப் உலாவிகளில் காந்த சென்சார் இல்லாதிருக்கலாம்.'}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryBtnCls} onClick={handleEnable} disabled={!supported}>
          <Compass size={14} />
          சென்சார் அனுமதித்து இயக்கு
        </button>
        {status === 'listening' && (
          <button
            type="button"
            className={btnCls}
            onClick={() => {
              cleanupRef.current?.();
              cleanupRef.current = null;
              setHeading(null);
              setStatus('idle');
            }}
          >
            நிறுத்து
          </button>
        )}
      </div>
    </section>
  );
}
