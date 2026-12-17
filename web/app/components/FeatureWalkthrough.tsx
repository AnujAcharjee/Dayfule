'use client';

import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CAMPAIGN } from '../campaign';
import { calcDayStats, useDemo } from '../state/demoStore';
import { DayfulePhoneApp, PhoneAppScreen } from './app-preview/DayfulePhoneApp';

interface ChapterDef {
  id: string;
  num: string;
  title: string;
  summary: string;
  screen: PhoneAppScreen;
}

const CHAPTERS: ChapterDef[] = [
  {
    id: 'chapter-calendar',
    num: '01 · Year view',
    title: '365 days. One view.',
    summary:
      'Every month sits on one scrollable calendar. Tap any date, toggle compact rings, or switch years including leap days.',
    screen: 'calendar',
  },
  {
    id: 'chapter-today',
    num: '02 · Daily weights',
    title: 'Start with today.',
    summary:
      'Give important tasks more weight in your daily progress. Low counts 0.5×, Mid counts 1×, High counts 1.5×, and 100% turns the ring rainbow.',
    screen: 'day',
  },
  {
    id: 'chapter-planner',
    num: '03 · Multi-day planner',
    title: 'Give your goal a place to go.',
    summary:
      'Schedule any habit across 7 days, weekdays (M–F), or 30 days, and track plan progress without typing it twice.',
    screen: 'planner',
  },
  {
    id: 'chapter-modes',
    num: '04 · Break & Exam',
    title: 'Some days, you need a day off.',
    summary:
      'Mark rest days as Break to protect your streak after confirming task cleanup, or turn on Exam Day to add a High-priority Exam task.',
    screen: 'day',
  },
  {
    id: 'chapter-alarm',
    num: '05 · Wake up alarm',
    title: 'Awake yet?',
    summary:
      'Set a morning alarm to add a Wake Up task for that day. You can set one alarm per day.',
    screen: 'alarm',
  },
  {
    id: 'chapter-widget',
    num: '06 · Home screen',
    title: 'Before you even open the app.',
    summary:
      'Keep today’s tasks on your Android home screen. Hide task titles when others can see your screen, with optional local 8 AM and 11 PM reminders.',
    screen: 'widget',
  },
  {
    id: 'chapter-calendar-import',
    num: '07 · Calendar import',
    title: 'Bring your calendar into Today.',
    summary:
      'Choose which calendars to import on Android. Dayfule adds today’s events already synced to your phone as tasks, using read-only access with no Google sign-in.',
    screen: 'calendar-import',
  },
];

