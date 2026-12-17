'use client';

import React, { useState } from 'react';
import {
  AlarmClock,
  BadgeCheck,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  LayoutGrid,
  Menu,
  Moon,
  Plus,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  X,
  Zap,
} from 'lucide-react';
import { CAMPAIGN } from '../../campaign';
import { calcDayStats, useDemo } from '../../state/demoStore';
import { DeviceFrame } from '../DeviceFrame';
import { PhoneAppAlarm } from './PhoneAppAlarm';
import { PhoneAppDaySheet } from './PhoneAppDaySheet';
import { PhoneAppPlanner } from './PhoneAppPlanner';
import { PhoneAppWidget } from './PhoneAppWidget';
import { ProgressRingSvg } from './ProgressRingSvg';

export type PhoneAppScreen = 'calendar' | 'day' | 'planner' | 'alarm' | 'widget';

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
  const [internalScreen, setInternalScreen] = useState<PhoneAppScreen>('calendar');
  const [dockCollapsed, setDockCollapsed] = useState(false);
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
  const elapsedPct = Math.round((elapsedDays / totalYearDays) * 100);

  const jan8Tasks = state.tasksByDate[CAMPAIGN.demoDate] ?? [];
  const jan8Mode = state.dayModes[CAMPAIGN.demoDate] ?? 'normal';
  const jan8Stats = calcDayStats(jan8Tasks, jan8Mode);

  let totalWeight = 0;
  let completedWeight = 0;
  let perfectDays = 0;
  for (const [dateStr, tasks] of Object.entries(state.tasksByDate)) {
    if (!dateStr.startsWith(`${year}-`)) continue;
    const mode = state.dayModes[dateStr] ?? 'normal';
    const stats = calcDayStats(tasks, mode);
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

  const tasksRemaining = Math.max(0, jan8Stats.totalCount - jan8Stats.completedCount);

  return (
    <DeviceFrame className={className}>
      {activeScreen === 'widget' ? (
        <PhoneAppWidget onOpenApp={() => setScreen('calendar')} />
      ) : (
        <div className="flex-1 min-h-0 flex flex-col px-3 pb-2 gap-2 relative overflow-hidden">
          {/* App Header */}
          <div className="flex items-center justify-between pt-0.5 shrink-0">
            <span className="text-[19px] font-extrabold tracking-tight text-[#FF6D00]">
              Dayfule
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => dispatch({ type: 'TOGGLE_COMPACT' })}
                aria-label="Toggle compact calendar"
                aria-pressed={state.compactView}
                className={`w-7 h-7 rounded-full border flex items-center justify-center ${iconBtn}`}
              >
                <LayoutGrid size={12} />
              </button>
              <button
                type="button"
                onClick={() =>
                  dispatch({
                    type: 'SET_DEMO_THEME',
                    theme: isDark ? 'light' : 'dark',
                  })
                }
                aria-label="Toggle app preview theme"
                className={`w-7 h-7 rounded-full border flex items-center justify-center ${iconBtn}`}
              >
                {isDark ? <Sun size={12} /> : <Moon size={12} />}
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Open Dayfule menu"
                className={`relative w-7 h-7 rounded-full border flex items-center justify-center ${iconBtn}`}
              >
                <Menu size={12} />
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500" />
              </button>
            </div>
          </div>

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
                  {elapsedPct}% elapsed · {elapsedDays}/{totalYearDays} days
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
              <div className="h-full bg-[#0A84FF]" style={{ width: `${Math.max(4, elapsedPct)}%` }} />
            </div>
          </div>

          {/* 3 Stat Cards */}
          <div className="grid grid-cols-3 gap-1.5 shrink-0">
            <div className={`rounded-xl border px-2 py-1.5 text-center ${cardBg}`}>
              <div className="flex items-center justify-center gap-1 text-[13px] font-extrabold">
                <span>{yearRate}%</span>
                <BadgeCheck size={12} className="text-[#0A84FF]" />
              </div>
              <div className={`text-[8.5px] ${muted}`}>Task Success</div>
            </div>
            <div className={`rounded-xl border px-2 py-1.5 text-center ${cardBg}`}>
              <div className="flex items-center justify-center gap-1 text-[13px] font-extrabold">
                <span>{yearStreak}</span>
                <Flame size={12} className="text-[#FF6D00]" />
              </div>
              <div className={`text-[8.5px] ${muted}`}>Day Streak</div>
            </div>
            <div className={`rounded-xl border px-2 py-1.5 text-center ${cardBg}`}>
              <div className="flex items-center justify-center gap-1 text-[13px] font-extrabold">
                <span>{perfectDays}</span>
                <Sparkles size={11} className="text-emerald-400" />
              </div>
              <div className={`text-[8.5px] ${muted}`}>Perfect Days</div>
            </div>
          </div>

          {/* Today Focus Banner */}
          <div
            className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 shrink-0 ${cardBg}`}
          >
            <div className="w-6 h-6 rounded-lg bg-emerald-500/15 flex items-center justify-center shrink-0">
              <Zap size={12} className="text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-bold truncate">
                {jan8Mode === 'break'
                  ? 'Break Day Active'
                  : tasksRemaining === 0 && jan8Stats.totalCount > 0
                    ? 'All tasks done for Jan 8!'
                    : `${tasksRemaining} ${tasksRemaining === 1 ? 'task' : 'tasks'} left on Jan 8`}
              </div>
              <div className={`text-[9px] truncate ${muted}`}>
                {jan8Mode === 'break'
                  ? 'Rest day protects your streak'
                  : `${jan8Stats.completedCount}/${jan8Stats.totalCount} done · Weighted ${jan8Stats.pct}%`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'SELECT_DATE', dateStr: CAMPAIGN.demoDate });
                setScreen('day');
              }}
              aria-label="Open January 8 tasks"
              className="w-6 h-6 rounded-full bg-[#0A84FF] text-white flex items-center justify-center shrink-0"
            >
              <Plus size={13} />
            </button>
          </div>

          {/* Month Grids */}
          <div
            className={`flex-1 min-h-0 flex flex-col gap-2 ${
              scrollable ? 'overflow-y-auto phone-scroll pr-0.5 pb-10' : 'overflow-hidden pb-9'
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
                      <span className="text-[9px] font-mono-date text-[#0A84FF] font-semibold">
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
                            isSelected ? 'ring-1 ring-[#0A84FF]' : ''
                          }`}
                        >
                          <ProgressRingSvg
                            size={state.compactView ? 18 : 25}
                            progress={stats.progress}
                            mode={mode}
                            dayNumber={day}
                            isToday={isToday}
                            isFrozen={isFrozen}
                            isDark={isDark}
                            showCenterContent={!state.compactView}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Floating Dock + Side-Pull Shrink Tab */}
          <div className="absolute bottom-1.5 right-0 flex items-center gap-1.5 z-10">
            {!dockCollapsed && (
              <>
                <button
                  type="button"
                  onClick={() => setScreen('planner')}
                  className="h-7 px-2.5 rounded-full bg-[#10B981] text-white text-[10px] font-bold inline-flex items-center gap-1 shadow-md"
                >
                  <CalendarRange size={11} />
                  <span>Plan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'SELECT_DATE', dateStr: CAMPAIGN.demoDate });
                    setScreen('day');
                  }}
                  className="h-7 px-2.5 rounded-full bg-[#0A84FF] text-white text-[10px] font-bold inline-flex items-center gap-1 shadow-md"
                >
                  <Target size={11} />
                  <span>Today</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('alarm')}
                  aria-label="Open Wake Up Alarm"
                  className={`w-7 h-7 rounded-full border flex items-center justify-center shadow-md ${iconBtn}`}
                >
                  <AlarmClock size={12} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setDockCollapsed((v) => !v);
                dispatch({ type: 'MARK_UI_TRIED' });
              }}
              aria-label={dockCollapsed ? 'Expand bottom actions' : 'Shrink bottom actions'}
              className={`h-7 pl-1 pr-0.5 rounded-l-lg border border-r-0 border-[#0A84FF]/40 flex items-center gap-0.5 ${
                isDark ? 'bg-[#121216]' : 'bg-[#F8F9FA]'
              }`}
            >
              {dockCollapsed ? (
                <ChevronLeft size={11} className="text-[#0A84FF]" />
              ) : (
                <ChevronRight size={11} className="text-[#0A84FF]" />
              )}
              <span className="w-[2px] h-3.5 rounded-full bg-[#0A84FF]" />
            </button>
          </div>

          {/* Quick Menu Popover inside phone */}
          {menuOpen && (
            <div className="absolute inset-0 z-30 bg-black/55 flex flex-col justify-start p-3">
              <div className={`rounded-2xl border p-3 space-y-2 shadow-2xl ${sheetBg}`}>
                <div
                  className={`flex items-center justify-between pb-1 border-b ${
                    isDark ? 'border-white/10' : 'border-zinc-200'
                  }`}
                >
                  <span className="text-[12px] font-bold">Dayfule Menu</span>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close menu"
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-zinc-200 text-zinc-700'
                    }`}
                  >
                    <X size={12} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'TOGGLE_WIDGET_PRIVACY' })}
                  className={`w-full px-2.5 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between ${cardBg}`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {state.widgetPrivate ? <EyeOff size={12} /> : <Eye size={12} />}
                    <span>Private Widget</span>
                  </span>
                  <span className="text-[10px] font-mono-date text-[#0A84FF]">
                    {state.widgetPrivate ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('widget')}
                  className={`w-full px-2.5 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between ${cardBg}`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Smartphone size={12} />
                    <span>Preview Android Widget</span>
                  </span>
                  <span className="text-[10px] text-[#FF6D00]">Open →</span>
                </button>
              </div>
            </div>
          )}

          {/* Real App Bottom Sheets Overlaid Over Calendar */}
          {(activeScreen === 'day' || activeScreen === 'planner' || activeScreen === 'alarm') && (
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
                {activeScreen === 'planner' && (
                  <PhoneAppPlanner onClose={() => setScreen('calendar')} />
                )}
                {activeScreen === 'alarm' && (
                  <PhoneAppAlarm
                    onClose={() => setScreen('calendar')}
                    onViewDay={(dateStr) => {
                      dispatch({ type: 'SELECT_DATE', dateStr });
                      setScreen('day');
                    }}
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
