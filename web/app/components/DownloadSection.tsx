'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowDownToLine } from 'lucide-react';
import { CAMPAIGN } from '../campaign';

export function DownloadSection() {
  const [qrSvg, setQrSvg] = useState<string>('');

  useEffect(() => {
    let active = true;
    void QRCode.toString(CAMPAIGN.apkUrl, {
      type: 'svg',
      margin: 1,
      width: 164,
      color: {
        dark: '#171714',
        light: '#F5F3EE',
      },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="download" className="border-b border-[var(--rule)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-24">
        <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
            <div className="lg:col-span-8 space-y-4 sm:space-y-5">
              <div className="font-mono-date text-xs text-[var(--accent)] font-bold">
                Start any day
              </div>

              <h2 className="font-display text-3xl sm:text-5xl lg:text-6xl uppercase leading-[0.94]">
                You don&apos;t have to wait for another January 1st.
              </h2>

              <p className="text-base sm:text-lg text-[var(--muted)] max-w-2xl leading-relaxed">
                Install Dayfule on Android for FREE. Plan your days, take breaks, and set wake-up
                alarms completely offline.
              </p>

              <div className="pt-1">
                <a
                  href={CAMPAIGN.apkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="touch-target px-6 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-sm inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shadow-[0_8px_20px_-6px_rgba(233,83,22,0.45)] w-full sm:w-auto"
                >
                  <ArrowDownToLine size={16} />
                  <span>Download Android APK</span>
                </a>
              </div>

              <p className="text-xs font-mono-date text-[var(--muted)] max-w-2xl leading-relaxed">
                Because Dayfule isn&apos;t on the Google Play Store yet, Android may ask you to allow
                browser installs after downloading the APK. Installing it is completely safe, and the
                app runs 100% offline.
              </p>
            </div>

            {/* Locally generated SVG QR code on desktop */}
            <div className="hidden lg:flex lg:col-span-4 flex-col items-center justify-center border border-[var(--rule)] bg-[var(--page-bg)] p-6 text-center gap-3">
              {qrSvg ? (
                <div
                  className="w-[164px] h-[164px] border border-[#D2CFC5]"
                  aria-label="QR code for Dayfule Android APK"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              ) : (
                <div className="w-[164px] h-[164px] border border-[var(--rule)] flex items-center justify-center font-mono-date text-xs text-[var(--muted)]">
                  APK QR
                </div>
              )}
              <div className="font-mono-date text-xs font-bold">
                Scan to download on Android.
              </div>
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
