'use client';

import { useId, useState, useSyncExternalStore } from 'react';
import { AlarmClock, Info, X } from 'lucide-react';
import { CAMPAIGN } from '../../campaign';
import { addDaysKey, useDemo } from '../../state/demoStore';

function subscribeToClock(onChange: () => void) {
  const interval = window.setInterval(onChange, 1000);
  return () => window.clearInterval(interval);
}

function localDateKey(now: number) {
  const date = new Date(now);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function alarmTime(date: string, time: string) {
  return new Date(`${date}T${time}`).getTime();
}

function timeLabel(time: string) {
  return new Date(`2000-01-01T${time}`).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function dateLabel(date: string) {
  return new Date(`${date}T00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function PhoneAppAlarm({
  onClose,
  onViewDay,
}: {
  onClose: () => void;
  onViewDay: (date: string) => void;
}) {
  const { state, dispatch } = useDemo();
  const now = useSyncExternalStore(subscribeToClock, () => Math.floor(Date.now() / 1000) * 1000, () => null);
  const [time, setTime] = useState<string>(CAMPAIGN.alarmTime);
  const [chosenDate, setChosenDate] = useState('');
  const [week, setWeek] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const infoId = useId();
  const [savedDate, setSavedDate] = useState('');
  const [message, setMessage] = useState('');
  const today = now === null ? '' : localDateKey(now);
  const firstAvailable = now !== null && alarmTime(today, time) <= now ? addDaysKey(today, 1) : today;
  const dates = today ? Array.from({ length: 7 }, (_, offset) => addDaysKey(today, offset)) : [];
  const date = dates.includes(chosenDate) ? chosenDate : firstAvailable;
  const upcoming = now === null ? [] : Object.entries(state.wakeAlarms)
    .filter(([day, alarm]) => alarmTime(day, alarm.time) > now)
    .sort(([first], [second]) => first.localeCompare(second));

  return (
    <div className="flex min-h-0 flex-1 flex-col text-inherit">
      <header className="relative z-10 flex items-center justify-between gap-2 border-b border-current/10 px-4 py-2.5">
        <div className="flex items-center gap-1">
          <h4 className="flex items-center gap-2 text-sm font-bold">
            <AlarmClock aria-hidden="true" size={16} className="shrink-0 text-[#0A84FF]" /> Wake Up Alarm
          </h4>
          <button
            type="button"
            aria-label="How Wake Up Alarm works"
            aria-expanded={showInfo}
            aria-controls={infoId}
            onClick={() => setShowInfo((shown) => !shown)}
            onBlur={() => setShowInfo(false)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setShowInfo(false);
            }}
            className="peer grid size-8 shrink-0 place-items-center rounded-full opacity-70 hover:bg-current/10 hover:opacity-100"
          >
            <Info aria-hidden="true" size={15} />
          </button>
          <p
            id={infoId}
            className={`absolute inset-x-4 top-[calc(100%+4px)] rounded-lg border border-current/15 bg-[var(--surface)] px-3 py-2 text-xs leading-snug text-[var(--text)] shadow-lg ${showInfo ? 'block' : 'hidden peer-hover:block'}`}
          >
            Set a morning alarm to add a Wake Up task for that day. One alarm per day.
          </p>
        </div>
        <button type="button" className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-current/10" onClick={onClose} aria-label="Close Wake Up Alarm">
          <X size={16} />
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3 text-xs">
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const currentTime = Date.now();
            const currentDate = localDateKey(currentTime);
            const weekStart = alarmTime(currentDate, time) > currentTime
              ? currentDate
              : addDaysKey(currentDate, 1);
            const targets = week
              ? Array.from({ length: 7 }, (_, offset) => addDaysKey(weekStart, offset))
              : [date];
            const validDates = targets.filter(
              (day) => alarmTime(day, time) > currentTime && state.dayModes[day] !== 'break'
            );
            if (validDates.length === 0) {
              setSavedDate('');
              setMessage('Choose a future time on a day that isn’t a Break Day.');
              return;
            }
            dispatch({ type: 'SET_WAKE_ALARMS', dates: validDates, time, timeLabel: timeLabel(time), now: currentTime });
            setSavedDate(validDates[0]);
            setMessage(validDates.length === 1 ? 'Wake Up task added.' : `${validDates.length} Wake Up tasks added.`);
          }}
        >
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-current/10 bg-current/5 p-1" role="group" aria-label="Alarm schedule">
            {['One day', 'One week'].map((label, index) => {
              const selected = week === (index === 1);
              return (
                <button key={label} type="button" aria-pressed={selected} onClick={() => setWeek(index === 1)}
                  className={`rounded-md px-2 py-1.5 font-semibold ${selected ? 'bg-current/10' : 'opacity-70 hover:opacity-100'}`}>
                  {label}
                </button>
              );
            })}
          </div>
          <div className="divide-y divide-current/10 rounded-xl border border-current/10 bg-current/5 px-3">
            <label className="flex min-h-11 items-center justify-between gap-2">
              <span className="shrink-0 font-medium">Time</span>
              <input type="time" required value={time} onChange={(event) => setTime(event.target.value)}
                className="rounded-md bg-transparent py-1 pl-2 text-right tabular-nums" />
            </label>
            {!week && (
              <label className="flex min-h-11 items-center justify-between gap-2">
                <span className="shrink-0 font-medium">Date</span>
                <select value={date} onChange={(event) => setChosenDate(event.target.value)}
                  className="min-w-0 max-w-full rounded-md bg-transparent py-1 text-right">
                  {dates.map((day, offset) => (
                    <option key={day} value={day} disabled={state.dayModes[day] === 'break'}
                      className="bg-[var(--surface)] text-[var(--text)]">
                      {offset === 0 ? 'Today · ' : offset === 1 ? 'Tomorrow · ' : ''}{dateLabel(day)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <button type="submit" disabled={now === null || !time}
            className="w-full rounded-lg bg-[#0563C1] px-3 py-2 font-bold text-white disabled:opacity-50">
            {week ? 'Schedule One Week' : 'Set Wake Up Alarm'}
          </button>
          {message && <p role="status">{message}</p>}
          {savedDate && state.wakeAlarms[savedDate] && (
            <button type="button" className="underline" onClick={() => onViewDay(savedDate)}>
              Open Wake Up task
            </button>
          )}
        </form>

        <section aria-label="Upcoming alarms" className="space-y-2">
          <h5 className="font-bold uppercase tracking-wide opacity-75">Upcoming alarms</h5>
          {upcoming.length === 0 && <p className="opacity-75">No upcoming alarms.</p>}
          {upcoming.map(([day, alarm]) => (
            <div key={day} className="flex items-center justify-between gap-2 rounded-lg border border-current/15 p-2">
              <button type="button" onClick={() => onViewDay(day)} className="text-left">
                <span className="block font-bold">{timeLabel(alarm.time)}</span>
                <span className="opacity-75">{dateLabel(day)}</span>
              </button>
              <button type="button" className="rounded p-1" aria-label={`Cancel alarm for ${dateLabel(day)}`}
                onClick={() => dispatch({ type: 'CANCEL_WAKE_ALARM', date: day })}>
                <X size={14} />
              </button>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
