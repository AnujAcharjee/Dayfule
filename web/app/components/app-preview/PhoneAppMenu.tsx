'use client';

import { useState, type ReactNode } from 'react';
import {
  Archive, ArrowLeft, Bell, CalendarCheck2, CalendarDays,
  CalendarSync, ChevronRight, Compass, EyeOff, FileText, Moon, ShieldCheck, Settings,
  Smartphone, X,
} from 'lucide-react';
import { CAMPAIGN } from '../../campaign';
import { useDemo } from '../../state/demoStore';

const SAMPLE_CALENDARS = [
  { id: 'personal', name: 'Personal', account: 'anuj@dayfule.local' },
  { id: 'work', name: 'Work & Standups', account: 'work@company.com' },
  { id: 'study', name: 'Study Schedule', account: 'Local calendar' },
];

const menuDetails = {
  calendar: {
    title: 'Calendar Import',
    description: 'On Android, choose which calendars to read. Dayfule adds events already synced to your phone as tasks for Today.',
  },
  reminders: {
    title: 'Daily Reminders',
    description: 'Turn on local reminders in Dayfule for 8:00 AM planning or the 11:00 PM check-in.',
  },
  permissions: { title: 'Permissions', description: '' },
};

function MenuRow({ icon, title, action, href, checked }: {
  icon: ReactNode;
  title: string;
  action: () => void;
  href?: string;
  checked?: boolean;
}) {
  const style = 'flex min-h-10 w-full items-center gap-2.5 px-2.5 py-1.5 text-left text-xs font-semibold hover:bg-current/5';
  const content = (
    <>
      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-current/5" aria-hidden="true">{icon}</span>
      <span className="flex-1">{title}</span>
      {checked === undefined
        ? <ChevronRight size={14} className="shrink-0 opacity-50" aria-hidden="true" />
        : <span aria-hidden="true" className="text-[10px] opacity-75">{checked ? 'On' : 'Off'}</span>}
    </>
  );

  return href ? (
    <a href={href} onClick={action} className={style}>{content}</a>
  ) : (
    <button type="button" aria-pressed={checked} onClick={action} className={style}>{content}</button>
  );
}

