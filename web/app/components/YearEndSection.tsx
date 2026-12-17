'use client';

import React, { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { useDemo } from '../state/demoStore';

type ExampleStatus = 'complete' | 'break' | 'exam' | 'missed';

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function buildExampleYearSummary(): {
  months: { monthIdx: number; days: ExampleStatus[] }[];
  completedDays: number;
  breakDays: number;
  examDays: number;
  missedDays: number;
  longestStreak: number;
} {
  let completedDays = 0;
  let breakDays = 0;
  let examDays = 0;
  let missedDays = 0;
  let currentStreak = 0;
  let longestStreak = 0;

  const months = MONTH_LABELS.map((_, monthIdx) => {
    const dayCount = new Date(2027, monthIdx + 1, 0).getDate();
    const days: ExampleStatus[] = [];

    for (let day = 1; day <= dayCount; day++) {
      const seed = (monthIdx * 31 + day * 7) % 19;
      let status: ExampleStatus = 'complete';
      if (seed === 2) {
        status = 'break';
        breakDays += 1;
        currentStreak += 1;
      } else if (seed === 5 && (monthIdx === 4 || monthIdx === 10)) {
        status = 'exam';
        examDays += 1;
        currentStreak += 1;
      } else if (seed === 11 || seed === 17) {
        status = 'missed';
        missedDays += 1;
        currentStreak = 0;
      } else {
        completedDays += 1;
        currentStreak += 1;
      }

      if (currentStreak > longestStreak) {
        longestStreak = currentStreak;
      }
      days.push(status);
    }

    return { monthIdx, days };
  });

  return { months, completedDays, breakDays, examDays, missedDays, longestStreak };
}

export function YearEndSection() {
  const { selectedResolution } = useDemo();
  const [includeTitles, setIncludeTitles] = useState(true);
  const [archived, setArchived] = useState(false);

  const summary = useMemo(() => buildExampleYearSummary(), []);
  const totalDays =
    summary.completedDays + summary.breakDays + summary.examDays + summary.missedDays;

  const exportText = includeTitles
    ? `Dayfule · Example 2027 Year Rewind (${totalDays} days)\nCompleted: ${summary.completedDays} · Break Days: ${summary.breakDays} · Exam Days: ${summary.examDays} · Missed: ${summary.missedDays}\nExample goal: ${selectedResolution.title}\nLongest streak: ${summary.longestStreak} days`
    : `Dayfule · Example 2027 Year Rewind (${totalDays} days)\nCompleted: ${summary.completedDays} · Break Days: ${summary.breakDays} · Exam Days: ${summary.examDays} · Missed: ${summary.missedDays}\nTask titles hidden\nLongest streak: ${summary.longestStreak} days`;

  return (
    <section id="year-rewind" className="scroll-mt-24 border-b border-[var(--rule)] bg-[var(--surface)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-24 space-y-7 sm:space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6 border-b border-[var(--rule)] pb-5 sm:pb-6">
          <div>
            <div className="font-mono-date text-xs text-[var(--muted)]">
              Example year · December 31, 2027 ({totalDays} days)
            </div>
            <h2 className="font-display text-3xl sm:text-5xl lg:text-6xl uppercase mt-1.5 sm:mt-2 leading-[0.94]">
              One year on one sheet.
            </h2>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-2 sm:gap-5 font-mono-date text-xs">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 bg-[#10B981] inline-block" /> Completed ({summary.completedDays})
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 bg-[#FF8DA1] inline-block" /> Break ({summary.breakDays})
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 bg-[#FFD600] inline-block" /> Exam ({summary.examDays})
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 border border-[var(--rule)] bg-[var(--page-bg)] inline-block" /> Missed ({summary.missedDays})
            </span>
          </div>
        </div>

        {/* Exact 365-Day Calendar Grid */}
        <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5 sm:gap-3">
          {summary.months.map(({ monthIdx, days }) => (
            <div
              key={monthIdx}
              className="border border-[var(--rule)] bg-[var(--page-bg)] p-1.5 sm:p-2.5 space-y-1 sm:space-y-2"
            >
              <div className="flex items-center justify-between font-mono-date text-[9px] sm:text-[10px] font-bold text-[var(--muted)]">
                <span>{MONTH_LABELS[monthIdx]}</span>
                <span className="hidden sm:inline">{days.length}d</span>
              </div>
              <div className="grid grid-cols-5 gap-[2px] sm:gap-1">
                {days.map((status, idx) => {
                  let bg = 'bg-[var(--surface)] border border-[var(--rule)]';
                  if (status === 'complete') bg = 'bg-[#10B981]';
                  else if (status === 'break') bg = 'bg-[#FF8DA1]';
                  else if (status === 'exam') bg = 'bg-[#FFD600]';

                  return <span key={idx} className={`w-full aspect-square ${bg}`} />;
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Example Year Rewind & Archive Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 border border-[var(--rule)] bg-[var(--page-bg)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] pb-3">
              <span className="font-mono-date text-xs font-bold">
                Example Year Rewind export
              </span>
              <button
                type="button"
                onClick={() => setIncludeTitles((v) => !v)}
                aria-pressed={includeTitles}
                className="touch-target px-3 rounded-lg border border-[var(--rule)] text-xs font-mono-date font-semibold hover:border-[var(--text)] shadow-sm"
              >
                Task titles: {includeTitles ? 'Shown' : 'Hidden'}
              </button>
            </div>
            <pre className="font-mono-date text-xs leading-relaxed whitespace-pre-wrap text-[var(--text)]">
              {exportText}
            </pre>
          </div>

          <div className="lg:col-span-5 border border-[var(--rule)] bg-[var(--page-bg)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono-date text-xs font-bold">Archived history</span>
              <Lock size={14} className={archived ? 'text-[var(--accent)]' : 'text-[var(--muted)]'} />
            </div>
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              In the app, archiving a completed year locks its tasks as read-only so past progress
              stays intact.
            </p>
            <button
              id="year-archive"
              type="button"
              onClick={() => setArchived((v) => !v)}
              aria-pressed={archived}
              className={`touch-target w-full scroll-mt-24 px-4 rounded-lg border text-xs font-bold transition-colors shadow-sm ${
                archived
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'border-[var(--text)] hover:bg-[var(--text)] hover:text-[var(--page-bg)]'
              }`}
            >
              {archived ? '2027 example archived' : 'Preview archive state'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
