'use client';

import React, { useState } from 'react';
import {
  Check,
  Lock,
  Pencil,
  Plus,
  Smile,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { CAMPAIGN } from '../../campaign';
import { calcDayStats, orderedTasks, DayMode, DemoTask, TaskPriority, useDemo } from '../../state/demoStore';
import { ProgressRingSvg } from './ProgressRingSvg';

interface PhoneAppDaySheetProps {
  dateStr?: string;
  scrollable?: boolean;
  onClose?: () => void;
}

const PRIORITY_COLOR: Record<TaskPriority, string> = {
  low: '#00C7BE',
  normal: '#FF9500',
  high: '#AF52DE',
};

function formatDateHeading(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function PhoneAppDaySheet({
  dateStr,
  scrollable = false,
  onClose,
}: PhoneAppDaySheetProps) {
  const { state, dispatch } = useDemo();
  const isDark = state.demoTheme === 'dark';
  const activeDate = dateStr ?? state.selectedDate;
  const tasks = orderedTasks(state.tasksByDate[activeDate] ?? []);
  const isFrozen = activeDate < CAMPAIGN.demoDate;
  const dayMode = state.dayModes[activeDate] ?? 'normal';
  const stats = calcDayStats(tasks, dayMode);

  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('normal');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmBreak, setConfirmBreak] = useState(false);

  const cardBg = isDark ? 'bg-[#121216] border-[#26262E]' : 'bg-[#F8F9FA] border-[#DBE2EA]';
  const muted = isDark ? 'text-zinc-400' : 'text-zinc-600';

  const handleModeClick = (nextMode: DayMode) => {
    if (isFrozen) return;
    if (nextMode === 'break' && dayMode !== 'break' && tasks.length > 0) {
      setConfirmBreak(true);
      return;
    }
    setConfirmBreak(false);
    dispatch({
      type: 'SET_DAY_MODE',
      dateStr: activeDate,
      mode: dayMode === nextMode ? 'normal' : nextMode,
    });
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    dispatch({
      type: 'ADD_TASK',
      dateStr: activeDate,
      title: newTitle.trim(),
      priority: newPriority,
    });
    setNewTitle('');
    setShowAddForm(false);
  };

  const startEdit = (task: DemoTask) => {
    setEditingId(task.id);
    setEditingTitle(task.title);
  };

  const commitEdit = (task: DemoTask) => {
    if (editingTitle.trim()) {
      dispatch({
        type: 'EDIT_TASK',
        dateStr: activeDate,
        taskId: task.id,
        title: editingTitle.trim(),
        priority: task.priority,
        note: task.note,
      });
    }
    setEditingId(null);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col px-3 pb-2 gap-2">
      {/* Sheet Handle + Header */}
      <div className="w-8 h-1 rounded-full bg-zinc-600/60 mx-auto mt-0.5 shrink-0" />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-[13px] font-bold leading-snug truncate">
            {formatDateHeading(activeDate)}
          </h4>
          {isFrozen && (
            <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 text-[9px] font-bold uppercase tracking-wider">
              <Lock size={9} /> Frozen History
            </span>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close day sheet"
            className={`w-6 h-6 rounded-full flex items-center justify-center ${
              isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-zinc-200 text-zinc-700'
            }`}
          >
            <X size={12} />
          </button>
        )}
      </div>

      {/* Progress & Break/Exam/Add Controls */}
      <div className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-1.5 ${cardBg}`}>
        <div className="flex items-center gap-2">
          <ProgressRingSvg
            size={32}
            progress={stats.progress}
            mode={dayMode}
            isToday={!isFrozen}
            isFrozen={isFrozen}
            isDark={isDark}
            showCenterContent={dayMode !== 'normal' || stats.progress >= 0.999}
          />
          <div className="text-[10px] font-mono-date font-bold">{stats.pct}%</div>
        </div>

        {!isFrozen ? (
          <div className="flex items-center gap-1 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => handleModeClick('break')}
              className={`px-2 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 ${
                dayMode === 'break'
                  ? 'border-[#FF8DA1] bg-[#FF8DA1]/15 text-[#FF8DA1]'
                  : 'border-[#FF8DA1]/50 text-[#FF8DA1]'
              }`}
            >
              <Smile size={10} />
              <span>Break</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeClick('exam')}
              className={`px-2 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 ${
                dayMode === 'exam'
                  ? 'border-[#FFD600] bg-[#FFD600]/15 text-[#FFD600]'
                  : 'border-[#FFD600]/50 text-[#FFD600]'
              }`}
            >
              <Trophy size={10} />
              <span>Exam</span>
            </button>
            {dayMode !== 'break' && (
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="px-2 py-1 rounded-lg border border-current/15 bg-current/5 text-[10px] font-bold inline-flex items-center gap-0.5"
              >
                <Plus size={10} />
                <span>Add Task</span>
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => dispatch({ type: 'SELECT_DATE', dateStr: CAMPAIGN.demoDate })}
            className="px-2.5 py-1 rounded-lg border border-current/15 bg-current/5 text-[10px] font-bold"
          >
            Open Today
          </button>
        )}
      </div>

      {/* Break Day Confirmation Banner */}
      {confirmBreak && (
        <div className="rounded-xl border border-[#FF8DA1]/50 bg-[#FF8DA1]/10 p-2.5 text-[10px] space-y-2">
          <p className="font-semibold">
            Switch to Break Day? Scheduled tasks on {activeDate.slice(5)} will be cleared so your streak rests safely.
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmBreak(false)}
              className="px-2 py-1 rounded border border-zinc-600 text-zinc-300 font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmBreak(false);
                dispatch({ type: 'SET_DAY_MODE', dateStr: activeDate, mode: 'break' });
              }}
              className="px-2.5 py-1 rounded bg-[#FF8DA1] text-[#111110] font-bold"
            >
              Confirm Break
            </button>
          </div>
        </div>
      )}

      {/* Quick Inline Task Composer */}
      {showAddForm && !isFrozen && dayMode !== 'break' && (
        <form onSubmit={handleAdd} className={`rounded-xl border p-2 space-y-1.5 ${cardBg}`}>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="New task title..."
            className={`w-full px-2 py-1 rounded text-[11px] border bg-transparent ${
              isDark ? 'border-zinc-700 text-white' : 'border-zinc-300 text-zinc-900'
            }`}
          />
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              {(['low', 'normal', 'high'] as TaskPriority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setNewPriority(p)}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
                    newPriority === p
                      ? 'border-[#0D9488] text-[#0D9488]'
                      : isDark
                        ? 'border-zinc-700 text-zinc-400'
                        : 'border-zinc-300 text-zinc-600'
                  }`}
                >
                  {p === 'low' ? 'Low 0.5×' : p === 'normal' ? 'Medium 1×' : 'High 1.5×'}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="px-2.5 py-1 rounded border border-current/15 bg-current/5 text-[10px] font-bold"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {/* Task List */}
      <div className={`flex-1 min-h-0 flex flex-col gap-1.5 ${scrollable ? 'overflow-y-auto phone-scroll pr-0.5' : 'overflow-hidden'}`}>
        <div className="flex items-center justify-between px-0.5 text-[9.5px] font-bold uppercase tracking-wider">
          <span className={muted}>
            {stats.completedCount} of {stats.totalCount} tasks done
          </span>
          {stats.totalCount > 0 && stats.progress >= 0.999 ? (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <Sparkles size={10} /> 100% Rainbow Ring
            </span>
          ) : (
            <span className="text-emerald-400">
              {stats.totalWeight > 0 ? `Weighted ${stats.pct}%` : ''}
            </span>
          )}
        </div>

        {dayMode === 'break' ? (
          <div className={`rounded-xl border p-4 text-center space-y-1 ${cardBg}`}>
            <Smile size={20} className="mx-auto text-[#FF8DA1]" />
            <div className="text-[11px] font-bold">Break Day (Rest Protected)</div>
            <p className={`text-[9.5px] ${muted}`}>
              No tasks scheduled. Your streak stays unbroken while you recover.
            </p>
          </div>
        ) : tasks.length === 0 ? (
          <div className={`rounded-xl border p-4 text-center text-[10.5px] ${cardBg} ${muted}`}>
            No tasks scheduled yet (0% weighted progress).
          </div>
        ) : (
          tasks.map((task) => {
            const stripeColor = task.completed ? '#10B981' : PRIORITY_COLOR[task.priority];
            return (
              <div
                key={task.id}
                className={`rounded-xl border px-2.5 py-2 flex items-center gap-2 relative overflow-hidden ${cardBg}`}
              >
                <span
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r"
                  style={{ backgroundColor: stripeColor }}
                />

                <button
                  type="button"
                  disabled={isFrozen}
                  onClick={() =>
                    dispatch({ type: 'TOGGLE_TASK', dateStr: activeDate, taskId: task.id })
                  }
                  aria-label={`Mark ${task.title} complete`}
                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ml-1 ${
                    task.completed
                      ? 'bg-[#2ECC71] border-[#2ECC71] text-white'
                      : isDark
                        ? 'border-zinc-500'
                        : 'border-zinc-400'
                  }`}
                >
                  {task.completed && <Check size={10} strokeWidth={3} />}
                </button>

                <div className="flex-1 min-w-0">
                  {editingId === task.id ? (
                    <input
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onBlur={() => commitEdit(task)}
                      onKeyDown={(e) => e.key === 'Enter' && commitEdit(task)}
                      autoFocus
                      className="w-full text-[11px] bg-transparent border-b border-[#0D9488] outline-none"
                    />
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[11px] font-semibold truncate ${
                          task.completed ? `line-through ${muted}` : ''
                        }`}
                      >
                        {task.title}
                      </span>
                      {task.priority !== 'normal' && (
                        <span
                          className="px-1 py-[1px] rounded text-[8px] font-bold uppercase shrink-0"
                          style={{
                            color: PRIORITY_COLOR[task.priority],
                            backgroundColor: `${PRIORITY_COLOR[task.priority]}1F`,
                          }}
                        >
                          {task.priority === 'high' ? 'HIGH' : 'LOW'}
                        </span>
                      )}
                    </div>
                  )}
                  {task.note && (
                    <div className={`text-[9px] truncate ${muted}`}>{task.note}</div>
                  )}
                </div>

                {isFrozen ? (
                  <Lock size={11} className={muted} />
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(task)}
                      aria-label={`Edit ${task.title}`}
                      className={muted}
                    >
                      <Pencil size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({ type: 'DELETE_TASK', dateStr: activeDate, taskId: task.id })
                      }
                      aria-label={`Delete ${task.title}`}
                      className="text-red-400/80 hover:text-red-400"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
