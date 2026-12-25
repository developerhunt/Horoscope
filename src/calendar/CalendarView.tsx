import DayTools from './DayTools';
import CalendarExtras from './CalendarExtras';
import CalendarAdvisorySection from './CalendarAdvisorySection';
import CalendarBatchSections from './CalendarBatchSections';
import {
  computeAbhijitMuhurtham,
  computeBrahmaMuhurtham,
  computeDurmuhurtham,
  computeThyajyamWindows,
  evaluateKariNaal,
} from './advisoryWindows';
import { resolveFullNakshatraSpans, resolvePreviousSunset } from './advisorySpanHelper';
import {
  buildAmirthadiSegments,
  evaluateVivahaCandidates,
  findSolarSignTransitions,
  getFestivalReferencesForDate,
  getTnHolidaysForDate,
  VivahaEvaluation,
} from './muhurtham';
import {
  ayanamForMonth,
  buildDayLimbTimeline,
  buildDayWindows,
  buildMonthGridSummaries,
  chandrashtamamForTimeline,
  evaluateDayObservances,
  formatDayGridAriaLabel,
  formatDayGridTitle,
  gowriSchedule,
  HorizonMode,
  nokkuForStar,
  OBSERVANCE_LEGEND,
  planetaryHorai,
  solarLunarTimes,
  soolamForWeekday,
} from './observances';
import React, { useEffect, useMemo, useState } from 'react';
import { Temporal } from '@js-temporal/polyfill';
import { Sunrise, Sunset, Moon, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  cycleYears,
  inTamilYear,
  dailyCalendar,
  panchangDateAt,
  limbLabel,
  limbNames,
  MAX,
  MIN,
  months,
  places,
} from './panchangam';
import {
  formatNazhigaiVinadi,
  formatPambuPrintedClock,
  plainDateFromKaliDay,
  VAKYA_MAX,
  VAKYA_METHOD_INFO,
  VAKYA_MIN,
  VAKYA_PAMBU_SOURCE_URL,
  vakyaAnchorMsForKaliDay,
  vakyaBuildLimbTimeline,
  vakyaBuildMonthGridSummaries,
  vakyaDailyCalendar,
  vakyaEvaluateDayObservances,
  vakyaInTamilYear,
} from './vakya';
import {
  CalendarApiDayResponse,
  CalendarApiMonthResponse,
  fetchCalendarDay,
  fetchCalendarMonth,
} from './calendarApi';

const weekdays = ['ஞா', 'தி', 'செ', 'பு', 'வி', 'வெ', 'ச'];
const control =
  'rounded-lg border border-amber-900/30 bg-white px-3 py-2 text-sm';
export default function CalendarView() {
  const [system, setSystem] = useState<'drik' | 'vakya'>('drik');
  const [location, setLocation] = useState(0);
  const p = places[location];
  const today = () => panchangDateAt(Date.now(), p).toString();
  const supportedToday = () => {
    const current = today();
    return current >= MIN && current <= MAX;
  };
  const [iso, setIso] = useState(() =>
    today() < MIN ? MIN : today() > MAX ? MAX : today(),
  );
  const [follow, setFollow] = useState(supportedToday);
  const [tamilGrid, setTamilGrid] = useState(false);

  return (
    <div>
      <label className="flex flex-wrap items-center gap-2 px-4 pt-4 text-sm">
        பஞ்சாங்க முறை
        <select
          className={control + ' max-w-full'}
          aria-label="பஞ்சாங்க முறை"
          value={system}
          onChange={(e) => setSystem(e.target.value as 'drik' | 'vakya')}
        >
          <option value="drik">திருக்கணிதம் (லாஹிரி)</option>
          <option value="vakya">வாக்கியம் (வாக்கியகரணம் + மான்யாதி)</option>
        </select>
      </label>
      <CalendarBody
        system={system}
        location={location}
        setLocation={setLocation}
        iso={iso}
        setIso={setIso}
        follow={follow}
        setFollow={setFollow}
        tamilGrid={tamilGrid}
        setTamilGrid={setTamilGrid}
      />
    </div>
  );
}

interface CalendarBodyProps {
  system: 'drik' | 'vakya';
  location: number;
  setLocation: React.Dispatch<React.SetStateAction<number>>;
  iso: string;
  setIso: React.Dispatch<React.SetStateAction<string>>;
  follow: boolean;
  setFollow: React.Dispatch<React.SetStateAction<boolean>>;
  tamilGrid: boolean;
  setTamilGrid: React.Dispatch<React.SetStateAction<boolean>>;
}

