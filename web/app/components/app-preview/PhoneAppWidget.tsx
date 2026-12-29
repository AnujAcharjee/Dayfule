'use client';

import React from 'react';
import { Bell, Check, Eye, EyeOff, Smartphone } from 'lucide-react';
import { CAMPAIGN } from '../../campaign';
import { calcDayStats, orderedTasks, useDemo } from '../../state/demoStore';

export function PhoneAppWidget({ onOpenApp }: { onOpenApp?: () => void }) {
  const { state, dispatch } = useDemo();
  const isDark = state.demoTheme === 'dark';
  const tasks = orderedTasks(state.tasksByDate[CAMPAIGN.demoDate] ?? []);
  const mode = state.dayModes[CAMPAIGN.demoDate] ?? 'normal';
  const stats = calcDayStats(tasks, mode);

  const surfaceBg = isDark ? 'bg-[#101014] text-zinc-100' : 'bg-[#F3F4F6] text-zinc-900';
  const cardCls = isDark
    ? 'bg-[#121216] border-[#272732]'
    : 'bg-[#F8F9FA] border-[#E5E7EB]';
  const controlBg = isDark
    ? 'bg-[#1A1A20] border-[#2C2C36] text-zinc-100'
    : 'bg-white border-[#D6DCE5] text-zinc-900';
  const subBarBg = isDark
    ? 'bg-[#16161B] border-[#24242D] text-zinc-400'
    : 'bg-[#E9EDF3] border-[#D6DCE5] text-zinc-600';
  const mutedText = isDark ? 'text-zinc-400' : 'text-zinc-600';

  return (
    <div className={`flex-1 min-h-0 flex flex-col justify-between p-3 ${surfaceBg}`}>
      {/* Simulated Android launcher top icons */}
      <div className="grid grid-cols-4 gap-2 pt-1 opacity-75">
        {[
          { name: 'Dayfule', active: true },
          { name: 'Clock', active: false },
          { name: 'Notes', active: false },
          { name: 'Files', active: false },
        ].map((item) => (
          <button
            key={item.name}
            type="button"
            onClick={item.active ? onOpenApp : undefined}
            className="flex flex-col items-center gap-1 disabled:cursor-default"
            disabled={!item.active || !onOpenApp}
          >
            <div
              className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                item.active
                  ? 'bg-[#FF6D00]/20 border-[#FF6D00]/60 text-[#FF6D00]'
                  : isDark
                    ? 'bg-zinc-800 border-zinc-700'
                    : 'bg-white border-zinc-300'
              }`}
            >
              {item.active && <Smartphone size={14} />}
            </div>
            <span className={`text-[8.5px] ${mutedText}`}>{item.name}</span>
          </button>
        ))}
      </div>

      {/* Resizable Android Home-Screen Widget */}
      <button
        type="button"
        onClick={onOpenApp}
        disabled={!onOpenApp}
        className={`w-full text-left rounded-2xl border transition-colors p-3 shadow-xl space-y-2.5 ${cardCls}`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-[13px] font-bold">Today</span>
          </div>

          {mode === 'break' ? (
            <span className="px-1.5 py-0.5 rounded bg-[#FF8DA1] text-[#111110] text-[9px] font-extrabold">
              BREAK
            </span>
          ) : mode === 'exam' ? (
            <span className="px-1.5 py-0.5 rounded bg-[#FFD600] text-[#111110] text-[9px] font-extrabold">
              EXAMS
            </span>
          ) : (
            <span
              className={`px-1.5 py-0.5 rounded border text-[9.5px] font-mono-date font-bold ${
                isDark ? 'bg-[#1C1C22] border-[#32323E]' : 'bg-[#F1F5F9] border-[#CBD5E1]'
              }`}
            >
              {stats.totalCount ? Math.round(stats.completedCount / stats.totalCount * 100) : 0}% ({stats.completedCount}/{stats.totalCount})
            </span>
          )}
        </div>

        <div className="max-h-36 overflow-y-auto space-y-1.5">
          {mode === 'break' ? (
            <div className={`text-[10.5px] ${mutedText}`}>Break Day active. No tasks shown.</div>
          ) : tasks.length === 0 ? (
            <div className={`text-[10.5px] ${mutedText}`}>No tasks added for Jan 8 yet.</div>
          ) : (
            tasks.map((task) => (
              <div key={task.id} className="flex items-center gap-2 text-[10.5px]">
                <span
                  className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                    task.completed
                      ? 'border-[#2ECC71] bg-[#2ECC71] text-white'
                      : isDark
                        ? 'border-zinc-500 text-transparent'
                        : 'border-zinc-400 text-transparent'
                  }`}
                >
                  <Check size={8} strokeWidth={3} />
                </span>
                <span
                  className={`truncate ${
                    task.completed
                      ? isDark
                        ? 'text-zinc-500 line-through'
                        : 'text-zinc-400 line-through'
                      : isDark
                        ? 'text-zinc-100'
                        : 'text-zinc-900'
                  }`}
                >
                  {state.widgetPrivate ? 'Task' : task.isCalendarEvent ? 'Calendar event' : task.title}
                </span>
              </div>
            ))
          )}
        </div>
      </button>

      {/* Privacy & Local Reminder Controls */}
      <div className="max-h-36 overflow-y-auto space-y-1.5">
        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_WIDGET_PRIVACY' })}
          aria-pressed={state.widgetPrivate}
          className={`w-full py-2 px-3 rounded-xl border text-[10.5px] font-semibold flex items-center justify-between ${controlBg}`}
        >
          <span className="inline-flex items-center gap-1.5">
            {state.widgetPrivate ? <EyeOff size={12} /> : <Eye size={12} />}
            <span>Private Widget</span>
          </span>
          <span className={`text-[9.5px] font-mono-date ${mutedText}`}>
            {state.widgetPrivate ? 'ON · Masked' : 'OFF'}
          </span>
        </button>

        <div className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between text-[9.5px] ${subBarBg}`}>
          <span className="inline-flex items-center gap-1">
            <Bell size={10} /> Local Reminders
          </span>
          <span className="font-mono-date">8:00 AM · 11:00 PM</span>
        </div>
      </div>
    </div>
  );
}
