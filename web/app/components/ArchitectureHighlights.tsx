'use client';

import React from 'react';

const PRINCIPLES = [
  {
    label: 'Local storage',
    statement: 'Your tasks and history are stored on your device.',
    detail: 'All days, plans, alarms, and archives stay inside Dayfule on your phone.',
  },
  {
    label: 'Offline operation',
    statement: 'Dayfule makes no network requests and loads no trackers.',
    detail: 'Even the Wake Up Alarm uses your device’s built-in alarm sound with zero internet access.',
  },
  {
    label: 'No account',
    statement: 'Open the app and start planning, with no sign-in or subscription.',
    detail: 'Export plain-text Year Rewind reports locally whenever you choose.',
  },
];

export function ArchitectureHighlights() {
  return (
    <section id="architecture" className="border-b border-[var(--rule)]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 lg:py-32 space-y-8 sm:space-y-12">
        <div className="space-y-2.5 sm:space-y-3 border-b border-[var(--rule)] pb-5 sm:pb-6">
          <div className="font-mono-date text-xs text-[var(--muted)]">Offline &amp; privacy</div>
          <h2 className="font-display text-3xl sm:text-5xl lg:text-6xl uppercase leading-[0.94]">
            Your plans stay on your phone.
          </h2>
        </div>

        <div className="divide-y divide-[var(--rule)]">
          {PRINCIPLES.map((item) => (
            <div
              key={item.label}
              className="py-5 sm:py-8 grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-4 md:gap-8 items-baseline"
            >
              <div className="md:col-span-4 font-mono-date text-xs text-[var(--muted)]">
                {item.label}
              </div>
              <div className="md:col-span-8 space-y-1.5 sm:space-y-2">
                <p className="text-lg sm:text-2xl font-bold leading-snug">{item.statement}</p>
                <p className="text-sm sm:text-base text-[var(--muted)]">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
