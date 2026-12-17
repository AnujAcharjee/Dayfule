'use client';

import { useState, type ReactNode } from 'react';
import {
  Archive, ArrowLeft, Bell, CalendarPlus, CalendarRange, CalendarSync,
  ChevronRight, Compass, EyeOff, FileText, Moon, SlidersHorizontal, Smartphone, X,
} from 'lucide-react';
import { useDemo } from '../../state/demoStore';

const menuDetails = {
  calendar: {
    title: 'Calendar Import',
    description: 'On Android, choose which calendars to read. Dayfule adds events already synced to your phone as tasks for Today.',
  },
  reminders: {
    title: 'Daily Reminders',
    description: 'Turn on local reminders in Dayfule for 8:00 AM planning or the 11:00 PM check-in.',
  },
  plans: { title: 'Multi-Day Plans', description: '' },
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

export function PhoneAppMenu({ close, openPlanner, openWidget, initialPage = null }: {
  close: () => void;
  openPlanner: () => void;
  openWidget: () => void;
  initialPage?: keyof typeof menuDetails | null;
}) {
  const { state, dispatch } = useDemo();
  const [page, setPage] = useState(initialPage);
  const dark = state.demoTheme === 'dark';
  const planTasks = Object.values(state.tasksByDate).flat().filter((task) => task.id.startsWith('plan-'));
  const groupStyle = 'overflow-hidden divide-y divide-current/10 rounded-xl border border-current/10 bg-current/5';

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end bg-black/55 pt-7">
      <section className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl border-t shadow-2xl ${dark ? 'border-zinc-800 bg-[#16161B]' : 'border-zinc-200 bg-white'}`} aria-label="Dayfule menu">
        <header className="flex items-center gap-2 border-b border-current/10 px-3 py-2">
          {page ? (
            <button type="button" aria-label="Back to menu" onClick={() => setPage(null)}
              className="grid size-8 place-items-center rounded-full hover:bg-current/10">
              <ArrowLeft size={16} />
            </button>
          ) : (
            <SlidersHorizontal size={16} className="mx-2" aria-hidden="true" />
          )}
          <h4 className="flex-1 text-sm font-bold">{page ? menuDetails[page].title : 'Menu'}</h4>
          <button type="button" aria-label="Close menu" onClick={close}
            className="grid size-8 place-items-center rounded-full hover:bg-current/10">
            <X size={16} />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
          {page ? (
            page === 'plans' ? (
              <div className={groupStyle}>
                <p className="px-3 py-2 text-xs">
                  {planTasks.length > 0
                    ? `${planTasks[0].title} · ${planTasks.filter((task) => task.completed).length}/${planTasks.length} complete`
                    : 'No multi-day plans yet.'}
                </p>
                <MenuRow icon={<CalendarPlus size={13} />} title="Open Task Planner" action={openPlanner} />
              </div>
            ) : (
              <p className="rounded-xl border border-current/10 bg-current/5 p-3 text-xs leading-relaxed">
                {menuDetails[page].description}
              </p>
            )
          ) : (
            <>
              <div className="rounded-xl border border-current/10 bg-current/5 px-3 py-2.5">
                <p className="text-lg font-bold tracking-tight">Dayfule</p>
                <p className="text-[11px] opacity-75">Your plans, routines, and progress.</p>
              </div>
              <div className="space-y-1.5">
                <h5 className="px-1 text-[10px] font-bold uppercase tracking-wide opacity-65">Plans &amp; routines</h5>
                <div className={groupStyle}>
                  <MenuRow icon={<CalendarRange size={13} />} title="Manage Multi-Day Plans" action={() => setPage('plans')} />
                  <MenuRow icon={<CalendarPlus size={13} />} title="Create Multi-Day Plan" action={openPlanner} />
                  <MenuRow icon={<CalendarSync size={13} />} title="Calendar Import" action={() => setPage('calendar')} />
                </div>
              </div>
              <div className="space-y-1.5">
                <h5 className="px-1 text-[10px] font-bold uppercase tracking-wide opacity-65">Daily tools</h5>
                <div className={groupStyle}>
                  <MenuRow icon={<Bell size={13} />} title="Daily Reminders" action={() => setPage('reminders')} />
                  <MenuRow icon={<Smartphone size={13} />} title="Preview Home Screen Widget" action={openWidget} />
                  <MenuRow icon={<EyeOff size={13} />} title="Private Widget Mode" checked={state.widgetPrivate}
                    action={() => dispatch({ type: 'TOGGLE_WIDGET_PRIVACY' })} />
                  <MenuRow icon={<Moon size={13} />} title="Dark Appearance" checked={dark}
                    action={() => dispatch({ type: 'SET_DEMO_THEME', theme: dark ? 'light' : 'dark' })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <h5 className="px-1 text-[10px] font-bold uppercase tracking-wide opacity-65">Year Rewind &amp; Archives</h5>
                <div className={groupStyle}>
                  <MenuRow icon={<FileText size={13} />} title="Year Rewind" href="#year-rewind" action={close} />
                  <MenuRow icon={<Archive size={13} />} title="Preview Year Archive" href="#year-archive" action={close} />
                </div>
              </div>
              <div className={groupStyle}>
                <MenuRow icon={<Compass size={13} />} title="App Walkthrough" href="#features" action={close} />
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
