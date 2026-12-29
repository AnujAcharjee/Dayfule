'use client';

import React, { useState } from 'react';
import {
  AlarmClock,
  Ban,
  BadgeCheck,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Flame,
  CalendarDays,
  Settings,
  CircleCheck,
  Sparkles,
} from 'lucide-react';
import { CAMPAIGN } from '../../campaign';
import { calcDayStats, useDemo } from '../../state/demoStore';
import { DeviceFrame } from '../DeviceFrame';
import { PhoneAppToday } from './PhoneAppToday';
import { PhoneAppAlarm } from './PhoneAppAlarm';
import { PhoneAppBlock } from './PhoneAppBlock';
import { PhoneAppDaySheet } from './PhoneAppDaySheet';
import { PhoneAppMenu } from './PhoneAppMenu';
import { PhoneAppPlanner } from './PhoneAppPlanner';
import { PhoneAppWidget } from './PhoneAppWidget';
import { ProgressRingSvg } from './ProgressRingSvg';

export type PhoneAppScreen = 'today' | 'calendar' | 'day' | 'planner' | 'alarm' | 'widget' | 'calendar-import' | 'app-block';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

interface DayfulePhoneAppProps {
  screen?: PhoneAppScreen;
  dateOverride?: string;
  onScreenChange?: (next: PhoneAppScreen) => void;
  scrollable?: boolean;
  className?: string;
}