export function PhoneAppMenu({ close, openWidget, initialPage = null }: {
  close: () => void;
  openWidget: () => void;
  initialPage?: keyof typeof menuDetails | null;
}) {
  const { state, dispatch } = useDemo();
  const [page, setPage] = useState(initialPage);
  const [selectedCalendars, setSelectedCalendars] = useState<string[]>(state.calendars);
  const [importStatus, setImportStatus] = useState('');
  const dark = state.demoTheme === 'dark';
  const groupStyle = 'overflow-hidden divide-y divide-current/10 rounded-xl border border-current/10 bg-current/5';

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end bg-black/55 pt-7">
      <section className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl border-t shadow-2xl ${dark ? 'border-zinc-800 bg-[#16161B]' : 'border-zinc-200 bg-white'}`} aria-label="Settings">
        <header className="flex items-center gap-2 border-b border-current/10 px-3 py-2">
          {page ? (
            <button type="button" aria-label="Back to menu" onClick={() => setPage(null)}
              className="grid size-8 place-items-center rounded-full hover:bg-current/10">
              <ArrowLeft size={16} />
            </button>
          ) : (
            <Settings size={16} className="mx-2" aria-hidden="true" />
          )}
          <h4 className="flex-1 text-sm font-bold">{page ? menuDetails[page].title : 'Settings'}</h4>
          <button type="button" aria-label="Close menu" onClick={close}
            className="grid size-8 place-items-center rounded-full hover:bg-current/10">
            <X size={16} />
          </button>
        </header>

        <div className="phone-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
          {page ? (
            page === 'permissions' ? (
              <div className="space-y-2 text-xs">
                <p>Manage access on your Android device. This preview uses sample data.</p>
                {[
                  ['notifications', 'Notifications · Alarm and Daily Reminders'],
                  ['exact', 'Exact alarms'], ['screen', 'Full-screen alerts'],
                  ['block', 'App Block · Accessibility'], ['calendar', 'Calendar events'],
                ].map(([key, label]) => (
                  <div key={key} className={groupStyle}>
                    <MenuRow title={label} icon={<ShieldCheck size={14} />} checked={state.permissions[key]}
                      action={() => dispatch({ type: 'PERMISSION', key })} />
                  </div>
                ))}
              </div>
            ) : page === 'calendar' && !state.permissions.calendar ? (
              <div className={groupStyle}>
                <p className="p-3 text-xs">Allow read-only calendar access to import sample events.</p>
                <MenuRow title="Allow calendar access" icon={<CalendarSync size={14} />}
                  action={() => dispatch({ type: 'PERMISSION', key: 'calendar' })} />
              </div>
            ) : page === 'calendar' ? (
              <div className="space-y-3 text-xs">
                <div className="space-y-2.5 rounded-xl border border-current/10 bg-current/5 p-3">
                  <div className="flex items-start gap-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#0D9488]/15 text-[#0D9488]" aria-hidden="true">
                      <CalendarSync size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold">Calendar events in Today</p>
                        <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${state.calendars.length > 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-current/10 opacity-70'}`}>
                          {state.calendars.length > 0 ? `ON · ${state.calendars.length}` : 'OFF'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] opacity-75">
                        Add today&apos;s synced events as tasks from the calendars you choose.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1.5 rounded-lg bg-current/5 p-2.5 text-[11px]">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <ShieldCheck size={13} className="text-[#0D9488]" aria-hidden="true" />
                      Your calendar stays private
                    </p>
                    <p className="opacity-80"><strong>Read-only.</strong> Reads synced events without editing your calendar.</p>
                    <p className="opacity-80"><strong>On this device.</strong> Works offline; hidden from widget &amp; export.</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <h5 className="text-[10px] font-bold uppercase tracking-wide opacity-65">
                      Choose calendars ({selectedCalendars.length}/{SAMPLE_CALENDARS.length})
                    </h5>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCalendars(
                          selectedCalendars.length === SAMPLE_CALENDARS.length
                            ? []
                            : SAMPLE_CALENDARS.map((c) => c.id)
                        );
                        setImportStatus('');
                      }}
                      className="text-[11px] font-bold text-[#0D9488]"
                    >
                      {selectedCalendars.length === SAMPLE_CALENDARS.length ? 'Clear all' : 'Select all'}
                    </button>
                  </div>

                  <div className={groupStyle}>
                    {SAMPLE_CALENDARS.map((cal) => {
                      const checked = selectedCalendars.includes(cal.id);
                      return (
                        <button
                          key={cal.id}
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          onClick={() => {
                            setSelectedCalendars((curr) =>
                              checked ? curr.filter((id) => id !== cal.id) : [...curr, cal.id]
                            );
                            setImportStatus('');
                          }}
                          className={`flex w-full items-center gap-2.5 px-2.5 py-2 text-left transition-colors ${checked ? 'bg-[#0D9488]/10' : 'hover:bg-current/5'}`}
                        >
                          <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${checked ? 'bg-[#0D9488]/15 text-[#0D9488]' : 'bg-current/5 opacity-70'}`} aria-hidden="true">
                            <CalendarDays size={13} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{cal.name}</span>
                            <span className="block truncate text-[10px] opacity-65">{cal.account}</span>
                          </span>
                          <span className={`grid size-4 shrink-0 place-items-center rounded border text-[10px] font-bold ${checked ? 'border-[#0D9488] bg-[#0D9488] text-white' : 'border-current/30'}`} aria-hidden="true">
                            {checked ? '✓' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={selectedCalendars.length === 0}
                  onClick={() => {
                    if (state.dayModes[CAMPAIGN.demoDate] === 'break') {
                      setImportStatus('Calendar import is paused on Break Days.');
                      return;
                    }
                    dispatch({ type: 'IMPORT_CALENDARS', ids: selectedCalendars });
                    setImportStatus('Sample events added to Today. Each event appears once.');
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-current/15 bg-current/5 px-3 py-2 font-bold disabled:opacity-45"
                >
                  <CalendarCheck2 size={14} aria-hidden="true" />
                  Save &amp; import today
                </button>

                {importStatus && (
                  <p className="rounded-lg border border-current/10 bg-current/5 px-2.5 py-2 text-[11px] opacity-85" aria-live="polite">
                    {importStatus}
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-xl border border-current/10 bg-current/5 p-3 text-xs leading-relaxed">
                {menuDetails[page].description}
              </p>
            )
          ) : (
            <>
              <h5 className="text-[10px] font-bold uppercase opacity-65">Help</h5>
              <div className={groupStyle}>
                <MenuRow icon={<Compass size={13} />} title="App Walkthrough" href="#features" action={close} />
              </div>
              <div className="space-y-1.5">
                <h5 className="px-1 text-[10px] font-bold uppercase tracking-wide opacity-65">Notifications, widget &amp; theme</h5>
                <div className={groupStyle}>
                  <MenuRow icon={<Bell size={13} />} title="Daily Reminders" action={() => setPage('reminders')} />
                  <MenuRow icon={<Smartphone size={13} />} title="Preview Home Screen Widget" action={openWidget} />
                  <MenuRow icon={<EyeOff size={13} />} title="Private widget" checked={state.widgetPrivate}
                    action={() => dispatch({ type: 'TOGGLE_WIDGET_PRIVACY' })} />
                  <MenuRow icon={<Moon size={13} />} title="Dark mode" checked={dark}
                    action={() => dispatch({ type: 'SET_DEMO_THEME', theme: dark ? 'light' : 'dark' })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <h5 className="px-1 text-[10px] font-bold uppercase tracking-wide opacity-65">Year Rewind</h5>
                <div className={groupStyle}>
                  <MenuRow icon={<FileText size={13} />} title="Year Rewind" href="#year-rewind" action={close} />
                  <MenuRow icon={<Archive size={13} />} title="Preview Year Archive" href="#year-archive" action={close} />
                </div>
              </div>
              <h5 className="text-[10px] font-bold uppercase opacity-65">Permissions</h5>
              <div className={groupStyle}>
                <MenuRow icon={<ShieldCheck size={13} />} title="Manage permissions" action={() => setPage('permissions')} />
                <MenuRow icon={<CalendarSync size={13} />} title="Calendar Import" action={() => setPage('calendar')} />
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
