'use client';

import { ArrowDownToLine } from 'lucide-react';
import { ApkDownloadQr } from './ApkDownloadQr';
import { ApkDownloadButton } from './ApkDownloadButton';
import { ReviewButton } from './ReviewButton';

export function DownloadSection() {
  return (
    <section id="download" className="border-b border-[var(--rule)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-24">
        <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
            <div className="lg:col-span-8 space-y-4 sm:space-y-5">
              <h2 className="font-display text-3xl sm:text-5xl lg:text-6xl uppercase leading-[0.94]">
                You don&apos;t have to wait for another January 1st.
              </h2>

              <p className="text-base sm:text-lg text-[var(--muted)] max-w-2xl leading-relaxed">
                Install Dayfule on Android for FREE. Plan your days, take breaks, and set wake-up
                alarms completely offline.
              </p>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <ApkDownloadButton
                  className="touch-target px-6 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-sm inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shadow-[0_8px_20px_-6px_rgba(233,83,22,0.45)] w-full sm:w-auto"
                >
                  <ArrowDownToLine size={16} />
                  <span>Download Android APK</span>
                </ApkDownloadButton>
                <ReviewButton />
              </div>
            </div>

            {/* Locally generated SVG QR code on desktop */}
            <div className="hidden lg:flex lg:col-span-4 flex-col items-center justify-center border border-[var(--rule)] bg-[var(--page-bg)] p-6 text-center gap-3">
              <ApkDownloadQr />
              <p className="text-xs text-[var(--muted)]">
                Opens the direct Android APK installer on your phone.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
