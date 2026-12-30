'use client';

import React, { useEffect, useRef } from 'react';
import { ArrowDownToLine, LayoutGrid, LockKeyhole, Smartphone } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useDemo } from '../state/demoStore';
import { ApkDownloadButton } from './ApkDownloadButton';
import { ProgressRingSvg } from './app-preview/ProgressRingSvg';

const WEEK_DAYS = [
  { day: 1, weekday: 'Fri', dateLabel: 'Jan 1' },
  { day: 2, weekday: 'Sat', dateLabel: 'Jan 2' },
  { day: 3, weekday: 'Sun', dateLabel: 'Jan 3' },
  { day: 4, weekday: 'Mon', dateLabel: 'Jan 4' },
  { day: 5, weekday: 'Tue', dateLabel: 'Jan 5' },
  { day: 6, weekday: 'Wed', dateLabel: 'Jan 6' },
  { day: 7, weekday: 'Thu', dateLabel: 'Jan 7' },
];

export function ProductRevealSection() {
  const { selectedResolution, state } = useDemo();
  const isDark = state.demoTheme === 'dark';
  const containerRef = useRef<HTMLElement>(null);
  const weekBlockRef = useRef<HTMLDivElement>(null);
  const introductionRef = useRef<HTMLParagraphElement>(null);
  const revealBlockRef = useRef<HTMLDivElement>(null);
  const showcaseRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    const weekBlock = weekBlockRef.current;
    const introduction = introductionRef.current;
    const revealBlock = revealBlockRef.current;
    const showcase = showcaseRef.current;
    if (!el || !weekBlock || !introduction || !revealBlock || !showcase) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      // Top part: 8-day first week scroll animation across all screen sizes
      const earlyCards = gsap.utils.toArray<HTMLElement>('[data-week-card="early"]');
      const earlyRings = gsap.utils.toArray<HTMLElement>('[data-week-ring="early"]');
      const day8Card = weekBlock.querySelector<HTMLElement>('[data-week-card="eighth"]');
      const caption = weekBlock.querySelector<HTMLElement>('[data-week-caption]');

      gsap.set(earlyCards, { opacity: 0.25, y: 16 });
      gsap.set(earlyRings, { scale: 0.72, opacity: 0.4 });
      if (day8Card) gsap.set(day8Card, { scale: 0.96 });
      if (caption) gsap.set(caption, { opacity: 0.45, y: 10 });

      const weekTl = gsap.timeline({
        scrollTrigger: {
          trigger: weekBlock,
          start: 'top 82%',
          end: 'bottom 45%',
          scrub: 0.6,
        },
      });

      weekTl
        .to(earlyCards, {
          opacity: 1,
          y: 0,
          stagger: 0.08,
          duration: 0.5,
          ease: 'power2.out',
        })
        .to(
          earlyRings,
          {
            scale: 1,
            opacity: 1,
            stagger: 0.08,
            duration: 0.5,
            ease: 'power2.out',
          },
          '<'
        )
        .to(
          earlyCards,
          {
            opacity: 0.65,
            scale: 0.97,
            duration: 0.45,
            ease: 'power1.inOut',
          },
          '+=0.1'
        )
        .to(
          day8Card,
          {
            scale: 1.03,
            duration: 0.45,
            ease: 'power2.out',
          },
          '<'
        )
        .to(
          caption,
          {
            opacity: 1,
            y: 0,
            duration: 0.35,
          },
          '<'
        )
        .fromTo(
          introduction,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }
        );

      // Bring the completed goal into view on desktop.
      const revealTl = gsap.timeline({
        scrollTrigger: {
          trigger: revealBlock,
          start: 'top 80%',
          end: 'center center',
          scrub: 0.6,
        },
      });

      if (window.innerWidth >= 1024) {
        revealTl.fromTo(
          showcase,
          { x: -48, y: 20, opacity: 0.65 },
          { x: 0, y: 0, opacity: 1, ease: 'power2.out' },
          0
        );
      }
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="first-week"
      ref={containerRef}
      className="border-b border-[var(--rule)] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-24 space-y-10 sm:space-y-14 lg:space-y-16">
        {/* Top Part (formerly Section 2): First Week 8-Day Strip */}
        <div ref={weekBlockRef} className="space-y-5 sm:space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4 pb-3.5 sm:pb-5">
            <p className="font-serif-italic text-xl sm:text-3xl lg:text-4xl leading-tight">
              &ldquo;The first week feels easy. Then life happens.&rdquo;
            </p>
          </div>

          {/* Unified 8-Day Single-Line Row (Compact on mobile, expanded on sm/lg) */}
          <div className="grid grid-cols-8 border-t border-l border-[var(--rule)]">
            {WEEK_DAYS.map((item) => (
              <div
                key={item.day}
                data-week-card="early"
                className="border-r border-b border-[var(--rule)] bg-[var(--page-bg)] p-1 sm:p-3 lg:p-4 flex flex-col justify-between min-h-[82px] sm:min-h-[140px] lg:min-h-[168px] min-w-0"
              >
                <div className="flex items-center justify-center sm:justify-between font-mono-date text-[8px] sm:text-[11px] lg:text-xs text-[var(--muted)] tracking-tighter sm:tracking-normal">
                  <span className="hidden sm:inline">{item.weekday}</span>
                  <span className="sm:hidden">J{item.day}</span>
                  <span className="hidden sm:inline">{item.dateLabel}</span>
                </div>

                <div data-week-ring="early" className="my-1 sm:my-3 flex items-center justify-center">
                  <span className="sm:hidden">
                    <ProgressRingSvg size={22} progress={1} isDark={isDark} showCenterContent={true} />
                  </span>
                  <span className="hidden sm:inline-flex">
                    <ProgressRingSvg size={42} progress={1} isDark={isDark} showCenterContent={true} />
                  </span>
                </div>

                <div className="text-center sm:text-left min-w-0">
                  <div className="text-[8px] sm:text-xs lg:text-sm font-bold leading-tight">
                    <span className="sm:hidden">100%</span>
                    <span className="hidden sm:inline">Done</span>
                  </div>
                  <div className="hidden sm:block text-[11px] lg:text-xs text-[var(--muted)] truncate">
                    {selectedResolution.title}
                  </div>
                </div>
              </div>
            ))}

            {/* Day 8 Focus Card */}
            <div
              data-week-card="eighth"
              className="border-r border-b border-[var(--rule)] bg-[var(--surface)] p-1 sm:p-3 lg:p-4 flex flex-col justify-between min-h-[82px] sm:min-h-[140px] lg:min-h-[168px] min-w-0 outline outline-2 outline-[var(--accent)] -outline-offset-2"
            >
              <div className="flex items-center justify-center sm:justify-between font-mono-date text-[8px] sm:text-[11px] lg:text-xs tracking-tighter sm:tracking-normal">
                <span className="hidden sm:inline font-bold text-[var(--accent)]">Fri</span>
                <span className="sm:hidden font-bold text-[var(--accent)]">J8</span>
                <span className="hidden sm:inline font-bold text-[var(--accent)]">Jan 8</span>
              </div>

              <div className="my-1 sm:my-3 flex items-center justify-center">
                <span className="sm:hidden">
                  <ProgressRingSvg
                    size={24}
                    progress={0}
                    dayNumber={8}
                    isToday={true}
                    isDark={isDark}
                    showCenterContent={true}
                  />
                </span>
                <span className="hidden sm:inline-flex">
                  <ProgressRingSvg
                    size={44}
                    progress={0}
                    dayNumber={8}
                    isToday={true}
                    isDark={isDark}
                    showCenterContent={true}
                  />
                </span>
              </div>

              <div className="text-center sm:text-left min-w-0">
                <div className="text-[8px] sm:text-xs lg:text-sm font-bold text-[var(--accent)] leading-tight">
                  <span className="sm:hidden">0%</span>
                  <span className="hidden sm:inline">0% completed</span>
                </div>
                <div className="hidden sm:block text-[11px] lg:text-xs text-[var(--muted)] truncate">
                  {selectedResolution.title}
                </div>
              </div>
            </div>
          </div>

          <p ref={introductionRef} className="whitespace-nowrap text-[clamp(7px,2.45vw,20px)] font-bold leading-snug text-[var(--accent)] border-l-2 border-[var(--accent)] pl-3.5 sm:pl-4">
            Dayfule helps you plan each day and see your progress across the year.
          </p>
        </div>

        <div ref={revealBlockRef} className="border-t border-[var(--rule)] pt-7 sm:pt-9">
          <div ref={showcaseRef} className="mb-4 flex items-center justify-between gap-3 text-sm">
            <span className="text-[var(--muted)]">With Dayfule</span>
            <span className="inline-flex items-center gap-2 font-semibold">
              <span className="shrink-0" aria-hidden="true">
                <ProgressRingSvg size={24} progress={1} isDark={isDark} />
              </span>
              <span>Read 10 pages</span>
            </span>
          </div>

          <div className="flex w-full min-w-0 flex-col border border-[var(--rule)] bg-[var(--surface)] p-5 sm:p-7">
            <div className="flex flex-1 flex-col justify-center gap-4 py-2 lg:py-5">
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl uppercase leading-[0.94]">
                Turn big goals into today&apos;s tasks.
              </h2>
              <p className="max-w-2xl lg:max-w-none text-sm sm:text-base text-[var(--muted)] leading-relaxed">
                Dayfule breaks big resolutions into weighted daily tasks so tough mornings still
                build your year.
              </p>
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                <ApkDownloadButton className="touch-target px-5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-sm inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity shadow-sm">
                  <ArrowDownToLine size={15} aria-hidden="true" />
                  <span>Download for Android</span>
                </ApkDownloadButton>
              </div>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 border-t border-[var(--rule)] pt-4">
              <div className="flex items-center gap-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--rule)] text-[var(--accent)]">
                  <LockKeyhole size={17} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Your data stays on your phone.</p>
                  <p className="text-xs text-[var(--muted)]">Fully offline. No sign-in or tracking.</p>
                </div>
              </div>
              <a
                href="#features"
                className="touch-target group flex w-fit items-center gap-3 text-sm font-semibold hover:text-[var(--accent)] shrink-0"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--rule)] text-[var(--accent)] group-hover:border-[var(--accent)]">
                  <LayoutGrid size={17} aria-hidden="true" />
                </span>
                <span className="underline underline-offset-4 decoration-[var(--rule)] group-hover:decoration-[var(--accent)]">
                  Explore features
                </span>
              </a>
              <a
                href="#interactive-demo"
                className="touch-target group flex w-fit items-center gap-3 text-sm font-semibold hover:text-[var(--accent)] shrink-0"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--rule)] text-[var(--accent)] group-hover:border-[var(--accent)]">
                  <Smartphone size={17} aria-hidden="true" />
                </span>
                <span className="underline underline-offset-4 decoration-[var(--rule)] group-hover:decoration-[var(--accent)]">
                  Try it yourself
                </span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
