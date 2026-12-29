'use client';

import { useState } from 'react';
import { CAMPAIGN } from '../../campaign';
import { addDaysKey, useDemo } from '../../state/demoStore';

const EXAMPLE_APPS = ['Instagram', 'YouTube', 'Reddit'];

export function PhoneAppBlock() {
  const { state, dispatch } = useDemo();
  const [apps, setApps] = useState<string[]>([]);
  const [day, setDay] = useState<string>(CAMPAIGN.demoDate);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('12:00');
  const [sevenDays, setSevenDays] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const matches = EXAMPLE_APPS.filter(name => name.toLowerCase().includes(query.toLowerCase()));
  const allSelected = matches.every(name => apps.includes(name));
  const inputStyle = 'rounded-lg border border-current/15 bg-current/5 p-1.5';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="text-[11px] opacity-75">{!state.permissions.block ? 'Paused · Check permissions' : state.blocks.length
        ? 'Next · ' + state.blocks[0].start.slice(5).replace('T', ' · ') : 'No upcoming blocks'}</p>
      <div className="phone-scroll min-h-0 space-y-3 overflow-y-auto px-4 pb-4 text-xs">
        <p className="opacity-70">Try a schedule with sample apps. Blocks only apply inside this preview.</p>
        {!state.permissions.block ? <p role="status">Open Settings → Manage permissions to allow App Block access.</p> : <form className="space-y-3 rounded-xl border border-current/10 p-3" onSubmit={(event) => {
          event.preventDefault();
          if (!apps.length || !start || !end || start === end) return;
          if (day === CAMPAIGN.demoDate && start <= CAMPAIGN.alarmTime) {
            setMessage('Choose a start time after 6:30 AM or another day.');
            return;
          }
          const windows = Array.from({ length: sevenDays ? 7 : 1 }, (_, offset) => ({
            start: addDaysKey(day, offset) + 'T' + start,
            end: addDaysKey(day, offset + Number(end < start)) + 'T' + end,
            apps,
          }));
          if (windows.some(item => state.blocks.some(block =>
            item.start < block.end && item.end > block.start && block.apps.some(name => apps.includes(name))
          ))) {
            setMessage('An app is already blocked during this period. Choose another time or remove that block first.');
            return;
          }
          dispatch({ type: 'SET_BLOCKS', blocks: [...state.blocks, ...windows].sort((a, b) => a.start.localeCompare(b.start)) });
          setMessage('Block scheduled in this preview.');
          setApps([]);
        }}>
          <h4 className="font-bold">Schedule</h4>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Repeat">
            {['Once', 'Daily for 7 days'].map((label, index) => (
              <button key={label} type="button" aria-pressed={sevenDays === !!index}
                className={inputStyle + (sevenDays === !!index ? ' border-violet-500' : '')}
                onClick={() => setSevenDays(!!index)}>{label}</button>
            ))}
          </div>
          <label className="grid gap-1 border-t border-current/10 pt-2">{sevenDays ? 'Start date' : 'Date'}
            <select value={day} onChange={(event) => setDay(event.target.value)} className={inputStyle}>
              {Array.from({ length: 7 }, (_, offset) => {
                const value = addDaysKey(CAMPAIGN.demoDate, offset);
                return <option key={value} value={value}>{offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : value}</option>;
              })}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2 border-t border-current/10 pt-2">
            <label className="grid min-w-0 gap-1">Start<input type="time" value={start} onChange={(event) => setStart(event.target.value)} className={inputStyle} required /></label>
            <label className="grid min-w-0 gap-1">{end < start ? 'End next day' : 'End'}<input type="time" value={end} onChange={(event) => setEnd(event.target.value)} className={inputStyle} required /></label>
          </div>
          <fieldset className="space-y-2 border-t border-current/10 pt-2">
            <legend className="mb-1 font-semibold">Choose apps</legend>
            {!!apps.length && <div className="flex flex-wrap gap-1">
              {apps.map(name => <button type="button" className={inputStyle} key={name}
                onClick={() => setApps(apps.filter(app => app !== name))}>{name} ×</button>)}
            </div>}
            <input className={inputStyle + ' w-full'} aria-label="Search apps" placeholder="Search apps" value={query}
              onChange={event => setQuery(event.target.value)} />
            {matches.length > 0 && <button type="button" className="text-violet-500" onClick={() => setApps(
              allSelected ? apps.filter(name => !matches.includes(name)) : [...new Set([...apps, ...matches])]
            )}>{allSelected ? 'Deselect' : 'Select'} {query ? 'matches' : 'all apps'}</button>}
            {matches.map((app) => (
              <label key={app} className="flex items-center gap-2">
                <input type="checkbox" checked={apps.includes(app)} onChange={(event) => {
                  const checked = event.target.checked;
                  setApps((current) => checked ? [...current, app] : current.filter((name) => name !== app));
                }} />
                {app}
              </label>
            ))}
          </fieldset>
          <button type="submit" disabled={!apps.length || !start || !end || start === end}
            className="w-full rounded-lg border border-current/15 bg-current/5 p-2 font-bold disabled:opacity-50">Schedule block</button>
          {message && <p role="status">{message}</p>}
        </form>}
        <section aria-label="Scheduled blocks" aria-live="polite" className="space-y-2">
          <h4 className="font-bold">Scheduled blocks</h4>
          {state.blocks.map(block => (
            <div key={block.start + block.apps.join()} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 p-2">
              <div><p className="font-semibold">{block.apps.join(', ')}</p>
                <p className="opacity-70">{block.start.slice(5).replace('T', ' · ')} – {block.end.slice(11)}{block.start.slice(0, 10) !== block.end.slice(0, 10) && ' next day'}</p>
              </div>
              <button type="button" className={inputStyle} onClick={() => {
                if (window.confirm('Remove this block?')) dispatch({ type: 'SET_BLOCKS', blocks: state.blocks.filter(item => item !== block) });
              }}>Revoke</button>
            </div>
          ))}
          {!state.blocks.length && <p className="opacity-70">No scheduled blocks.</p>}
        </section>
      </div>
    </div>
  );
}
