'use client';

import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CAMPAIGN } from '../campaign';
import { useDemo } from '../state/demoStore';
import { DayfulePhoneApp, PhoneAppScreen } from './app-preview/DayfulePhoneApp';

export function ProductRevealSection() {
  const { selectedResolution } = useDemo();
  const [phoneScreen, setPhoneScreen] = useState<PhoneAppScreen>('day');
  const containerRef = useRef<HTMLElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const loopsRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    const phone = phoneRef.current;
    const loops = loopsRef.current;
    if (!el || !phone) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add('(min-width: 1024px) and (min-height: 620px)', () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: el,
            start: 'top 78%',
            end: 'center center',
            scrub: 0.6,
          },
        });

        tl.fromTo(
          phone,
          { x: -64, y: 24, opacity: 0.65 },
          { x: 0, y: 0, opacity: 1, ease: 'power2.out' },
          0
        );

        if (loops) {
          tl.fromTo(
            loops,
            { scale: 0.82, rotate: -14, opacity: 0.5 },
            { scale: 1, rotate: 0, opacity: 0.9, ease: 'power2.out' },
            0
          );
        }
      }, containerRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section ref={containerRef} className="border-b border-[var(--rule)] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-14 items-center">
          {/* Left: Oversized "8" Calendar Motif */}
          <div className="lg:col-span-6 relative">
            <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-10 relative">
              <div className="flex items-center justify-between font-mono-date text-[11px] sm:text-xs text-[var(--muted)] border-b border-[var(--rule)] pb-2.5 sm:pb-3">
                <span>January 8</span>
                <span className="truncate max-w-[60%] text-right">{selectedResolution.title}</span>
              </div>

              <div className="relative flex items-center justify-center py-3 sm:py-8">
                <span
                  aria-hidden="true"
                  className="font-display text-[7.5rem] sm:text-[15.5rem] leading-[0.8] select-none text-[var(--text)]"
                >
                  8
                </span>
                <svg
                  ref={loopsRef}
                  viewBox="0 0 120 200"
                  aria-hidden="true"
                  className="hidden sm:block absolute w-36 sm:w-44 h-auto pointer-events-none opacity-85"
                >
                  <circle
                    cx="60"
                    cy="62"
                    r="38"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2.5"
                    strokeDasharray="175 64"
                  />
                  <circle
                    cx="60"
                    cy="138"
                    r="44"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2.5"
                    strokeDasharray="210 66"
                  />
                </svg>
              </div>

              <div className="border-t border-[var(--rule)] pt-5 space-y-3">
                <h2 className="font-display text-3xl sm:text-4xl uppercase leading-none">
                  Turn your resolution into a task for today.
                </h2>
                <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed">
                  Add a small task, check it off, and see your progress across the year.
                </p>

                <div className="pt-2 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                  <a
                    href="#features"
                    className="touch-target px-5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-sm inline-flex items-center justify-center hover:opacity-90 transition-opacity shadow-[0_8px_20px_-6px_rgba(233,83,22,0.45)]"
                  >
                    See how it works
                  </a>
                  <a
                    href={CAMPAIGN.apkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="touch-target px-5 rounded-lg border border-[var(--text)] text-[var(--text)] font-bold text-sm inline-flex items-center justify-center hover:bg-[var(--text)] hover:text-[var(--page-bg)] transition-colors shadow-sm"
                  >
                    Download for Android
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Reusable DayfulePhoneApp sliding out */}
          <div ref={phoneRef} className="lg:col-span-6 relative z-10">
            <DayfulePhoneApp
              screen={phoneScreen}
              dateOverride={CAMPAIGN.demoDate}
              onScreenChange={setPhoneScreen}
              scrollable={true}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
