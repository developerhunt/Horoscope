import DayTools from './DayTools';
import React, { useEffect, useMemo, useState } from 'react';
import { Temporal } from '@js-temporal/polyfill';
import { Sunrise, Sunset, ChevronLeft, ChevronRight } from 'lucide-react';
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

const weekdays = ['ஞா', 'தி', 'செ', 'பு', 'வி', 'வெ', 'ச'];
const control =
  'rounded-lg border border-amber-900/30 bg-white px-3 py-2 text-sm';
export default function CalendarView() {
  const [system, setSystem] = useState('drik');
  return (
    <div>
      <label className="flex flex-wrap items-center gap-2 px-4 pt-4 text-sm">
        பஞ்சாங்க முறை
        <select
          className={control}
          aria-label="பஞ்சாங்க முறை"
          value={system}
          onChange={(e) => setSystem(e.target.value)}
        >
          <option value="drik">திருக்கணிதம் (லாஹிரி)</option>
          <option value="vakya">வாக்கியம் (ஆதாரச் சரிபார்ப்பு நிலுவையில்)</option>
        </select>
      </label>
      {system === 'drik' ? (
        <DrikCalendar />
      ) : (
        <section className="m-4 rounded-xl border border-amber-900/20 bg-white p-5">
          <h1 className="font-bold text-xl">வாக்கியப் பஞ்சாங்கம்</h1>
          <p className="mt-2">
            வாக்கிய அட்டவணைகள், கணிப்பு விதிகள் மற்றும் ஒப்பீட்டுத் தேதிகளின் சரிபார்ப்பு
            நிலுவையில் உள்ளது.
          </p>
        </section>
      )}
    </div>
  );
}

function DrikCalendar() {
  const [location, setLocation] = useState(0);
  const p = places[location];
  const today = () => panchangDateAt(Date.now(), p).toString();
  const supportedToday = () => {
    const current = today();
    return current >= MIN && current <= MAX;
  };
  const [iso, setIso] = useState(() => today() < MIN ? MIN : today() > MAX ? MAX : today());
  const [follow, setFollow] = useState(supportedToday);
  const [tamilGrid, setTamilGrid] = useState(false);
  const choose = (s: string) => {
    if (s && s >= MIN && s <= MAX) {
      setIso(s);
      setFollow(false);
    }
  };
  useEffect(() => {
    if (!follow) return;
    const tick = () => {
      const current = panchangDateAt(Date.now(), p).toString();
      if (current >= MIN && current <= MAX) setIso(current);
      else setFollow(false);
    };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, [follow, p]);
  const day = useMemo(() => dailyCalendar(iso, p), [iso, p]);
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
  const allowed = (d: Temporal.PlainDate) =>
    d.toString() >= MIN && d.toString() <= MAX;
  return (
    <section className="p-3 sm:p-6 space-y-4" aria-label="நாட்காட்டி">
      <header className="bg-[#254c42] text-white rounded-2xl px-5 py-6 sm:px-8">
        <h1 className="text-2xl font-bold">தமிழ் நாட்காட்டி</h1>
        <p className="mt-3 text-lg">
          {tamil.year} · {months[tamil.index]} {tamil.day}
        </p>
        <p className="mt-1 text-sm text-emerald-50">
          {format(date, { dateStyle: 'full' })}
        </p>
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
                min={MIN}
                max={MAX}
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
                    ? inTamilYear(date, p, year)
                    : date.with({ year });
                  choose(
                    target.toString() < MIN
                      ? MIN
                      : target.toString() > MAX
                        ? MAX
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
              return (
                <button
                  key={d.toString()}
                  aria-label={d.toString()}
                  aria-pressed={d.equals(date)}
                  disabled={!allowed(d)}
                  className={
                    'rounded-lg py-2 tabular-nums ' +
                    (d.equals(date)
                      ? 'bg-[#254c42] text-white'
                      : 'hover:bg-amber-100')
                  }
                  onClick={() => choose(d.toString())}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <div className="flex gap-3 text-sm">
            {[
              { Icon: Sunrise, name: 'உதயம்', ms: day.rise },
              { Icon: Sunset, name: 'மறைவு', ms: day.set },
            ].map(({ Icon, name, ms }) => {
              return (
                <div key={name} className="flex-1 rounded-xl bg-amber-50 p-3">
                  <Icon size={18} />
                  {name} <b>{clock(ms)}</b>
                </div>
              );
            })}
          </div>
        </section>
        <section className="rounded-2xl border border-stone-300 bg-[#fffdf6] p-4">
          <h2 className="text-xl font-bold">தினப் பஞ்சாங்கம்</h2>
          <p className="text-sm text-stone-600 my-2">
            {p.zone} · உதயம் முதல் அடுத்த உதயம் வரை
          </p>
          {limbNames.map((name, k) => (
            <div key={name} className="border-t border-stone-200 py-3">
              <div className="flex flex-wrap justify-between gap-2">
                <span>{name}</span>
                <b>{limbLabel(k, day.initial[k])}</b>
              </div>
              {day.events[k].map((e) => (
                <p key={e.at} className="text-sm mt-1 text-stone-700">
                  <time>{clock(e.at)}</time> முதல் {limbLabel(k, e.index)}
                </p>
              ))}
            </div>
          ))}
        </section>
      </div>
      <section className="rounded-xl border border-stone-300 bg-[#fffdf6] p-4">
        <h2 className="font-bold">பகல் நேரங்கள்</h2>
        <div className="grid sm:grid-cols-3 gap-2 mt-2">
          {day.windows.map((w) => (
            <p key={w.name}>
              {w.name}{' '}
              <b className="block">
                {clock(w.start)} – {clock(w.end)}
              </b>
            </p>
          ))}
        </div>
      </section>
      <DayTools date={iso} star={day.initial[1]} />
      <details className="text-sm text-stone-700">
        <summary>கணிப்பு முறை · 2000–2049</summary>
        <p className="mt-2">
          திருக்கணிதம் · லாஹிரி அயனாம்சம். உதயம் சூரிய மையத்தைக் கொண்டு ஒளிவிலக்கு இன்றிக்
          கணிக்கப்படுகிறது. சூரியன் புதிய ராசியில் உள்ள முதல் உள்ளூர் சூரிய மறைவு அந்தத்
          தமிழ் மாதத்தின் முதல் நாள். நேரங்கள் அருகிலுள்ள நிமிடத்திற்கு வட்டமிடப்பட்டவை.
        </p>
      </details>
    </section>
  );
}