export function DayfulePhoneApp({
  screen,
  dateOverride,
  onScreenChange,
  scrollable = true,
  className = '',
}: DayfulePhoneAppProps) {
  const { state, dispatch } = useDemo();
  const [internalScreen, setInternalScreen] = useState<PhoneAppScreen>('today');
  const [menuOpen, setMenuOpen] = useState(false);

  const activeScreen = screen ?? internalScreen;
  const setScreen = (next: PhoneAppScreen) => {
    setMenuOpen(false);
    if (onScreenChange) onScreenChange(next);
    if (screen === undefined) setInternalScreen(next);
  };

  const isDark = state.demoTheme === 'dark';
  const year = state.calendarYear;
  const sheetDate = dateOverride ?? state.selectedDate;

  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const totalYearDays = isLeap ? 366 : 365;
  const elapsedDays = year === 2027 ? 8 : year < 2027 ? totalYearDays : 0;
  const elapsedPct = (elapsedDays / totalYearDays) * 100;

  const jan8Tasks = state.tasksByDate[CAMPAIGN.demoDate] ?? [];
  const jan8Mode = state.dayModes[CAMPAIGN.demoDate] ?? 'normal';
  const jan8Stats = calcDayStats(jan8Tasks, jan8Mode);

  let yearTasks = 0;
  let yearDone = 0;
  let totalWeight = 0;
  let completedWeight = 0;
  let perfectDays = 0;
  for (const [dateStr, tasks] of Object.entries(state.tasksByDate)) {
    if (!dateStr.startsWith(`${year}-`)) continue;
    const mode = state.dayModes[dateStr] ?? 'normal';
    const stats = calcDayStats(tasks, mode);
    yearTasks += stats.totalCount;
    yearDone += stats.completedCount;
    totalWeight += stats.totalWeight;
    completedWeight += stats.completedWeight;
    if (stats.totalCount > 0 && stats.progress >= 0.999) {
      perfectDays += 1;
    }
  }
  const yearRate = totalWeight > 0 ? Math.round((completedWeight / totalWeight) * 100) : 0;
  const yearStreak = jan8Stats.totalCount > 0 && jan8Stats.progress >= 0.999 ? 8 : 7;

  const cardBg = isDark ? 'bg-[#121216] border-[#26262E]' : 'bg-[#F8F9FA] border-[#DBE2EA]';
  const sheetBg = isDark ? 'bg-[#16161B] border-[#2C2C36]' : 'bg-[#FFFFFF] border-[#DBE2EA]';
  const muted = isDark ? 'text-zinc-400' : 'text-zinc-600';
  const iconBtn = isDark
    ? 'bg-[#1A1A20] border-[#2C2C36] text-zinc-200'
    : 'bg-[#F1F5F9] border-[#CBD5E1] text-zinc-800';

  const monthsToShow = scrollable
    ? MONTH_NAMES.map((name, idx) => ({ name, idx }))
    : year === 2028
      ? [
          { name: MONTH_NAMES[0], idx: 0 },
          { name: MONTH_NAMES[1], idx: 1 },
        ]
      : [
          { name: MONTH_NAMES[0], idx: 0 },
          { name: MONTH_NAMES[1], idx: 1 },
        ];

  const pages = [
    ['today', 'Today', CircleCheck], ['calendar', 'Calendar', CalendarDays],
    ['planner', 'Plan', CalendarRange], ['alarm', 'Alarm', AlarmClock], ['app-block', 'App Block', Ban],
  ] as const;
  const currentPage = activeScreen === 'day' || activeScreen === 'calendar-import' ? 'calendar' : activeScreen;
  const title = pages.find(([key]) => key === currentPage)?.[1];

  return (
    <DeviceFrame className={className}>
      {activeScreen === 'widget' ? (
        <PhoneAppWidget onOpenApp={() => setScreen('today')} />
      ) : (
        <div className="flex-1 min-h-0 flex flex-col px-3 pb-2 gap-2 relative overflow-hidden">
          <header className="flex items-center justify-between shrink-0 pt-1">
            <h3 className="text-[22px] font-bold tracking-tight">{title}</h3>
            <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open settings"
              className={`size-9 rounded-full border grid place-items-center ${cardBg}`}>
              <Settings size={18} />
            </button>
          </header>

          {currentPage === 'today' && <PhoneAppToday />}
          {currentPage === 'planner' && <PhoneAppPlanner />}
          {currentPage === 'alarm' && <PhoneAppAlarm onViewDay={dateStr => {
            dispatch({ type: 'SELECT_DATE', dateStr });
            setScreen('day');
          }} />}
          {currentPage === 'app-block' && <PhoneAppBlock />}
          {currentPage === 'calendar' && <>
          {/* Year Switcher */}
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className="w-full flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_YEAR', year: year - 1 })}
                aria-label="Previous year"
                className={`w-7 h-7 rounded-full border flex items-center justify-center ${iconBtn}`}
              >
                <ChevronLeft size={14} />
              </button>
              <div className="text-center">
                <div className="text-[20px] font-extrabold leading-none">{year}</div>
                <div className={`text-[9px] mt-0.5 ${muted}`}>
                  {elapsedPct.toFixed(2)}% elapsed · {elapsedDays}/{totalYearDays} days
                  {isLeap ? ' (leap)' : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_YEAR', year: year + 1 })}
                aria-label="Next year"
                className={`w-7 h-7 rounded-full border flex items-center justify-center ${iconBtn}`}
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <div
              className={`w-full h-1 rounded-full overflow-hidden ${
                isDark ? 'bg-[#22222A]' : 'bg-zinc-200'
              }`}
            >
              <div className="h-full bg-[#D65B20]" style={{ width: `${Math.max(4, elapsedPct)}%` }} />
            </div>
          </div>

          <p className={`text-[11px] ${muted}`}>{yearDone} of {yearTasks} tasks done</p>
          {/* 3 Stat Cards */}
          <div className="grid grid-cols-3 gap-1.5 shrink-0">
            <div className={`rounded-xl border px-2 py-1.5 text-center ${cardBg}`}>
              <div className="flex items-center justify-center gap-1 text-[13px] font-extrabold">
                <span>{yearRate}%</span>
                <BadgeCheck size={12} className="text-teal-600" />
              </div>
              <div className={`text-[8.5px] ${muted}`}>Weighted progress</div>
            </div>
            <div className={`rounded-xl border px-2 py-1.5 text-center ${cardBg}`}>
              <div className="flex items-center justify-center gap-1 text-[13px] font-extrabold">
                <span>{yearStreak}</span>
                <Flame size={12} className="text-[#FF6D00]" />
              </div>
              <div className={`text-[8.5px] ${muted}`}>Day streak</div>
            </div>
            <div className={`rounded-xl border px-2 py-1.5 text-center ${cardBg}`}>
              <div className="flex items-center justify-center gap-1 text-[13px] font-extrabold">
                <span>{perfectDays}</span>
                <Sparkles size={11} className="text-emerald-400" />
              </div>
              <div className={`text-[8.5px] ${muted}`}>Days completed</div>
            </div>
          </div>

          {/* Month Grids */}
          <div
            className={`flex-1 min-h-0 flex flex-col gap-2 ${
              scrollable ? 'overflow-y-auto phone-scroll pr-0.5 pb-2' : 'overflow-hidden pb-9'
            }`}
          >
            {monthsToShow.map(({ name, idx }) => {
              const firstDay = new Date(year, idx, 1).getDay();
              const dayCount = new Date(year, idx + 1, 0).getDate();
              const prefix = `${year}-${String(idx + 1).padStart(2, '0')}`;

              return (
                <div key={name} className={`rounded-xl border p-2.5 ${cardBg}`}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[12px] font-bold">{name}</span>
                    {idx === 1 && isLeap && (
                      <span className="text-[9px] font-mono-date text-teal-600 font-semibold">
                        29 DAYS · LEAP
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-7 gap-y-1.5 gap-x-0.5 place-items-center">
                    {WEEKDAYS.map((w, i) => (
                      <span key={`${w}-${i}`} className={`text-[8.5px] font-semibold ${muted}`}>
                        {w}
                      </span>
                    ))}
                    {Array.from({ length: firstDay }, (_, g) => (
                      <span key={`gap-${g}`} />
                    ))}
                    {Array.from({ length: dayCount }, (_, i) => {
                      const day = i + 1;
                      const dateStr = `${prefix}-${String(day).padStart(2, '0')}`;
                      const tasks = state.tasksByDate[dateStr] ?? [];
                      const mode = state.dayModes[dateStr] ?? 'normal';
                      const stats = calcDayStats(tasks, mode);
                      const isToday = dateStr === CAMPAIGN.demoDate;
                      const isFrozen = dateStr < CAMPAIGN.demoDate;
                      const isSelected = dateStr === sheetDate;

                      return (
                        <button
                          key={dateStr}
                          type="button"
                          onClick={() => {
                            dispatch({ type: 'SELECT_DATE', dateStr });
                            setScreen('day');
                          }}
                          aria-label={`${name} ${day}, ${year}`}
                          className={`rounded-full transition-transform hover:scale-110 ${
                            isSelected ? 'ring-1 ring-zinc-500' : ''
                          }`}
                        >
                          <ProgressRingSvg
                            size={25}
                            progress={stats.progress}
                            mode={mode}
                            dayNumber={day}
                            isToday={isToday}
                            isFrozen={isFrozen}
                            isDark={isDark}
                            showCenterContent
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          </>}
          <nav aria-label="App pages" className="grid grid-cols-5 shrink-0 border-t border-current/10 pt-2">
            {pages.map(([key, label, Icon]) => (
              <button key={key} type="button" aria-current={currentPage === key ? 'page' : undefined}
                onClick={() => setScreen(key)}
                className={`flex flex-col items-center gap-1 text-[9px] whitespace-nowrap ${currentPage === key ? 'font-bold' : muted}`}>
                <Icon size={18} />{label}
              </button>
            ))}
          </nav>

          {(menuOpen || activeScreen === 'calendar-import') && (
            <PhoneAppMenu
              key={activeScreen === 'calendar-import' ? 'calendar-import' : 'menu'}
              initialPage={activeScreen === 'calendar-import' ? 'calendar' : null}
              close={() => {
                if (activeScreen === 'calendar-import') setScreen('calendar');
                else setMenuOpen(false);
              }}
              openWidget={() => setScreen('widget')}
            />
          )}


          {(activeScreen === 'day') && (
            <div className="absolute inset-0 z-20 bg-black/60 flex flex-col justify-end pt-7">
              <div
                className={`flex-1 min-h-0 rounded-t-2xl border-t flex flex-col overflow-hidden shadow-2xl ${sheetBg}`}
              >
                {activeScreen === 'day' && (
                  <PhoneAppDaySheet
                    dateStr={sheetDate}
                    scrollable={true}
                    onClose={() => setScreen('calendar')}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </DeviceFrame>
  );
}
