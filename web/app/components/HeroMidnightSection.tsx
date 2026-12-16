'use client';

import React from 'react';

type TrackerDayStatus = 'done' | 'partial' | 'missed' | 'break';

interface TrackerDay {
  day: number;
  pct: number | null; // null on Break days
  status: TrackerDayStatus;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Real January 2026 calendar (Jan 1, 2026 = Thursday, 31 days)
// Week 1 starts at 100%, then Jan 8 begins the realistic mid-month fade.
const JANUARY_2026_DATA: TrackerDay[] = [
  // Week 1: Strong resolution start (Jan 1 - Jan 7)
  { day: 1, pct: 100, status: 'done' },
  { day: 2, pct: 100, status: 'done' },
  { day: 3, pct: 100, status: 'done' },
  { day: 4, pct: 100, status: 'done' },
  { day: 5, pct: 100, status: 'done' },
  { day: 6, pct: 100, status: 'done' },
  { day: 7, pct: 100, status: 'done' },
  // Week 2 onwards: incomplete tasks, missed days, and unplanned breaks
  { day: 8, pct: 50, status: 'partial' },
  { day: 9, pct: 40, status: 'partial' },
  { day: 10, pct: 0, status: 'missed' },
  { day: 11, pct: null, status: 'break' },
  { day: 12, pct: 60, status: 'partial' },
  { day: 13, pct: 0, status: 'missed' },
  { day: 14, pct: 0, status: 'missed' },
  { day: 15, pct: 35, status: 'partial' },
  { day: 16, pct: 0, status: 'missed' },
  { day: 17, pct: null, status: 'break' },
  { day: 18, pct: null, status: 'break' },
  { day: 19, pct: 50, status: 'partial' },
  { day: 20, pct: 25, status: 'partial' },
  { day: 21, pct: 0, status: 'missed' },
  { day: 22, pct: 0, status: 'missed' },
  { day: 23, pct: 40, status: 'partial' },
  { day: 24, pct: 0, status: 'missed' },
  { day: 25, pct: null, status: 'break' },
  { day: 26, pct: 20, status: 'partial' },
  { day: 27, pct: 0, status: 'missed' },
  { day: 28, pct: 0, status: 'missed' },
  { day: 29, pct: 30, status: 'partial' },
  { day: 30, pct: 0, status: 'missed' },
  { day: 31, pct: 0, status: 'missed' },
];

const LEADING_BLANKS = new Date(2026, 0, 1).getDay();

const HERO_SUMMARY = (() => {
  const active = JANUARY_2026_DATA.filter((d) => d.pct !== null);
  const week1 = JANUARY_2026_DATA.slice(0, 7);
  const rest = JANUARY_2026_DATA.slice(7).filter((d) => d.pct !== null);

  const monthAvg = Math.round(
    active.reduce((sum, d) => sum + (d.pct ?? 0), 0) / active.length
  );
  const week1Avg = Math.round(
    week1.reduce((sum, d) => sum + (d.pct ?? 0), 0) / week1.length
  );
  const restAvg = Math.round(
    rest.reduce((sum, d) => sum + (d.pct ?? 0), 0) / rest.length
  );

  return { monthAvg, week1Avg, restAvg };
})();

export function HeroMidnightSection() {
  const leadingBlanks = LEADING_BLANKS;
  const summary = HERO_SUMMARY;

  return (
    <section id="top" className="border-b border-[var(--rule)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center">
          {/* Left: Clear Product Opening */}
          <div className="lg:col-span-6 space-y-4 sm:space-y-5">
            <div className="text-xs sm:text-sm font-medium text-[var(--muted)]">
              New year, new resolutions.
            </div>

            <h1 className="font-display text-[clamp(2.45rem,11vw,5.75rem)] leading-[0.92] uppercase tracking-tight">
              What happens on January 8th?
            </h1>

            <p className="text-lg sm:text-2xl leading-snug max-w-2xl">
              <span className="font-serif-italic text-xl sm:text-3xl text-[var(--accent)]">
                The New Year excitement fades. Your goals are still there.
              </span>{' '}
              Dayfule helps you plan each day and see your progress across the year.
            </p>
          </div>

          {/* Right: Physical Wire-Bound Calendar Line-Art (Light/Dark ink lines, green/yellow borders only, no color fill) */}
          <div className="lg:col-span-6 pt-3 sm:pt-4 pr-1.5 pb-1.5">
            <div className="relative">
              {/* Second stacked calendar sheet behind */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 translate-x-1.5 translate-y-1.5 border border-[var(--cal-grid)] bg-[var(--cal-stack-bg)]"
              />

              {/* Physical Wire-Bound Calendar Sheet */}
              <div className="relative border border-[var(--cal-border-strong)] bg-[var(--cal-bg)] text-[var(--cal-ink)] px-2.5 sm:px-5 pt-6 sm:pt-7 pb-3 sm:pb-4 flex flex-col gap-3 sm:gap-3.5">
                {/* Line-Art Spiral Binding Rings & Punched Holes */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-3 sm:-top-3.5 left-3 right-3 sm:left-5 sm:right-5 flex items-start justify-between"
                >
                  {Array.from({ length: 11 }, (_, idx) => (
                    <svg
                      key={idx}
                      viewBox="0 0 24 28"
                      className="w-4 h-5 sm:w-5 sm:h-6 overflow-visible"
                      fill="none"
                    >
                      <circle
                        cx="12"
                        cy="22"
                        r="3"
                        fill="var(--cal-bg)"
                        stroke="var(--cal-hole-stroke)"
                        strokeWidth="1.4"
                      />
                      <path
                        d="M9.5 22 C8.5 8, 10 2, 12 2 C14 2, 15.5 8, 14.5 22"
                        stroke="var(--cal-wire)"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  ))}
                </div>

                {/* Top Month Header */}
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[var(--cal-border-sub)] pb-2.5 sm:pb-3">
                  <div>
                    <div className="font-serif text-xl sm:text-[28px] leading-none tracking-tight text-[var(--cal-ink)]">
                      January 2026
                    </div>
                    <div className="text-[10.5px] sm:text-xs text-[var(--cal-muted)] mt-1 sm:mt-1.5">
                      Strong Week 1, then consistency fades after Jan 8.
                    </div>
                  </div>

                  <div className="text-right font-mono-date">
                    <div className="text-base sm:text-lg font-bold text-[var(--cal-ink)] leading-none">
                      {summary.monthAvg}%
                    </div>
                    <div className="text-[9.5px] sm:text-[10px] text-[var(--cal-muted)] mt-0.5 sm:mt-1">
                      Month avg
                    </div>
                  </div>
                </div>

                {/* Physical Wall Calendar Grid: 7 columns x 5 rows */}
                <div className="border-t border-l border-[var(--cal-grid)] font-mono-date">
                  {/* Weekday Strip */}
                  <div className="grid grid-cols-7 border-b border-[var(--cal-border-sub)]">
                    {WEEKDAYS.map((dayName) => (
                      <div
                        key={dayName}
                        className="border-r border-[var(--cal-grid)] py-1 sm:py-1.5 text-center text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[var(--cal-muted)]"
                      >
                        <span className="sm:hidden">{dayName.slice(0, 1)}</span>
                        <span className="hidden sm:inline">{dayName}</span>
                      </div>
                    ))}
                  </div>

                  {/* Day Boxes (35 cells: 4 leading blanks + 31 days) */}
                  <div className="grid grid-cols-7">
                    {Array.from({ length: leadingBlanks }, (_, idx) => (
                      <div
                        key={`blank-${idx}`}
                        aria-hidden="true"
                        className="h-10 sm:h-[54px] border-r border-b border-[var(--cal-grid)] p-0.5 sm:p-1 flex items-center justify-center"
                      >
                        <span className="block w-2.5 sm:w-3 h-px bg-[var(--cal-dim)] opacity-45" />
                      </div>
                    ))}

                    {JANUARY_2026_DATA.map((item) => {
                      let innerStyle: React.CSSProperties = { border: '1px solid transparent' };
                      let statusText = '0%';
                      let statusStyle: React.CSSProperties = { color: 'var(--cal-dim)' };
                      let dayStyle: React.CSSProperties = { color: 'var(--cal-muted)' };

                      if (item.status === 'done') {
                        innerStyle = { border: '1.5px solid var(--cal-green)' };
                        statusText = '100%';
                        statusStyle = { color: 'var(--cal-green)' };
                        dayStyle = { color: 'var(--cal-ink)' };
                      } else if (item.status === 'partial') {
                        innerStyle = {
                          border:
                            item.day === 8
                              ? '1.5px solid var(--cal-yellow-hi)'
                              : '1.5px solid var(--cal-yellow)',
                        };
                        statusText = `${item.pct}%`;
                        statusStyle = { color: 'var(--cal-yellow)' };
                        dayStyle = { color: 'var(--cal-ink)' };
                      } else if (item.status === 'break') {
                        innerStyle = { border: '1px dashed var(--cal-border-sub)' };
                        statusText = 'Break';
                        statusStyle = { color: 'var(--cal-muted)' };
                        dayStyle = { color: 'var(--cal-muted)' };
                      }

                      return (
                        <div
                          key={item.day}
                          className="h-10 sm:h-[54px] border-r border-b border-[var(--cal-grid)] p-[2px] sm:p-[3px] bg-transparent"
                        >
                          <div
                            style={innerStyle}
                            className="h-full w-full px-1 sm:px-1.5 py-0.5 sm:py-1 flex flex-col justify-between bg-transparent"
                          >
                            <span
                              style={dayStyle}
                              className="text-[9px] sm:text-[10px] font-semibold leading-none"
                            >
                              {item.day}
                            </span>
                            <span
                              style={statusStyle}
                              className="text-[8px] sm:text-[10px] font-bold leading-none text-right tracking-tight"
                            >
                              {statusText}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Line-Art Consistency Drop Visual + Week Summary */}
                <div className="pt-0.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-[11px] sm:text-xs font-mono-date">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[var(--cal-muted)]">
                    <svg
                      viewBox="0 0 88 20"
                      className="w-16 sm:w-20 h-4 sm:h-5 shrink-0"
                      fill="none"
                      aria-hidden="true"
                    >
                      <line
                        x1="0"
                        y1="18"
                        x2="88"
                        y2="18"
                        stroke="var(--cal-grid)"
                        strokeWidth="1"
                      />
                      <polyline
                        points="2,3 6,3 10,3 14,3 18,3 22,3 25,3 29,10 33,12 37,17 44,9 48,17 52,17 55,13 59,17 65,10 69,14 73,17 77,17 80,12 84,17 87,17"
                        stroke="var(--cal-wire)"
                        strokeWidth="1.25"
                        strokeLinejoin="round"
                      />
                      <circle cx="29" cy="10" r="2" fill="var(--cal-yellow)" />
                    </svg>

                    <span>
                      Week 1:{' '}
                      <strong style={{ color: 'var(--cal-green)' }}>{summary.week1Avg}%</strong>
                    </span>
                    <span className="opacity-45">·</span>
                    <span>
                      Jan 8–31:{' '}
                      <strong style={{ color: 'var(--cal-yellow)' }}>{summary.restAvg}%</strong>
                    </span>
                  </div>

                  <a
                    href="#first-week"
                    className="font-sans font-bold text-[var(--cal-ink)] border-b border-[var(--cal-ink)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors"
                  >
                    See the first week ↓
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
