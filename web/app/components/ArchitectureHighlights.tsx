'use client';

import React from 'react';
import { Database, ShieldCheck, UserX, WifiOff } from 'lucide-react';

const PRINCIPLES = [
  {
    icon: Database,
    label: 'On-device storage',
    statement: 'Saved only on your phone, never uploaded.',
    detail:
      'All tasks, plans, alarms, and archives live in a local SQLite database on your device, with Android cloud backup disabled.',
  },
  {
    icon: WifiOff,
    label: 'Zero internet access',
    statement: 'Works 100% offline with no trackers or ads.',
    detail:
      'Dayfule has no server backend and sends zero network requests. Even the Wake Up Alarm uses your phone’s built-in alarm locally.',
  },
  {
    icon: UserX,
    label: 'No account needed',
    statement: 'No sign-in, no email, no phone number.',
    detail:
      'Open the app and start planning immediately without sharing personal details. Export plain-text Year Rewind reports locally anytime.',
  },
  {
    icon: ShieldCheck,
    label: 'Safe APK install',
    statement: 'Direct download is safe, even outside Google Play.',
    detail:
      'Android shows a standard browser-install prompt only because Dayfule isn’t on the Play Store yet. Plus, Private Widget mode hides task names on your home screen.',
  },
];

export function ArchitectureHighlights() {
  return (
    <section id="architecture" className="border-b border-[var(--rule)]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 lg:py-32 space-y-8 sm:space-y-12">
        <div className="space-y-2.5 sm:space-y-3 border-b border-[var(--rule)] pb-5 sm:pb-6">
          <div className="font-mono-date text-xs text-[var(--accent)] font-bold">
            Offline, private &amp; safe
          </div>
          <h2 className="font-display text-3xl sm:text-5xl lg:text-6xl uppercase leading-[0.94]">
            Your plans never leave your phone.
          </h2>
          <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed lg:whitespace-nowrap">
            Built offline from day one. No cloud servers, no analytics SDKs, and no personal data
            collection.
          </p>
        </div>

        <div className="divide-y divide-[var(--rule)]">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="py-5 sm:py-8 grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-4 md:gap-8 items-baseline"
              >
                <div className="md:col-span-4 font-mono-date text-xs text-[var(--muted)] inline-flex items-center gap-2">
                  <Icon size={14} className="text-[var(--accent)] shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
                <div className="md:col-span-8 space-y-1.5 sm:space-y-2">
                  <p className="text-lg sm:text-2xl font-bold leading-snug">{item.statement}</p>
                  <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