export function FeatureWalkthrough() {
  const { state, dispatch, selectedResolution } = useDemo();
  const rootRef = useRef<HTMLElement>(null);
  const screenWrapRef = useRef<HTMLDivElement>(null);
  const [activeChapter, setActiveChapter] = useState(0);
  const [overrideScreen, setOverrideScreen] = useState<PhoneAppScreen | null>(null);
  const [chapter4Date, setChapter4Date] = useState<'2027-01-12' | '2027-01-15' | '2027-01-08'>('2027-01-12');
  const [confirmChapterBreak, setConfirmChapterBreak] = useState(false);

  const jan8Tasks = state.tasksByDate[CAMPAIGN.demoDate] ?? [];
  const jan8Mode = state.dayModes[CAMPAIGN.demoDate] ?? 'normal';
  const jan8Stats = calcDayStats(jan8Tasks, jan8Mode);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();
    mm.add('(min-width: 1024px) and (min-height: 620px)', () => {
      const ctx = gsap.context(() => {
        const chapterEls = gsap.utils.toArray<HTMLElement>('[data-walkthrough-chapter]');
        chapterEls.forEach((chapterEl, idx) => {
          const card = chapterEl.querySelector<HTMLElement>('[data-chapter-card]');

          ScrollTrigger.create({
            trigger: chapterEl,
            start: 'top center',
            end: 'bottom center',
            onEnter: () => {
              setActiveChapter(idx);
              setOverrideScreen(null);
            },
            onEnterBack: () => {
              setActiveChapter(idx);
              setOverrideScreen(null);
            },
          });

          if (card && !reduced) {
            gsap.fromTo(
              card,
              { y: 20, opacity: 0.72 },
              {
                y: 0,
                opacity: 1,
                duration: 0.45,
                ease: 'power2.out',
                scrollTrigger: {
                  trigger: chapterEl,
                  start: 'top 72%',
                  end: 'top 35%',
                  scrub: 0.4,
                },
              }
            );
          }
        });

        if (document.fonts?.ready) {
          void document.fonts.ready.then(() => ScrollTrigger.refresh());
        }
      }, rootRef);

      return () => ctx.revert();
    });

    mm.add('(max-width: 1023px), (max-height: 619px)', () => {
      const ctx = gsap.context(() => {
        const mobileEls = gsap.utils.toArray<HTMLElement>('[data-mobile-chapter]');
        mobileEls.forEach((chapterEl, idx) => {
          ScrollTrigger.create({
            trigger: chapterEl,
            start: 'top 68%',
            end: 'bottom 58%',
            onEnter: () => {
              setActiveChapter(idx);
              setOverrideScreen(null);
            },
            onEnterBack: () => {
              setActiveChapter(idx);
              setOverrideScreen(null);
            },
          });
        });
      }, rootRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  useEffect(() => {
    const wrap = screenWrapRef.current;
    if (!wrap) return;
    if (window.innerWidth < 1024 || window.innerHeight < 620) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      wrap,
      { opacity: 0.55, y: 8 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' }
    );
  }, [activeChapter]);

  const effectiveScreen = overrideScreen ?? CHAPTERS[activeChapter].screen;
  const effectiveDate =
    activeChapter === 3 && !overrideScreen
      ? chapter4Date
      : activeChapter === 1 && !overrideScreen
        ? CAMPAIGN.demoDate
        : state.selectedDate;

  const renderChapterControls = (idx: number) => {
    if (idx === 0) {
      return (
        <div className="pt-3 flex flex-wrap gap-2">
          {[2026, 2027, 2028].map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => dispatch({ type: 'SET_YEAR', year: yr })}
              aria-pressed={state.calendarYear === yr}
              className={`touch-target px-3 rounded-lg text-xs font-mono-date border transition-colors shadow-sm ${
                state.calendarYear === yr
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] font-bold'
                  : 'border-[var(--rule)] text-[var(--text)] hover:border-[var(--text)]'
              }`}
            >
              {yr}
              {yr === 2028 ? ' (Leap)' : ''}
            </button>
          ))}
          <button
            type="button"
            onClick={() => dispatch({ type: 'TOGGLE_COMPACT' })}
            aria-pressed={state.compactView}
            className={`touch-target px-3 rounded-lg text-xs font-mono-date border transition-colors shadow-sm ${
              state.compactView
                ? 'border-[var(--text)] bg-[var(--surface)] font-bold'
                : 'border-[var(--rule)] hover:border-[var(--text)]'
            }`}
          >
            {state.compactView ? 'Compact: On' : 'Compact: Off'}
          </button>
        </div>
      );
    }

    if (idx === 1) {
      const resTask = jan8Tasks.find((t) => t.isResolution);
      return (
        <div className="pt-3 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {resTask && (
              <button
                type="button"
                onClick={() =>
                  dispatch({
                    type: 'TOGGLE_TASK',
                    dateStr: CAMPAIGN.demoDate,
                    taskId: resTask.id,
                  })
                }
                className="touch-target px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold shadow-sm"
              >
                {resTask.completed
                  ? `Uncheck "${selectedResolution.title}"`
                  : `Complete "${selectedResolution.title}"`}
              </button>
            )}
            <span className="text-sm text-[var(--muted)]">
              Weighted progress: <strong className="text-[var(--text)]">{jan8Stats.pct}%</strong>
            </span>
          </div>
          {jan8Stats.totalCount > 0 && jan8Stats.progress >= 0.999 && (
            <p className="text-xs text-emerald-400 font-bold">
              100% reached. Rainbow completion ring unlocked.
            </p>
          )}
        </div>
      );
    }

    if (idx === 2) {
      return (
        <div className="pt-3 flex flex-wrap gap-2">
          {(
            [
              ['7d', '7 Days'],
              ['weekdays', 'Weekdays'],
              ['30d', '30 Days'],
            ] as const
          ).map(([preset, label]) => (
            <button
              key={preset}
              type="button"
              onClick={() => dispatch({ type: 'SET_PLANNER_PRESET', preset })}
              aria-pressed={state.plannerPreset === preset}
              className={`touch-target px-3.5 rounded-lg text-xs font-bold border transition-colors shadow-sm ${
                state.plannerPreset === preset
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'border-[var(--rule)] hover:border-[var(--text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      );
    }

    if (idx === 3) {
      const currentTasks = state.tasksByDate[chapter4Date] ?? [];
      const currentMode = state.dayModes[chapter4Date] ?? 'normal';
      return (
        <div className="pt-3 space-y-2.5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['2027-01-08', 'Jan 8'],
                ['2027-01-12', 'Jan 12 (Exam)'],
                ['2027-01-15', 'Jan 15 (Break)'],
              ] as const
            ).map(([dateKey, label]) => (
              <button
                key={dateKey}
                type="button"
                onClick={() => {
                  setChapter4Date(dateKey);
                  setConfirmChapterBreak(false);
                }}
                aria-pressed={chapter4Date === dateKey}
                className={`touch-target px-3 rounded-lg text-xs font-mono-date border shadow-sm ${
                  chapter4Date === dateKey
                    ? 'border-[var(--text)] bg-[var(--surface)] font-bold'
                    : 'border-[var(--rule)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {(['normal', 'break', 'exam'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  if (mode === 'break' && currentMode !== 'break' && currentTasks.length > 0) {
                    setConfirmChapterBreak(true);
                    return;
                  }
                  setConfirmChapterBreak(false);
                  dispatch({ type: 'SET_DAY_MODE', dateStr: chapter4Date, mode });
                }}
                aria-pressed={currentMode === mode}
                className={`touch-target px-3 rounded-lg text-xs font-bold border capitalize shadow-sm ${
                  currentMode === mode
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'border-[var(--rule)]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {confirmChapterBreak && (
            <div className="rounded-lg border border-[var(--accent)] bg-[var(--surface)] p-3 text-xs space-y-2">
              <p className="font-semibold">
                Break Day removes {currentTasks.length} scheduled item(s) on {chapter4Date}. Continue?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmChapterBreak(false);
                    dispatch({ type: 'SET_DAY_MODE', dateStr: chapter4Date, mode: 'break' });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-sm"
                >
                  Confirm Break
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmChapterBreak(false)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--rule)] font-semibold"
                >
                  Keep tasks
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }

    if (idx === 4) {
      return (
        <div className="space-y-1.5 pt-2">
          <p className="text-sm text-[var(--text)]">
            Pick a date and time in the phone preview.
          </p>
        </div>
      );
    }

    if (CHAPTERS[idx].screen === 'calendar-import') {
      return <p className="text-xs text-[var(--muted)]">On Android, open Menu → Calendar Import.</p>;
    }

    return (
      <div className="pt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_WIDGET_PRIVACY' })}
          aria-pressed={state.widgetPrivate}
          className={`touch-target px-4 rounded-lg text-xs font-bold border transition-colors shadow-sm ${
            state.widgetPrivate
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
              : 'border-[var(--rule)] hover:border-[var(--text)]'
          }`}
        >
          Private Widget: {state.widgetPrivate ? 'On' : 'Off'}
        </button>
        <span className="text-xs text-[var(--muted)]">
          Optional local 8:00 AM &amp; 11:00 PM reminders
        </span>
      </div>
    );
  };

  return (
    <section id="features" ref={rootRef} className="border-b border-[var(--rule)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Sticky Fixed Reusable DayfulePhoneApp */}
          <div className="walkthrough-desktop-stage lg:col-span-5 lg:sticky lg:top-20 lg:h-[calc(100vh-5rem)] items-center justify-center py-6">
            <div ref={screenWrapRef}>
              <DayfulePhoneApp
                screen={effectiveScreen}
                dateOverride={effectiveDate}
                onScreenChange={(next) => setOverrideScreen(next)}
                scrollable={true}
                className="shadow-[0_28px_64px_-18px_rgba(0,0,0,0.58)]"
              />
            </div>
          </div>

          {/* Mobile / Compact-Height Scroll-Driven Sticky Phone Walkthrough (straight to point, zero extra card noise) */}
          <div className="walkthrough-stacked-phone pb-10">
            <div className="sticky top-14 sm:top-16 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 pt-2.5 pb-2 bg-[var(--page-bg)]/95 backdrop-blur-sm border-b border-[var(--rule)]">
              <div className="flex items-center justify-between font-mono-date text-[11px] text-[var(--muted)] mb-1.5">
                <span className="font-bold text-[var(--accent)]">
                  {CHAPTERS[activeChapter].num}
                </span>
                <span>{String(activeChapter + 1).padStart(2, '0')} / {String(CHAPTERS.length).padStart(2, '0')}</span>
              </div>

              {/* Single scaled DayfulePhoneApp fixed at top half while chapters scroll below */}
              <div className="h-[296px] sm:h-[368px] flex items-start justify-center overflow-hidden">
                <div className="origin-top scale-[0.495] sm:scale-[0.56]">
                  <DayfulePhoneApp
                    screen={effectiveScreen}
                    dateOverride={effectiveDate}
                    onScreenChange={(next) => setOverrideScreen(next)}
                    scrollable={true}
                    className="shadow-[0_20px_44px_-16px_rgba(0,0,0,0.55)]"
                  />
                </div>
              </div>
            </div>

            <div className="divide-y divide-[var(--rule)] pt-2">
              {CHAPTERS.map((chapter, idx) => {
                const isActive = activeChapter === idx;
                return (
                  <article
                    key={`mobile-${chapter.id}`}
                    data-mobile-chapter={chapter.id}
                    className="py-12 min-h-[270px] last:min-h-[340px] flex flex-col justify-center gap-3"
                  >
                    <div
                      className={`font-mono-date text-xs font-bold transition-colors ${
                        isActive ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                      }`}
                    >
                      {chapter.num}
                    </div>
                    <h3 className="font-display text-3xl uppercase leading-[0.96]">
                      {chapter.title}
                    </h3>
                    <p className="text-sm text-[var(--muted)] leading-relaxed">
                      {chapter.summary}
                    </p>
                    {renderChapterControls(idx)}
                  </article>
                );
              })}
            </div>
          </div>

          {/* Right Column: Desktop Feature Chapters */}
          <div className="walkthrough-desktop-stage flex-col lg:col-span-7 divide-y divide-[var(--rule)] lg:divide-y-0">
            {CHAPTERS.map((chapter, idx) => (
              <article
                key={chapter.id}
                data-walkthrough-chapter={chapter.id}
                className="walkthrough-chapter flex flex-col justify-center gap-8"
              >
                <div
                  data-chapter-card
                  className="space-y-4 max-w-xl rounded-2xl border border-[var(--rule)] bg-[var(--surface)]/65 p-6 sm:p-8 shadow-[0_14px_34px_-18px_rgba(0,0,0,0.38)]"
                >
                  <div className="font-mono-date text-xs text-[var(--accent)] font-bold">
                    {chapter.num}
                  </div>
                  <h3 className="font-display text-4xl sm:text-5xl lg:text-6xl uppercase leading-[0.95]">
                    {chapter.title}
                  </h3>
                  <p className="text-base sm:text-lg text-[var(--muted)] leading-relaxed">
                    {chapter.summary}
                  </p>
                  {renderChapterControls(idx)}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
