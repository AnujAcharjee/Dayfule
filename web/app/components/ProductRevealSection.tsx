'use client';

import React, { useEffect, useRef } from 'react';
import { ArrowDownToLine, ArrowRight, Check } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useDemo } from '../state/demoStore';
import { ApkDownloadButton } from './ApkDownloadButton';
import { ProgressRingSvg } from './app-preview/ProgressRingSvg';

const SAMPLE_TURNAROUND_TASKS = [
  {
    id: 'wake',
    title: 'Wake Up · 6:30 AM',
    detail: '5-digit math check verified',
    weight: 'High 1.5×',
    borderColor: '#AF52DE',
  },
  {
    id: 'goal',
    title: 'Your daily resolution step',
    detail: 'Scheduled automatically via Planner',
    weight: 'Mid 1×',
    borderColor: '#FF9500',
  },
  {
    id: 'light',
    title: 'Clear afternoon priorities',
    detail: 'Counts even on busy days',
    weight: 'Low 0.5×',
    borderColor: '#00C7BE',
  },
] as const;

export function ProductRevealSection() {
  const { selectedResolution, state } = useDemo();
  const isDark = state.demoTheme === 'dark';
  const containerRef = useRef<HTMLElement>(null);
  const showcaseRef = useRef<HTMLDivElement>(null);
  const loopsRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    const showcase = showcaseRef.current;
    const loops = loopsRef.current;
    if (!el || !showcase) return;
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
          showcase,
          { x: -48, y: 20, opacity: 0.65 },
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
          {/* Left: Oversized "8" Calendar Motif + Direct Features/Download CTAs */}
          <div className="lg:col-span-6 relative">
            <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-10 relative">
              <div className="flex items-center justify-between font-mono-date text-[11px] sm:text-xs text-[var(--muted)] border-b border-[var(--rule)] pb-2.5 sm:pb-3">
                <span>With Dayfule</span>
                <span className="truncate max-w-[60%] text-right">
                  Goal : {selectedResolution.title}
                </span>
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
                  Turn big goals into today&apos;s tasks.
                </h2>
                <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed">
                  Dayfule breaks big resolutions into weighted daily tasks so tough mornings still
                  build your year.
                </p>

                <div className="pt-2 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                  <a
                    href="#features"
                    className="touch-target px-5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-sm inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity shadow-[0_8px_20px_-6px_rgba(233,83,22,0.45)]"
                  >
                    <span>Explore features</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                  <ApkDownloadButton className="touch-target px-5 rounded-lg border border-[var(--text)] text-[var(--text)] font-bold text-sm inline-flex items-center justify-center gap-1.5 hover:bg-[var(--text)] hover:text-[var(--page-bg)] transition-colors shadow-sm">
                    <ArrowDownToLine size={15} aria-hidden="true" />
                    <span>Download for Android</span>
                  </ApkDownloadButton>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Static Product Turnaround Card pointing to Features or Download (desktop only) */}
          <div ref={showcaseRef} className="hidden lg:block lg:col-span-6 min-w-0">
            <div className="rounded-2xl border border-[var(--rule)] bg-[var(--surface)]/75 p-5 sm:p-7 space-y-5 shadow-sm">
              <div className="flex items-center justify-between gap-4 border-b border-[var(--rule)] pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="font-mono-date text-xs font-bold text-[#10B981]">
                    100% done · Streak saved
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold leading-snug">
                    Win today, keep your year moving
                  </h3>
                </div>
                <div className="flex flex-col items-center shrink-0">
                  <ProgressRingSvg
                    size={48}
                    progress={1}
                    isDark={isDark}
                    showCenterContent={true}
                  />
                  <span className="font-mono-date text-[10px] font-bold text-[#10B981] mt-1">
                    100%
                  </span>
                </div>
              </div>

              <ul className="space-y-2.5">
                {SAMPLE_TURNAROUND_TASKS.map((item, idx) => (
                  <li
                    key={item.id}
                    style={{ borderLeftColor: item.borderColor }}
                    className="flex items-center gap-3 rounded-xl border border-l-4 border-[var(--rule)] bg-[var(--page-bg)] px-3.5 py-3"
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-5 shrink-0 place-items-center rounded-full bg-[#10B981] text-white"
                    >
                      <Check size={12} strokeWidth={3} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[var(--text)] truncate">
                        {idx === 1 ? selectedResolution.title : item.title}
                      </div>
                      <div className="text-xs text-[var(--muted)]">{item.detail}</div>
                    </div>
                    <span className="shrink-0 rounded border border-[var(--rule)] px-2 py-0.5 font-mono-date text-[11px] font-semibold text-[var(--muted)]">
                      {item.weight}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="border-t border-[var(--rule)] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-[var(--muted)]">
                  Ready to see every tool inside Dayfule?
                </span>
                <a
                  href="#features"
                  className="text-xs font-mono-date font-bold text-[var(--text)] border-b border-[var(--text)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors self-start sm:self-auto"
                >
                  Walk through features →
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
