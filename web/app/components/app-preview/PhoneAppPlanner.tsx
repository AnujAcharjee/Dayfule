'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { getPlannerSchedule, PlannerPreset, TaskPriority, useDemo } from '../../state/demoStore';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const PRESET_LABELS: { id: PlannerPreset; label: string; summary: string }[] = [
  { id: '7d', label: '7 Days', summary: 'Jan 9 – Jan 15 · 7 days' },
  { id: 'weekdays', label: 'Weekdays', summary: 'Mon–Fri · Jan 11 – Jan 22' },
  { id: '30d', label: '30 Days', summary: 'Jan 9 – Feb 7 · 30 days' },
];

export function PhoneAppPlanner() {
  const { state, dispatch, selectedResolution } = useDemo();
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [planTitle, setPlanTitle] = useState('');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [manage, setManage] = useState(false);
  const plans = Object.entries(state.tasksByDate).flatMap(([date, tasks]) =>
    tasks.filter(task => task.id.startsWith('plan-')).map(task => ({ date, task }))
  );
  const isDark = state.demoTheme === 'dark';

  const cardBg = isDark ? 'bg-[#121216] border-[#26262E]' : 'bg-[#F8F9FA] border-[#DBE2EA]';
  const muted = isDark ? 'text-zinc-400' : 'text-zinc-600';

  const firstDay = new Date(2027, 0, 1).getDay();
  const daysInJan = 31;

  const schedule = useMemo(
    () => getPlannerSchedule(state.plannerPreset, state.dayModes),
    [state.plannerPreset, state.dayModes]
  );
  const activeSet = useMemo(() => new Set(schedule.activeDates), [schedule.activeDates]);

  const activePresetMeta =
    PRESET_LABELS.find((p) => p.id === state.plannerPreset) ?? PRESET_LABELS[0];

  const handleSavePlan = () => {
    dispatch({
      type: 'SAVE_PLAN',
      title: planTitle || selectedResolution.title,
      priority,
      preset: state.plannerPreset,
    });
    setSavedFeedback(true);
    setManage(true);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col px-3 pb-2 gap-1.5">
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-current/10 p-1 text-xs">
        {['Create', 'Manage'].map((label, index) => (
          <button key={label} type="button" aria-pressed={manage === !!index}
            className={`rounded-lg py-2 ${manage === !!index ? 'bg-current/10 font-bold' : muted}`}
            onClick={() => setManage(!!index)}>{label}</button>
        ))}
      </div>
      {manage ? <div className="space-y-3 overflow-y-auto text-xs">
        {plans.length ? <>
          <p className="font-semibold">{plans[0].task.title}</p>
          <p>{plans.filter(({ task }) => task.completed).length} of {plans.length} tasks done</p>
          <button type="button" className="rounded-lg border border-current/15 p-2" onClick={() => {
            if (window.confirm('Remove upcoming unfinished tasks?')) {
              plans.filter(({ task }) => !task.completed).forEach(({ date, task }) =>
                dispatch({ type: 'DELETE_TASK', dateStr: date, taskId: task.id }));
            }
          }}>Remove upcoming tasks</button>
        </> : <p>No active plans.</p>}
      </div> : <>
      {/* Editable Goal Title */}
      <input
        type="text"
        value={planTitle}
        onChange={(e) => setPlanTitle(e.target.value)}
        placeholder={selectedResolution.title}
        aria-label="Plan task title"
        className={`rounded-xl border px-2.5 py-1.5 text-[11.5px] font-semibold bg-transparent ${
          isDark ? 'border-[#26262E] text-white' : 'border-[#DBE2EA] text-zinc-900'
        }`}
      />

      {/* Priority Weight Strip */}
      <div className="grid grid-cols-3 gap-1.5 text-[9.5px] font-semibold">
        {(
          [
            { id: 'low', label: 'Low 0.5×', color: '#00C7BE' },
            { id: 'normal', label: 'Medium 1×', color: '#82828A' },
            { id: 'high', label: 'High 1.5×', color: '#AF52DE' },
          ] as const
        ).map((item) => {
          const active = priority === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPriority(item.id)}
              aria-pressed={active}
              className={`rounded-lg border px-2 py-1 text-center transition-colors ${
                active ? '' : cardBg
              }`}
              style={
                active
                  ? {
                      borderColor: `${item.color}B3`,
                      backgroundColor: `${item.color}1A`,
                      color: item.color,
                    }
                  : undefined
              }
            >
              <span
                className="inline-block w-1.5 h-1.5 rounded-full mr-1"
                style={{ backgroundColor: item.color }}
              />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Planner Preset Toggle */}
      <div className="grid grid-cols-3 gap-1.5">
        {PRESET_LABELS.map((preset) => {
          const active = state.plannerPreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => dispatch({ type: 'SET_PLANNER_PRESET', preset: preset.id })}
              className={`rounded-lg border py-1 text-[9.5px] font-bold transition-colors ${
                active
                  ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                  : `${cardBg} ${muted}`
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Calendar Map */}
      <div className={`flex-1 min-h-0 rounded-xl border p-2 flex flex-col justify-between ${cardBg}`}>
        <div className="flex items-center justify-between gap-1">
          <span className="text-[10.5px] font-bold">
            {state.plannerPreset === '30d' ? 'Jan – Feb 2027' : 'January 2027'}
          </span>
          <span className="text-[8.5px] text-[#10B981] font-semibold">
            {activePresetMeta.summary}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-y-0.5 text-center text-[9px] font-mono-date">
          {WEEKDAYS.map((w, idx) => (
            <span key={`${w}-${idx}`} className={`text-[8px] font-sans font-bold ${muted}`}>
              {w}
            </span>
          ))}
          {Array.from({ length: firstDay }, (_, g) => (
            <span key={`gap-${g}`} />
          ))}
          {Array.from({ length: daysInJan }, (_, i) => {
            const d = i + 1;
            const dateStr = `2027-01-${String(d).padStart(2, '0')}`;
            const isBreak = state.dayModes[dateStr] === 'break';
            const highlighted = activeSet.has(dateStr);

            return (
              <div key={dateStr} className="flex items-center justify-center">
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center ${
                    d === 8
                      ? 'bg-[#10B981] text-[#052E16] font-bold'
                      : highlighted
                        ? 'bg-[#10B981]/20 text-[#10B981] font-semibold'
                        : isBreak
                          ? 'text-[#FF8DA1] line-through'
                          : muted
                  }`}
                >
                  {d}
                </span>
              </div>
            );
          })}
        </div>

        {/* February 1-7 continuation when 30 Days spans into February */}
        {state.plannerPreset === '30d' && (
          <div className="flex items-center justify-between px-1 py-0.5 rounded bg-[#10B981]/10 text-[9px] font-mono-date">
            <span className="font-bold text-[#10B981]">Feb</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5, 6, 7].map((febDay) => {
                const key = `2027-02-0${febDay}`;
                const isBreak = state.dayModes[key] === 'break';
                return (
                  <span
                    key={key}
                    className={`w-4 h-4 rounded-full flex items-center justify-center ${
                      isBreak ? 'text-[#FF8DA1] line-through' : 'bg-[#10B981]/25 text-[#10B981] font-bold'
                    }`}
                  >
                    {febDay}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[9px]">
          <span className={`inline-flex items-center gap-1 ${muted}`}>
            <CheckCircle2 size={10} className="text-[#10B981]" />
            {schedule.activeDates.length} days ({schedule.skippedBreakCount} Break skipped)
          </span>
          <button
            type="button"
            onClick={handleSavePlan}
            className="px-2.5 py-1 rounded-lg border border-current/15 bg-current/5 text-[9.5px] font-bold"
          >
            {savedFeedback ? 'Saved ✓' : 'Save Plan'}
          </button>
        </div>
      </div>
      </>}
    </div>
  );
}
