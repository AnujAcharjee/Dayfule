'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { CAMPAIGN } from '../../campaign';
import { addDaysKey, useDemo, type TaskPriority } from '../../state/demoStore';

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
  onViewDay,
}: {
  onViewDay: (date: string) => void;
}) {
  const { state, dispatch } = useDemo();
  const [time, setTime] = useState<string>('07:00');
  const [chosenDate, setChosenDate] = useState('');
  const [week, setWeek] = useState(false);
  const [priority, setPriority] = useState<TaskPriority>('high');
  const [savedDate, setSavedDate] = useState('');
  const [message, setMessage] = useState('');
  const today = CAMPAIGN.demoDate;
  const dates = Array.from({ length: 7 }, (_, offset) => addDaysKey(today, offset));
  const date = dates.includes(chosenDate) ? chosenDate : today;
  const allowed = state.permissions.notifications && state.permissions.exact && state.permissions.screen;
  const upcoming = Object.entries(state.wakeAlarms).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="flex min-h-0 flex-1 flex-col text-inherit">
      <p className="text-[11px] opacity-75">
        {!allowed ? 'Paused · Check permissions' : upcoming.length ? 'Next · ' + dateLabel(upcoming[0][0].slice(0, 10)) + ' · ' + timeLabel(upcoming[0][1].time) : 'No upcoming alarms'}
      </p>
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3 text-xs">
        {!allowed ? <p role="status">Open Settings → Manage permissions to allow notifications, exact alarms and full-screen alerts.</p> : <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (date === today && time <= CAMPAIGN.alarmTime && !week) {
              setMessage('Choose a time after 6:30 AM or another day.');
              return;
            }
            const targets = week && time <= CAMPAIGN.alarmTime ? dates.map(day => addDaysKey(day, 1)) : week ? dates : [date];
            const validDates = targets.filter(day => state.dayModes[day] !== 'break');
            if (validDates.some(day => state.wakeAlarms[day + 'T' + time])) {
              setMessage('An alarm already exists at this time. Choose another time or remove it first.');
              return;
            }
            if (validDates.length === 0) {
              setSavedDate('');
              setMessage('Choose a day that isn’t a Break Day.');
              return;
            }
            dispatch({ type: 'SET_WAKE_ALARMS', dates: validDates, time, timeLabel: timeLabel(time), priority });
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
          <fieldset className="grid grid-cols-3 gap-1">
            <legend className="mb-2 font-semibold">Task priority</legend>
            {(['low', 'normal', 'high'] as const).map(item => (
              <button type="button" key={item} aria-pressed={priority === item} onClick={() => setPriority(item)}
                className={`rounded-lg border p-2 ${priority === item ? 'border-violet-500' : 'border-current/15'}`}>
                {item === 'normal' ? 'Medium' : item === 'high' ? 'High' : 'Low'}
              </button>
            ))}
          </fieldset>
          <button type="submit" disabled={!time}
            className="w-full rounded-lg border border-current/15 bg-current/5 px-3 py-2 font-bold disabled:opacity-50">
            {week ? 'Schedule One Week' : 'Set Wake Up Alarm'}
          </button>
          {message && <p role="status">{message}</p>}
          {savedDate && upcoming.some(([key]) => key.startsWith(savedDate)) && (
            <button type="button" className="underline" onClick={() => onViewDay(savedDate)}>
              Open Wake Up task
            </button>
          )}
        </form>}

        <section aria-label="Upcoming alarms" className="space-y-2">
          <h5 className="font-bold uppercase tracking-wide opacity-75">Upcoming alarms</h5>
          {upcoming.length === 0 && <p className="opacity-75">No upcoming alarms.</p>}
          {upcoming.map(([key, alarm]) => {
            const day = key.slice(0, 10);
            return (
            <div key={key} className="flex items-center justify-between gap-2 rounded-lg border border-current/15 p-2">
              <button type="button" onClick={() => onViewDay(day)} className="text-left">
                <span className="block font-bold">{timeLabel(alarm.time)}</span>
                <span className="opacity-75">{dateLabel(day)}</span>
              </button>
              <span className="capitalize">{alarm.priority === 'normal' ? 'Medium' : alarm.priority}</span>
              <button type="button" className="rounded p-1" aria-label={`Cancel alarm for ${dateLabel(day)}`}
                onClick={() => { if (window.confirm('Remove this alarm and its unfinished task?')) dispatch({ type: 'CANCEL_WAKE_ALARM', key }); }}>
                <X size={14} />
              </button>
            </div>
          );})}
        </section>
      </div>
    </div>
  );
}
