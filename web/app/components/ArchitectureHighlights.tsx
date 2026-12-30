'use client';

import { Database, ShieldCheck, UserX, WifiOff } from 'lucide-react';

const PRINCIPLES = [
  {
    icon: Database,
    title: 'On-device storage',
    detail:
      'Tasks, plans, alarms, and archives stay in a local database. Android cloud backup is disabled.',
  },
  {
    icon: WifiOff,
    title: 'Works offline',
    detail:
      'Planning and wake-up alarms work without internet. Dayfule has no ads or trackers.',
  },
  {
    icon: UserX,
    title: 'No account needed',
    detail:
      'Start planning without an email or phone number. Export your Year Rewind as a text file on your phone.',
  },
  {
    icon: ShieldCheck,
    title: 'Private home-screen widget',
    detail:
      'Turn on Private Widget to hide task names while keeping your progress visible.',
  },
];

export function ArchitectureHighlights() {
  return (
    <section id="architecture" aria-labelledby="privacy-title" className="scroll-mt-12 border-b border-[var(--rule)] sm:scroll-mt-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 lg:py-32">
        <h2 id="privacy-title" className="mb-6 font-display text-3xl sm:mb-8 sm:text-5xl lg:text-6xl uppercase leading-[0.94]">
          Your plans stay on your phone
        </h2>

        <ul className="grid border-t border-[var(--rule)] sm:grid-cols-2 sm:gap-x-10">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.title}
                className="flex gap-3 border-b border-[var(--rule)] py-4 sm:gap-4 sm:py-6"
              >
                <Icon size={18} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <div className="space-y-1">
                  <h3 className="font-bold leading-snug sm:text-lg">{item.title}</h3>
                  <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