function CalendarBody({
  system,
  location,
  setLocation,
  iso,
  setIso,
  follow,
  setFollow,
  tamilGrid,
  setTamilGrid,
}: CalendarBodyProps) {
  const isVakya = system === 'vakya';
  const minIso = isVakya ? VAKYA_MIN : MIN;
  const maxIso = isVakya ? VAKYA_MAX : MAX;
  const p = places[location];
  const today = () => panchangDateAt(Date.now(), p).toString();
  const supportedToday = () => {
    const current = today();
    return current >= minIso && current <= maxIso;
  };
  const [horizonMode, setHorizonMode] = useState<HorizonMode>('apparent');
  const [showPambuClock, setShowPambuClock] = useState(false);
  const [remoteDay, setRemoteDay] = useState<{
    key: string;
    data: CalendarApiDayResponse;
  } | null>(null);
  const [remoteMonth, setRemoteMonth] = useState<{
    key: string;
    data: CalendarApiMonthResponse;
  } | null>(null);
  const choose = (s: string) => {
    if (s && s >= minIso && s <= maxIso) {
      setIso(s);
      setFollow(false);
    }
  };
  useEffect(() => {
    if (!follow) return;
    const tick = () => {
      const current = panchangDateAt(Date.now(), p).toString();
      if (current >= minIso && current <= maxIso) setIso(current);
      else setFollow(false);
    };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, [follow, p, minIso, maxIso, setIso, setFollow]);
  const localDay = useMemo(
    () => (isVakya ? vakyaDailyCalendar(iso, p) : dailyCalendar(iso, p)),
    [isVakya, iso, p],
  );
  const dayRequestKey = `${system}_${location}_${iso}_${isVakya ? 'center' : horizonMode}`;
  const activeRemoteDay = remoteDay && remoteDay.key === dayRequestKey ? remoteDay.data : null;
  const day = activeRemoteDay
    ? {
        ...localDay,
        rise: activeRemoteDay.rise,
        set: activeRemoteDay.set,
        next: activeRemoteDay.next,
        initial: activeRemoteDay.initial,
        events: activeRemoteDay.events,
        tamil: {
          ...activeRemoteDay.tamil,
          start: Temporal.PlainDate.from(activeRemoteDay.tamil.start),
          next: Temporal.PlainDate.from(activeRemoteDay.tamil.next),
        },
      }
    : localDay;
  const { date, tamil } = day;
  const format = (d: Temporal.PlainDate, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('ta-IN', { ...options, timeZone: 'UTC' }).format(
      new Date(d.toString() + 'T12:00:00Z'),
    );
  const clock = (ms: number) => {
    const rounded = Math.round(ms / 60000) * 60000;
    const t = Temporal.Instant.fromEpochMilliseconds(
      rounded,
    ).toZonedDateTimeISO(p.zone);
    return (
      t.toPlainTime().toString({ smallestUnit: 'minute' }) +
      (t.toPlainDate().equals(date) ? '' : ' (+1 நாள்)')
    );
  };
  const start = tamilGrid ? tamil.start : date.with({ day: 1 });
  const end = tamilGrid ? tamil.next : start.add({ months: 1 });
  const previous = tamilGrid
    ? tamil.start.subtract({ days: 1 })
    : date.subtract({ months: 1 });
  const next = tamilGrid ? tamil.next : date.add({ months: 1 });
  const prevDay = date.subtract({ days: 1 });
  const nextDay = date.add({ days: 1 });
  const allowed = (d: Temporal.PlainDate) =>
    d.toString() >= minIso && d.toString() <= maxIso;
  const sundayZeroWeekday = date.dayOfWeek % 7;
  const vakyaDay = isVakya && 'kaliDay' in localDay ? localDay : null;
  const sl = useMemo(
    () =>
      activeRemoteDay
        ? activeRemoteDay.solarLunar
        : vakyaDay
          ? {
              mode: 'center' as HorizonMode,
              rise: vakyaDay.rise,
              set: vakyaDay.set,
              nextRise: vakyaDay.next,
              moonrise: vakyaDay.moonrise,
              moonset: vakyaDay.moonset,
              dayMoonrise: vakyaDay.dayMoonrise,
            }
          : solarLunarTimes(iso, p, horizonMode),
    [activeRemoteDay, vakyaDay, iso, p, horizonMode],
  );
  const activeHorizonLabel = isVakya
    ? VAKYA_METHOD_INFO.horizonLabelTamil
    : sl.mode === 'apparent'
      ? 'வானியல் விளிம்பு & ஒளிவிலக்கு'
      : 'சூரிய மையம் (DE421 / Mandi ஒப்புமை)';
  const dayWindows = useMemo(
    () => buildDayWindows(sundayZeroWeekday, sl.rise, sl.set),
    [sundayZeroWeekday, sl.rise, sl.set],
  );
  const ayanam = useMemo(() => ayanamForMonth(tamil.index), [tamil.index]);
  const soolam = useMemo(() => soolamForWeekday(sundayZeroWeekday), [sundayZeroWeekday]);
  const nokku = useMemo(() => nokkuForStar(day.initial[1]), [day.initial]);
  const localObservances = useMemo(
    () =>
      isVakya
        ? vakyaEvaluateDayObservances(iso, p)
        : evaluateDayObservances(iso, p),
    [isVakya, iso, p],
  );
  const observances = activeRemoteDay ? activeRemoteDay.observances : localObservances;
  const padaTimeline = useMemo(
    () =>
      isVakya
        ? vakyaBuildLimbTimeline(iso, p, 2)
        : buildDayLimbTimeline(iso, p, 2),
    [isVakya, iso, p],
  );
  const chandra = useMemo(
    () => chandrashtamamForTimeline(padaTimeline, sl.rise, sl.nextRise),
    [padaTimeline, sl.rise, sl.nextRise],
  );
  const gowri = useMemo(
    () => gowriSchedule(sundayZeroWeekday, sl.rise, sl.set, sl.nextRise, dayWindows.slice(0, 2)),
    [sundayZeroWeekday, sl.rise, sl.set, sl.nextRise, dayWindows],
  );
  const horai = useMemo(
    () => planetaryHorai(sundayZeroWeekday, sl.rise, sl.set, sl.nextRise),
    [sundayZeroWeekday, sl.rise, sl.set, sl.nextRise],
  );
  const timelineAt = (t: number, tl: { initial: number; events: { at: number; index: number }[] }) => {
    let val = tl.initial;
    for (const ev of tl.events) {
      if (ev.at <= t) val = ev.index;
      else break;
    }
    return val;
  };
  const activeTimelines = useMemo(() => {
    const getTl = (limbIdx: number) =>
      isVakya ? vakyaBuildLimbTimeline(iso, p, limbIdx) : buildDayLimbTimeline(iso, p, limbIdx);
    return {
      tithi: getTl(0),
      nak: getTl(1),
      karana: getTl(4),
    };
  }, [isVakya, iso, p]);
  const amirthadiSegments = useMemo(
    () =>
      buildAmirthadiSegments(
        sundayZeroWeekday,
        sl.rise,
        sl.nextRise,
        timelineAt(sl.rise, activeTimelines.nak),
        activeTimelines.nak.events,
      ),
    [sundayZeroWeekday, sl.rise, sl.nextRise, activeTimelines],
  );
  const vivahaDay = useMemo(() => {
    const solar = findSolarSignTransitions(system, sl.rise, sl.set);
    return evaluateVivahaCandidates({
      iso,
      weekday0: sundayZeroWeekday,
      rise: sl.rise,
      set: sl.set,
      rahu: dayWindows[0],
      yama: dayWindows[1],
      initialTithi0: timelineAt(sl.rise, activeTimelines.tithi),
      tithiEvents: activeTimelines.tithi.events,
      initialNakshatra0: timelineAt(sl.rise, activeTimelines.nak),
      nakshatraEvents: activeTimelines.nak.events,
      initialKarana0: timelineAt(sl.rise, activeTimelines.karana),
      karanaEvents: activeTimelines.karana.events,
      initialSolarSign0: solar.initial,
      solarSignEvents: solar.events,
    });
  }, [system, iso, sundayZeroWeekday, sl.rise, sl.set, dayWindows, activeTimelines]);
  const dayHolidays = useMemo(() => getTnHolidaysForDate(iso), [iso]);
  const dayFestivals = useMemo(() => getFestivalReferencesForDate(iso), [iso]);
  const advisory = useMemo(() => {
    const prevSet = resolvePreviousSunset(iso, p, system, isVakya ? 'center' : horizonMode);
    const fullSpans = resolveFullNakshatraSpans(iso, p, system, sl.rise, sl.nextRise);
    const thyajyamUnavailableReasonTa =
      fullSpans.find((s) => s.unavailableReasonTa)?.unavailableReasonTa ?? null;
    return {
      brahma: computeBrahmaMuhurtham(prevSet, sl.rise),
      abhijit: computeAbhijitMuhurtham(sundayZeroWeekday, sl.rise, sl.set, dayWindows[0]),
      durmuhurtham: computeDurmuhurtham(sundayZeroWeekday, sl.rise, sl.set, sl.nextRise),
      thyajyam: computeThyajyamWindows(sl.rise, sl.nextRise, fullSpans),
      thyajyamUnavailableReasonTa,
      kariNaal: evaluateKariNaal(tamil.index, tamil.day),
    };
  }, [iso, p, system, isVakya, horizonMode, sl.rise, sl.set, sl.nextRise, sundayZeroWeekday, dayWindows, tamil.index, tamil.day]);
  const monthKey = `${system}_${start.toString()}_${end.toString()}_${location}`;
  const vivahaMonthCandidates = useMemo<VivahaEvaluation[]>(() => {
    const list: VivahaEvaluation[] = [];
    const days = start.until(end).days;
    for (let i = 0; i < days; i++) {
      const d = start.add({ days: i });
      const dIso = d.toString();
      if (dIso < minIso || dIso > maxIso) continue;
      const wd = d.dayOfWeek % 7;
      if (wd === 2) continue;
      const dRiseSet = isVakya
        ? (() => {
            const vc = vakyaDailyCalendar(dIso, p);
            return { rise: vc.rise, set: vc.set };
          })()
        : (() => {
            const slDay = solarLunarTimes(dIso, p, horizonMode);
            return { rise: slDay.rise, set: slDay.set };
          })();
      const dWins = buildDayWindows(wd, dRiseSet.rise, dRiseSet.set);
      const tTl = isVakya ? vakyaBuildLimbTimeline(dIso, p, 0) : buildDayLimbTimeline(dIso, p, 0);
      const nTl = isVakya ? vakyaBuildLimbTimeline(dIso, p, 1) : buildDayLimbTimeline(dIso, p, 1);
      const kTl = isVakya ? vakyaBuildLimbTimeline(dIso, p, 4) : buildDayLimbTimeline(dIso, p, 4);
      const solar = findSolarSignTransitions(system, dRiseSet.rise, dRiseSet.set);
      const ev = evaluateVivahaCandidates({
        iso: dIso,
        weekday0: wd,
        rise: dRiseSet.rise,
        set: dRiseSet.set,
        rahu: dWins[0],
        yama: dWins[1],
        initialTithi0: timelineAt(dRiseSet.rise, tTl),
        tithiEvents: tTl.events,
        initialNakshatra0: timelineAt(dRiseSet.rise, nTl),
        nakshatraEvents: nTl.events,
        initialKarana0: timelineAt(dRiseSet.rise, kTl),
        karanaEvents: kTl.events,
        initialSolarSign0: solar.initial,
        solarSignEvents: solar.events,
      });
      if (ev.eligible) list.push(ev);
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthKey, isVakya, horizonMode]);
  const localMonthSummaries = useMemo(
    () =>
      isVakya
        ? vakyaBuildMonthGridSummaries(start, end, p, minIso, maxIso)
        : buildMonthGridSummaries(start, end, p, minIso, maxIso),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [monthKey],
  );
  const monthSummaries =
    remoteMonth && remoteMonth.key === monthKey ? remoteMonth.data.summaries : localMonthSummaries;

  useEffect(() => {
    let cancelled = false;
    fetchCalendarDay(system, location, iso, horizonMode).then((data) => {
      if (!cancelled && data) setRemoteDay({ key: dayRequestKey, data });
    });
    return () => {
      cancelled = true;
    };
  }, [system, location, iso, horizonMode, dayRequestKey]);

  useEffect(() => {
    let cancelled = false;
    fetchCalendarMonth(system, location, start.toString(), end.toString()).then((data) => {
      if (!cancelled && data) setRemoteMonth({ key: monthKey, data });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthKey]);

  const sourceModeLabel = activeRemoteDay
    ? isVakya
      ? 'Python API (வாக்கியகரணம்)'
      : 'Python API (Skyfield DE421)'
    : 'உலாவி (TS ஆஃப்லைன்)';
  return (
    <section className="p-3 sm:p-6 space-y-4" aria-label="நாட்காட்டி">
      <header className="bg-[#254c42] text-white rounded-2xl px-5 py-6 sm:px-8">
        <h1 className="text-2xl font-bold">
          {isVakya ? 'தமிழ் நாட்காட்டி · வாக்கியம்' : 'தமிழ் நாட்காட்டி'}
        </h1>
        <p className="mt-3 text-lg">
          {tamil.year} · {months[tamil.index]} {tamil.day}
        </p>
        <p className="mt-1 text-sm text-emerald-50">
          {format(date, { dateStyle: 'full' })} · {ayanam.labelTamil}
        </p>
        {vakyaDay && (
          <p className="mt-1.5 text-xs text-emerald-100">
            {VAKYA_METHOD_INFO.nameTamil} · கலி தினம் {vakyaDay.kaliDay.toLocaleString('en-US')} ·{' '}
            {VAKYA_METHOD_INFO.supportedRange}
          </p>
        )}
      </header>
      <div className="grid gap-4 md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)]">
        <section className="self-start rounded-2xl bg-[#fffdf6] border border-stone-300 p-4 space-y-4">
          <div className="flex flex-wrap gap-3 items-end">
            <label className="grid gap-1 text-sm">
              இடம்
              <select
                aria-label="இடம்"
                className={control}
                value={location}
                onChange={(e) => setLocation(Number(e.target.value))}
              >
                {places.map((v, i) => (
                  <option key={v.name} value={i}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              தேதி
              <input
                className={control}
                type="date"
                min={minIso}
                max={maxIso}
                value={iso}
                onChange={(e) => choose(e.target.value)}
              />
            </label>
            <button
              className={control}
              onClick={() => {
                if (supportedToday()) setIso(today());
                setFollow(true);
              }}
            >
              இன்றைய பஞ்சாங்கம்
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="முந்தைய நாள்"
                disabled={!allowed(prevDay)}
                className={control + ' px-2 disabled:opacity-40'}
                onClick={() => choose(prevDay.toString())}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label="அடுத்த நாள்"
                disabled={!allowed(nextDay)}
                className={control + ' px-2 disabled:opacity-40'}
                onClick={() => choose(nextDay.toString())}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <label>
              {tamilGrid ? 'தமிழ் ஆண்டு' : 'ஆண்டு'}{' '}
              <select
                aria-label={tamilGrid ? 'தமிழ் ஆண்டு' : 'ஆண்டு'}
                className={control}
                value={tamilGrid ? tamil.cycleStartYear : date.year}
                onChange={(e) => {
                  const year = Number(e.target.value);
                  const target = tamilGrid
                    ? isVakya
                      ? vakyaInTamilYear(date, p, year)
                      : inTamilYear(date, p, year)
                    : date.with({ year });
                  choose(
                    target.toString() < minIso
                      ? minIso
                      : target.toString() > maxIso
                        ? maxIso
                        : target.toString(),
                  );
                }}
              >
                {Array.from({ length: tamilGrid ? 51 : 50 }, (_, i) => {
                  const y = (tamilGrid ? 1999 : 2000) + i;
                  return (
                    <option key={y} value={y}>
                      {tamilGrid ? cycleYears[(y - 1987) % 60] + ' · ' + y : y}
                    </option>
                  );
                })}
              </select>
            </label>
          </div>
          <div className="flex gap-2">
            {['தமிழ் மாதம்', 'ஆங்கில மாதம்'].map((name, i) => (
              <button
                key={name}
                className={
                  control +
                  (tamilGrid === (i === 0) ? ' font-bold underline' : '')
                }
                aria-pressed={tamilGrid === (i === 0)}
                onClick={() => setTamilGrid(i === 0)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <button
              aria-label="முந்தைய மாதம்"
              disabled={!allowed(previous)}
              className={control}
              onClick={() => choose(previous.toString())}
            >
              <ChevronLeft size={18} />
            </button>
            <strong>
              {tamilGrid
                ? months[tamil.index] + ' · ' + tamil.year
                : format(date, { month: 'long', year: 'numeric' })}
            </strong>
            <button
              aria-label="அடுத்த மாதம்"
              disabled={!allowed(next)}
              className={control}
              onClick={() => choose(next.toString())}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-sm">
            {weekdays.map((w) => (
              <span key={w} className="py-2 text-stone-600">
                {w}
              </span>
            ))}
            {Array.from({ length: start.dayOfWeek % 7 }, (_, i) => (
              <span key={'blank' + i} />
            ))}
            {Array.from({ length: start.until(end).days }, (_, i) => {
              const d = start.add({ days: i });
              const dIso = d.toString();
              const summary = monthSummaries[dIso];
              const dayRituals = summary?.ritualBadges ?? [];
              const isSelected = d.equals(date);
              return (
                <button
                  key={dIso}
                  aria-label={formatDayGridAriaLabel(dIso, dayRituals)}
                  aria-pressed={isSelected}
                  disabled={!allowed(d)}
                  title={formatDayGridTitle(dayRituals)}
                  className={
                    'relative flex flex-col items-center justify-start pt-1.5 pb-1 rounded-lg min-h-[44px] tabular-nums transition-colors ' +
                    (isSelected
                      ? 'bg-[#254c42] text-white'
                      : 'hover:bg-amber-100')
                  }
                  onClick={() => choose(dIso)}
                >
                  <span className="leading-tight">{i + 1}</span>
                  <span
                    aria-hidden="true"
                    className={
                      'h-3.5 flex items-center justify-center gap-0.5 text-[10px] leading-none ' +
                      (isSelected ? 'text-amber-200' : 'text-[#254c42]')
                    }
                  >
                    {dayRituals.map((b) => (
                      <span key={b.key}>{b.symbol}</span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-stone-600 pt-1">
            {OBSERVANCE_LEGEND.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1">
                <span aria-hidden="true" className="text-[#254c42]">{item.symbol}</span>
                {item.label}
              </span>
            ))}
          </div>
          <div className="space-y-2 pt-1">
            {isVakya ? (
              <div className="text-xs text-stone-700 rounded-lg bg-stone-100 px-2.5 py-1.5 space-y-0.5">
                <p>
                  உள்ளூர் உதய / மறைவு: <b>{VAKYA_METHOD_INFO.horizonLabelTamil}</b>
                </p>
                {vakyaDay && (
                  <p className="text-stone-600 tabular-nums">
                    ஆதார உதயக் கடிகாரம்: <b>06:26:52 IST</b> (உஜ்ஜைனி சராசரி · 00:56:52 UTC)
                  </p>
                )}
              </div>
            ) : (
              <label className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-700">
                <span>உதய / மறைவு கணிப்பு</span>
                <select
                  aria-label="உதய மறைவு கணிப்பு"
                  className="rounded-lg border border-amber-900/30 bg-white px-2 py-1 text-xs"
                  value={horizonMode}
                  onChange={(e) => setHorizonMode(e.target.value as HorizonMode)}
                >
                  <option value="apparent">மேல் விளிம்பு &amp; ஒளிவிலக்கு (பஞ்சாங்கம்)</option>
                  <option value="center">சூரிய மையம் (DE421 / Mandi ஒப்புமை)</option>
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-amber-50 p-3">
                <span className="flex items-center gap-1.5 text-xs text-stone-600">
                  <Sunrise size={16} className="text-amber-700" />
                  சூரிய உதயம்
                </span>
                <b className="mt-0.5 block tabular-nums">{clock(sl.rise)}</b>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <span className="flex items-center gap-1.5 text-xs text-stone-600">
                  <Sunset size={16} className="text-amber-700" />
                  சூரிய மறைவு
                </span>
                <b className="mt-0.5 block tabular-nums">{clock(sl.set)}</b>
              </div>
              <div className="rounded-xl bg-stone-100 p-3">
                <span className="flex flex-wrap items-center gap-1 text-xs text-stone-600">
                  <Moon size={16} className="text-[#254c42]" />
                  <span>சந்திரோதயம்</span>
                  {isVakya && (
                    <span className="text-[10px] text-stone-500">(வானியல் துணை)</span>
                  )}
                </span>
                <b className="mt-0.5 block tabular-nums">
                  {sl.moonrise !== null ? clock(sl.moonrise) : 'இல்லை'}
                </b>
              </div>
              <div className="rounded-xl bg-stone-100 p-3">
                <span className="flex flex-wrap items-center gap-1 text-xs text-stone-600">
                  <Moon size={16} className="text-stone-500" />
                  <span>சந்திராஸ்தமனம்</span>
                  {isVakya && (
                    <span className="text-[10px] text-stone-500">(வானியல் துணை)</span>
                  )}
                </span>
                <b className="mt-0.5 block tabular-nums">
                  {sl.moonset !== null ? clock(sl.moonset) : 'இல்லை'}
                </b>
              </div>
            </div>
          </div>
        </section>
        <section className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4">
          <h2 className="text-xl font-bold">
            {isVakya ? 'தினப் பஞ்சாங்கம் (வாக்கியம்)' : 'தினப் பஞ்சாங்கம்'}
          </h2>
          <p className="text-sm text-stone-600 my-2">
            {p.zone} · உள்ளூர் உதயம் ({clock(sl.rise)}) முதல் அடுத்த உதயம் வரை
            {vakyaDay && (
              <span className="block text-xs text-stone-500 mt-0.5">
                நா.வி. ஆதாரம்: {VAKYA_METHOD_INFO.anchorLabelTamil} (1 நாழிகை = 24 நி., 1 விநாடி = 24 வி.)
              </span>
            )}
          </p>
          {vakyaDay && (
            <div className="mb-3 rounded-xl border border-amber-900/20 bg-amber-50/70 px-3 py-2 text-xs text-stone-700 space-y-1">
              <label className="flex items-start gap-2 cursor-pointer font-medium text-stone-800">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-[#254c42]"
                  checked={showPambuClock}
                  onChange={(e) => setShowPambuClock(e.target.checked)}
                />
                <span>பாம்பு அச்சு நேர மரபு (காலை 6 + நாழிகை)</span>
              </label>
              {showPambuClock && (
                <p className="pl-6 text-[11px] leading-relaxed text-stone-600">
                  துணை அச்சு நேரக் காட்சி மட்டுமே (மூல நாழிகை:விநாடியுடன் காலை 06:00 கூட்டும் மரபு).
                  உண்மையான UTC தருணம், உள்ளூர் கடிகாரம், விரத விதிகள் மற்றும் திருக்கணிதம் மாறாது.
                  ஆதாரம்:{' '}
                  <a
                    href={VAKYA_PAMBU_SOURCE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-[#254c42]"
                  >
                    ePanchang (Asal No.28 சுத்த வாக்கிய குறிப்பு)
                  </a>
                  . அதிகாரப்பூர்வ பாம்பு பதிப்பு/ஒப்புதல் அல்லது நித்ரா சமநிலை உறுதிப்படுத்தப்படவில்லை.
                </p>
              )}
            </div>
          )}
          {limbNames.map((name, k) => (
            <div key={name} className="border-t border-stone-200 py-3">
              <div className="flex flex-wrap justify-between gap-2">
                <span>{name}</span>
                <b>{limbLabel(k, day.initial[k])}</b>
              </div>
              {day.events[k].map((e) => {
                const sourceKaliDay =
                  vakyaDay && 'sourceKaliDay' in e ? e.sourceKaliDay : vakyaDay?.kaliDay ?? 0;
                const sourceAnchorMs = vakyaDay
                  ? vakyaAnchorMsForKaliDay(sourceKaliDay)
                  : 0;
                const pambu =
                  vakyaDay && showPambuClock
                    ? formatPambuPrintedClock(e.at, sourceAnchorMs)
                    : null;
                const sourceDate =
                  vakyaDay && showPambuClock && sourceKaliDay !== vakyaDay.kaliDay
                    ? plainDateFromKaliDay(sourceKaliDay)
                    : null;
                return (
                  <p key={e.at} className="text-sm mt-1 text-stone-700">
                    <time className="tabular-nums">{clock(e.at)}</time> முதல்{' '}
                    {limbLabel(k, e.index)}
                    {vakyaDay && (
                      <span className="block text-xs text-stone-500 tabular-nums">
                        {formatNazhigaiVinadi(e.at, sourceAnchorMs)}{' '}
                        நா.வி. (உஜ்ஜைனி சராசரி) · உள்ளூர்{' '}
                        {formatNazhigaiVinadi(e.at, vakyaDay.rise)} நா.வி.
                      </span>
                    )}
                    {pambu && (
                      <span className="block text-xs text-amber-900 tabular-nums">
                        பாம்பு அச்சு நேர மரபு: <b>{pambu.label}</b>{' '}
                        (காலை 06:00 + {pambu.nazhigaiVinadi} நா.வி.
                        {sourceDate ? ` · மூல நாள் ${sourceDate.toString()}` : ''})
                      </span>
                    )}
                  </p>
                );
              })}
            </div>
          ))}
        </section>
      </div>
      <section className="rounded-xl border border-stone-300 bg-[#fffdf6] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-bold">பகல் நேரங்கள்</h2>
          <span className="text-xs text-stone-600">{activeHorizonLabel}</span>
        </div>
        <div className="grid sm:grid-cols-3 gap-2 mt-2">
          {dayWindows.map((w) => (
            <p key={w.name}>
              {w.name}{' '}
              <b className="block tabular-nums">
                {clock(w.start)} – {clock(w.end)}
              </b>
            </p>
          ))}
        </div>
      </section>
      <CalendarExtras
        ayanam={ayanam}
        soolam={soolam}
        nokku={nokku}
        chandrashtamam={chandra}
        observances={observances}
        gowri={gowri}
        horai={horai}
        monthSummaries={monthSummaries}
        selectedIso={iso}
        clock={clock}
        onSelectDate={choose}
        placeZone={p.zone}
        horizonLabel={activeHorizonLabel}
      />
      <CalendarAdvisorySection
        methodLabel={isVakya ? 'வாக்கியம்' : 'திருக்கணிதம்'}
        tamilMonthName={months[tamil.index]}
        brahma={advisory.brahma}
        abhijit={advisory.abhijit}
        durmuhurtham={advisory.durmuhurtham}
        thyajyam={advisory.thyajyam}
        thyajyamUnavailableReasonTa={advisory.thyajyamUnavailableReasonTa}
        kariNaal={advisory.kariNaal}
        clock={clock}
      />
      <CalendarBatchSections
        selectedIso={iso}
        selectedYear={date.year}
        selectedMonth={date.month}
        methodLabel={isVakya ? 'வாக்கியம்' : 'திருக்கணிதம்'}
        amirthadiSegments={amirthadiSegments}
        vivahaDay={vivahaDay}
        vivahaMonthCandidates={vivahaMonthCandidates}
        dayHolidays={dayHolidays}
        dayFestivals={dayFestivals}
        clock={clock}
        onSelectDate={choose}
      />
      <DayTools date={iso} star={day.initial[1]} />
      <details className="text-sm text-stone-700">
        <summary>
          {isVakya
            ? `கணிப்பு முறை · வாக்கியகரணம் (1962) + மான்யாதி · ${VAKYA_METHOD_INFO.supportedRange} · ${sourceModeLabel}`
            : `கணிப்பு முறை · 2000–2049 · ${sourceModeLabel}`}
        </summary>
        {isVakya ? (
          <p className="mt-2">
            பாரம்பரிய வாக்கியகரணம் (சுந்தரராஜரின் லகுபிரகாசிகா உரை, T. S. குப்பண்ண சாஸ்திரி &amp;
            K. V. சர்மா 1962 பதிப்பின் பண்டைய எண் அட்டவணைகள், Warren Kala Sankalita 1825 மரபு
            ஒப்புமை). சூரிய தீர்க்காம்சம் பூபாதி 37-புள்ளி அட்டவணை மற்றும் விகிதமுறு மேஷ அஹர்கணத்தால்
            கணிக்கப்படுகிறது. சந்திர தீர்க்காம்சம் 12,372 / 3,031 / 248 நாள் சுழற்சிகள், வரருசியின்
            248 சந்திரவாக்கியங்கள், விநாடித் திருத்தம் மற்றும் பக்கம் xvi அடிக்குறிப்பு 1-இன் 12 மாத
            மான்யாதி திருத்தத்தால் கணிக்கப்படுகிறது (தின இடைக்கணிப்பு: உஜ்ஜைனி சராசரி உதயம்
            06:26:52 IST அடிப்படையில்). அச்சிடப்பட்ட அட்டவணை வரி 148 (4ʳ 26°17′) மூலப் பதிப்பின்படியே
            பாதுகாக்கப்பட்டுள்ளது. உதய/மறைவு உண்மைத் தொடுவானம் (சூரிய மையம், ஒளிவிலக்கு இல்லை)
            மரபைப் பின்பற்றுகிறது; சந்திரோதயம் / சந்திராஸ்தமனம் (மற்றும் சங்கடஹர சதுர்த்தி நேரம்)
            வானியல் துணைக் கணக்கீடு (hybrid) எனத் தெளிவாகக் குறிக்கப்பட்டுள்ளது. பல்வேறு வாக்கிய
            பதிப்பகங்கள் (ePanchang அச்சிடப்பட்ட நாழிகை vs கடிகாரம், நவ பஞ்சாங்கம்
            கால்-நாள் சூரிய பீஜம், நம்ம காலண்டர், அஸ்ட்ரோதமிழ், நித்ரா) பீஜம் / ஆதார ரேகை
            வேறுபாடுகளால் சில நிமிடங்கள் மாறுபடலாம்; எந்த ஒரு பதிப்பகத்திற்கும் (நித்ரா உட்பட) சமநிலை
            உறுதி செய்யப்படவில்லை. திருக்கணிதத்தில் இருந்து முற்றிலும் தனித்த கணிப்பு; ஒவ்வொரு
            முடிவு தருணமும் அனைத்து நகரங்களிலும் ஒரே UTC நேரமாகும் (உள்ளூர் நேர மண்டலம் மற்றும்
            நாள் மாற்றம் மட்டும் மாறும்). நேரங்கள் அருகிலுள்ள நிமிடத்திற்கு வட்டமிடப்பட்டவை.{' '}
            <span className="block mt-2">
              <b>பாம்பு அச்சு நேர மரபு (காலை 6 + நாழிகை):</b> பரவலாகப் பின்பற்றப்படும் பாம்பு
              பஞ்சாங்க அச்சு ஒப்புமைக்காக மட்டுமே காட்டப்படும் துணைக் காட்சி (ஆதாரம்:{' '}
              <a
                href={VAKYA_PAMBU_SOURCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-[#254c42]"
              >
                ePanchang · Asal No.28 Suddha Vakya
              </a>
              ). இது அதிகாரப்பூர்வ பாம்பு பதிப்பு, அதன் ஒப்புதல் அல்லது நித்ரா சமநிலை கோரிக்கை
              அல்ல. 2026-12-25 அன்று மூல நாழிகை:விநாடி ஒப்புமை: எமது கணிப்பு 52:35 (03:02+1),
              51:12 (02:29+1), 13:28 (11:23), 25:28 (16:11) vs மேற்கோள் அச்சு 52:35 (03:02+1),
              51:13 (02:29+1), 13:28 (11:23), 25:27 (16:11) — 1 விநாடிக்குள் (வட்டமிடல் மற்றும்
              பதிப்பு வேறுபாடுகள்). 6° கரண மற்றும் 12° திதி கடப்புகள் மாற்றப்படவில்லை. டிசம்பர் 2026
              விரத நாள் ஒப்புமை (கோயம்புத்தூர்): திருவோணம் (டிச 13), பிரதோஷம் &amp; கார்த்திகை
              (டிச 21), பௌர்ணமி (டிச 23), சங்கடஹர சதுர்த்தி (டிச 27) ஒத்துப்போகின்றன; சதுர்த்தி
              (எமது தர்மசிந்து பகல் சேர்க்கை விதி: டிச 12 vs மேற்கோள்: டிச 13) மற்றும் கந்த சஷ்டி
              (டிச 14 vs மேற்கோள்: டிச 15) விதி வேறுபாட்டால் தனித்து காட்டப்படுகின்றன,
              செயற்கையாக மாற்றப்படவில்லை.
            </span>
          </p>
        ) : (
          <p className="mt-2">
            திருக்கணிதம் · லாஹிரி அயனாம்சம். பஞ்சாங்க உதய/மறைவு இயல்பாக சூரிய மேல் விளிம்பு மற்றும்
            வளிமண்டல ஒளிவிலக்கு (−50′) கொண்டு கணிக்கப்படுகிறது; சந்திரோதயம்/சந்திராஸ்தமனமும் இதே
            வானியல் முறையைப் பயன்படுத்துகிறது. தேவைப்பட்டால் மேலே உள்ள தேர்வில் &ldquo;சூரிய மையம்
            (DE421 / Mandi ஒப்புமை)&rdquo; என மாற்றி ஒப்பிடலாம். ராகு காலம், எமகண்டம், குளிகை, கௌரி
            பஞ்சாங்கம் மற்றும் ஹோரை ஆகியவை தேர்ந்தெடுக்கப்பட்ட உதய/மறைவிலிருந்து நேரடியாகக்
            கணிக்கப்படுகின்றன. விரத நாட்கள் தர்மசிந்து நியமங்களால் (வளர்பிறை கந்த சஷ்டி பகல் சேர்க்கை,
            பிரதோஷ கார்த்திகை/திரயோதசி, மத்யாஹ்ன திருவோணம்/பௌர்ணமி/விநாயகர் சதுர்த்தி, நிஷீத
            சிவராத்திரி, சந்திரோதய சங்கடஹர சதுர்த்தி) தேர்ந்தெடுக்கப்பட்டு, வானியல் திதி/நட்சத்திரக்
            குறிப்புகளிலிருந்து தனித்து காட்டப்படுகின்றன. நேரங்கள் அருகிலுள்ள நிமிடத்திற்கு
            வட்டமிடப்பட்டவை.
          </p>
        )}
      </details>
    </section>
  );
}
