'use client';

import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, Info } from 'lucide-react';
import { CAMPAIGN } from '../campaign';
import { DemoProvider, useDemo } from '../state/demoStore';
import { DayfulePhoneApp, PhoneAppScreen } from './app-preview/DayfulePhoneApp';

interface MissionItem {
  id: string;
  label: string;
  hint: string;
  autoCompleted: boolean;
  targetScreen: PhoneAppScreen;
}

function InteractiveSandboxContent() {
  const { state, dispatch, selectedResolution } = useDemo();
  const [phoneScreen, setPhoneScreen] = useState<PhoneAppScreen>('today');
  const [missionsOpen, setMissionsOpen] = useState(false);

  const jan8Tasks = useMemo(
    () => state.tasksByDate[CAMPAIGN.demoDate] ?? [],
    [state.tasksByDate]
  );
  const resDoneOnJan8 = jan8Tasks.some((t) => t.isResolution && t.completed);

  const missions: MissionItem[] = [
    {
      id: 'complete-goal',
      label: `Complete "${selectedResolution.title}" on Jan 8`,
      hint: 'Tap the check circle beside a task on Today',
      autoCompleted: resDoneOnJan8,
      targetScreen: 'today',
    },
    {
      id: 'add-task',
      label: 'Add a task with Low, Medium, or High priority',
      hint: 'Tap Add task',
      autoCompleted: state.interactions.addedTask,
      targetScreen: 'today',
    },
    {
      id: 'pin-focus',
      label: 'Pick one task to focus on',
      hint: 'Tap the three dots on an unfinished task → Pin as focus',
      autoCompleted: state.interactions.pinnedTask,
      targetScreen: 'today',
    },
    {
      id: 'move-task',
      label: 'Move an unfinished task to tomorrow',
      hint: 'Tap the three dots on a regular task → Move to tomorrow',
      autoCompleted: state.interactions.movedTask,
      targetScreen: 'today',
    },
    {
      id: 'save-plan',
      label: 'Save a multi-day schedule in Task Planner',
      hint: 'Tap Plan',
      autoCompleted: state.interactions.savedPlan,
      targetScreen: 'planner',
    },
    {
      id: 'special-day',
      label: 'Try Break Day or Exam Day on a date',
      hint: 'Tap Break or Exams',
      autoCompleted: state.interactions.toggledMode,
      targetScreen: 'day',
    },
    {
      id: 'schedule-alarm',
      label: 'Schedule a wake-up alarm',
      hint: 'Tap Alarm',
      autoCompleted: Object.values(state.wakeAlarms).some(alarm => alarm.taskId !== 'jan8-wake'),
      targetScreen: 'alarm',
    },
    {
      id: 'import-event',
      label: 'Bring a sample calendar event into Today',
      hint: 'Choose a sample calendar → Save & import today',
      autoCompleted: state.interactions.importedEvent,
      targetScreen: 'calendar-import',
    },
    {
      id: 'widget-privacy',
      label: 'Hide task titles on the home-screen widget',
      hint: 'Turn on Private Widget in the preview',
      autoCompleted: state.interactions.hidWidgetTitles,
      targetScreen: 'widget',
    },
    {
      id: 'theme',
      label: 'Switch between light and dark mode',
      hint: 'Open Settings and tap Dark mode',
      autoCompleted: state.interactions.toggledTheme,
      targetScreen: 'calendar',
    },
  ];

  const completedTotal = missions.filter((m) => m.autoCompleted).length;

  return (
    <section id="interactive-demo" aria-labelledby="interactive-demo-title" className="scroll-mt-24 border-b border-[var(--rule)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20">
        <h2 id="interactive-demo-title" className="sr-only">Try Dayfule</h2>
        <details className="relative z-40 mb-2 ml-auto w-fit">
          <summary aria-label="About this demo" className="grid size-11 cursor-pointer list-none place-items-center text-[var(--muted)] [&::-webkit-details-marker]:hidden">
            <Info size={17} aria-hidden="true" />
          </summary>
          <p className="absolute right-0 top-full w-[min(18rem,calc(100vw-2rem))] rounded-lg border border-[var(--rule)] bg-[var(--surface)] p-3 text-xs leading-relaxed text-[var(--text)] shadow-lg sm:text-sm">
            <i>This interactive demo lets you try Dayfule’s mobile features right in your browser.</i>
          </p>
        </details>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-12 items-center">
          {/* Left: Prominent Interactive Phone */}
          <div id="sandbox-phone" className="lg:col-span-6 flex justify-center">
            <DayfulePhoneApp
              screen={phoneScreen}
              onScreenChange={setPhoneScreen}
              scrollable={true}
              className="shadow-[0_28px_64px_-18px_rgba(0,0,0,0.65)]"
            />
          </div>

          {/* Right: Real-Action Checklist (compact xs text + tick on mobile, cards on desktop) */}
          <div className="lg:col-span-6 space-y-2 lg:space-y-4">
            <button
              type="button"
              aria-expanded={missionsOpen}
              aria-controls="sandbox-missions"
              onClick={() => setMissionsOpen((open) => !open)}
              className="touch-target flex w-full items-center gap-3 text-left lg:hidden"
            >
              <span className="flex-1 text-lg font-bold leading-tight">Things to try</span>
              <span className="shrink-0 font-mono-date text-xs font-bold text-[var(--accent)]">
                {completedTotal}/{missions.length} done
              </span>
              <ChevronDown size={16} aria-hidden="true" className={missionsOpen ? 'rotate-180' : undefined} />
            </button>

            <div className="hidden items-center justify-between gap-4 border-b border-[var(--rule)] pb-3 lg:flex">
              <h3 className="text-lg font-bold">
                App features to try
              </h3>
              <span className="font-mono-date text-xs lg:text-sm font-bold text-[var(--accent)] shrink-0">
                {completedTotal} / {missions.length} done
              </span>
            </div>

            <div id="sandbox-missions" className={`${missionsOpen ? 'block' : 'hidden'} demo-checklist-scroll max-h-[344px] space-y-1.5 overflow-y-auto overscroll-contain pr-2 lg:block lg:max-h-[420px] lg:space-y-2.5`}>
              {missions.map((mission) => {
                const done = mission.autoCompleted;
                return (
                  <button
                    key={mission.id}
                    type="button"
                    onClick={() => {
                      if (mission.targetScreen === 'day') {
                        dispatch({ type: 'SELECT_DATE', dateStr: CAMPAIGN.demoDate });
                      }
                      setPhoneScreen(mission.targetScreen);
                      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                        document
                          .getElementById('sandbox-phone')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                    }}
                    aria-label={`${done ? 'Completed' : 'Not tried yet'}: ${mission.label}. Tap to open screen in phone.`}
                    className={`w-full h-16 py-1 lg:h-[76px] lg:rounded-xl lg:border lg:border-[var(--rule)] lg:bg-[var(--surface)]/75 lg:hover:border-[var(--text)] lg:px-4 lg:py-3 flex items-center gap-2 lg:gap-3.5 text-left transition-colors lg:shadow-sm ${
                      done ? 'opacity-75' : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-4 h-4 lg:w-6 lg:h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        done
                          ? 'bg-[#2ECC71] border-[#2ECC71] text-white'
                          : 'border-[var(--muted)]'
                      }`}
                    >
                      {done && <Check size={10} className="lg:w-3.5 lg:h-3.5" strokeWidth={3} />}
                    </span>

                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-xs lg:text-base font-medium lg:font-semibold leading-snug ${
                          done ? 'line-through text-[var(--muted)]' : 'text-[var(--text)]'
                        }`}
                      >
                        {mission.label}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--muted)] lg:text-xs">
                        {mission.hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function InteractiveSandbox() {
  const { state } = useDemo();
  return (
    <DemoProvider initialResolutionId={state.resolutionId}>
      <InteractiveSandboxContent />
    </DemoProvider>
  );
}
