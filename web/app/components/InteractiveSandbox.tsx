'use client';

import React, { useMemo, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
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
  const [phoneScreen, setPhoneScreen] = useState<PhoneAppScreen>('calendar');

  const jan8Tasks = useMemo(
    () => state.tasksByDate[CAMPAIGN.demoDate] ?? [],
    [state.tasksByDate]
  );
  const resDoneOnJan8 = jan8Tasks.some((t) => t.isResolution && t.completed);

  const missions: MissionItem[] = [
    {
      id: 'complete-goal',
      label: `Complete "${selectedResolution.title}" on Jan 8`,
      hint: 'Tap 8 or Today',
      autoCompleted: resDoneOnJan8,
      targetScreen: 'day',
    },
    {
      id: 'add-task',
      label: 'Add a task with Low, Mid, or High priority',
      hint: 'Tap + Add Task',
      autoCompleted: state.interactions.addedTask,
      targetScreen: 'day',
    },
    {
      id: 'save-plan',
      label: 'Save a multi-day schedule in Task Planner',
      hint: 'Tap green Plan',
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
      id: 'solve-alarm',
      label: 'Open the alarm clock and solve the sum shown on the phone',
      hint: 'Tap the alarm icon',
      autoCompleted: state.alarmSolved,
      targetScreen: 'alarm',
    },
    {
      id: 'theme-or-dock',
      label: 'Switch Light/Dark theme or shrink the side-pull bar',
      hint: 'Tap sun/moon or blue tab',
      autoCompleted: state.interactions.toggledThemeOrDock,
      targetScreen: 'calendar',
    },
  ];

  const completedTotal = missions.filter((m) => m.autoCompleted).length;

  const handleReset = () => {
    setPhoneScreen('calendar');
    dispatch({ type: 'RESET_DEMO' });
  };

  return (
    <section id="interactive-demo" className="scroll-mt-24 border-b border-[var(--rule)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20">
        {/* Section Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--rule)] pb-4 sm:pb-5 mb-6 sm:mb-8">
          <div>
            <h2 className="font-display text-3xl sm:text-5xl uppercase leading-[0.95]">
              Try it for yourself.
            </h2>
            <p className="text-sm sm:text-base text-[var(--muted)] mt-1.5 sm:mt-2">
              Try these actions directly inside the phone. Completed steps check off automatically.
            </p>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="touch-target px-4 rounded-lg border border-[var(--rule)] bg-[var(--surface)] text-xs font-mono-date font-bold inline-flex items-center gap-2 hover:border-[var(--text)] transition-colors self-start sm:self-auto shadow-sm"
          >
            <RotateCcw size={13} />
            <span>Reset example</span>
          </button>
        </div>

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
            <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2 lg:pb-3">
              <h3 className="font-display text-xl lg:text-3xl uppercase">
                Things to try in the phone
              </h3>
              <span className="font-mono-date text-xs lg:text-sm font-bold text-[var(--accent)] shrink-0">
                {completedTotal} / {missions.length} done
              </span>
            </div>

            <div className="space-y-1.5 lg:space-y-2.5">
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
                    className={`w-full py-1 lg:min-h-[52px] lg:rounded-xl lg:border lg:border-[var(--rule)] lg:bg-[var(--surface)]/75 lg:hover:border-[var(--text)] lg:px-4 lg:py-3 flex items-center gap-2 lg:gap-3.5 text-left transition-colors lg:shadow-sm ${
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
                      <div className="hidden lg:block text-xs text-[var(--muted)] mt-0.5">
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
