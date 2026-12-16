'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useDemo } from '../state/demoStore';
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

export function FirstWeekSection() {
  const { state, selectedResolution } = useDemo();
  const isDark = state.demoTheme === 'dark';
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const pin = pinRef.current;
    if (!section || !pin) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();
    mm.add('(min-width: 1024px) and (min-height: 620px)', () => {
      const ctx = gsap.context(() => {
        const earlyCards = gsap.utils.toArray<HTMLElement>('[data-week-card="early"]');
        const earlyRings = gsap.utils.toArray<HTMLElement>('[data-week-ring="early"]');
        const day8Card = pin.querySelector<HTMLElement>('[data-week-card="eighth"]');
        const caption = pin.querySelector<HTMLElement>('[data-week-caption]');

        gsap.set(earlyCards, { opacity: 0.25, y: 18 });
        gsap.set(earlyRings, { scale: 0.72, opacity: 0.4 });
        if (day8Card) gsap.set(day8Card, { scale: 0.96 });
        if (caption) gsap.set(caption, { opacity: 0.45, y: 12 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: '+=110%',
            pin: pin,
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });

        tl.to(earlyCards, {
          opacity: 1,
          y: 0,
          stagger: 0.1,
          duration: 0.55,
          ease: 'power2.out',
        })
          .to(
            earlyRings,
            {
              scale: 1,
              opacity: 1,
              stagger: 0.1,
              duration: 0.55,
              ease: 'power2.out',
            },
            '<'
          )
          .to(
            earlyCards,
            {
              opacity: 0.62,
              scale: 0.97,
              duration: 0.5,
              ease: 'power1.inOut',
            },
            '+=0.15'
          )
          .to(
            day8Card,
            {
              scale: 1.03,
              duration: 0.5,
              ease: 'power2.out',
            },
            '<'
          )
          .to(
            caption,
            {
              opacity: 1,
              y: 0,
              duration: 0.4,
            },
            '<'
          );
      }, sectionRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      id="first-week"
      ref={sectionRef}
      className="border-b border-[var(--rule)] lg:min-h-[205svh]"
    >
      <div
        ref={pinRef}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20 lg:min-h-screen flex flex-col justify-center gap-6 sm:gap-8"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 border-b border-[var(--rule)] pb-4 sm:pb-5">
          <div>
            <div className="font-mono-date text-xs text-[var(--muted)]">
              Example week · January 1 – 8, 2027
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl uppercase mt-1.5 sm:mt-2 leading-[0.96]">
              The first week feels easy. Then life happens.
            </h2>
          </div>
          <p className="font-mono-date text-xs text-[var(--muted)] max-w-xs">
            Your example goal: <strong className="text-[var(--text)]">{selectedResolution.title}</strong>
          </p>
        </div>

        {/* Mobile Straight-to-the-Point 4x2 Strip (No fade/scale overlap) */}
        <div className="grid grid-cols-4 border-t border-l border-[var(--rule)] sm:hidden">
          {WEEK_DAYS.map((item) => (
            <div
              key={`mob-${item.day}`}
              className="border-r border-b border-[var(--rule)] bg-[var(--page-bg)] p-2.5 flex flex-col items-center gap-1.5"
            >
              <span className="font-mono-date text-[10px] text-[var(--muted)]">{item.dateLabel}</span>
              <ProgressRingSvg size={30} progress={1} isDark={isDark} showCenterContent={true} />
              <span className="text-[11px] font-bold">100%</span>
            </div>
          ))}

          <div className="border-r border-b border-[var(--rule)] bg-[var(--surface)] p-2.5 flex flex-col items-center gap-1.5 outline outline-2 outline-[var(--accent)] -outline-offset-2">
            <span className="font-mono-date text-[10px] font-bold text-[var(--accent)]">Jan 8</span>
            <ProgressRingSvg
              size={30}
              progress={0}
              dayNumber={8}
              isToday={true}
              isDark={isDark}
              showCenterContent={true}
            />
            <span className="text-[11px] font-bold text-[var(--accent)]">0%</span>
          </div>
        </div>

        {/* Tablet & Desktop 8 Calendar Tiles */}
        <div className="hidden sm:grid sm:grid-cols-4 lg:grid-cols-8 border-t border-l border-[var(--rule)]">
          {WEEK_DAYS.map((item) => (
            <div
              key={item.day}
              data-week-card="early"
              className="border-r border-b border-[var(--rule)] bg-[var(--page-bg)] p-3 sm:p-4 flex flex-col justify-between min-h-[132px] sm:min-h-[168px]"
            >
              <div className="flex items-center justify-between font-mono-date text-[11px] sm:text-xs text-[var(--muted)]">
                <span>{item.weekday}</span>
                <span>{item.dateLabel}</span>
              </div>

              <div data-week-ring="early" className="my-2 sm:my-3 flex items-center justify-center">
                <ProgressRingSvg size={42} progress={1} isDark={isDark} showCenterContent={true} />
              </div>

              <div>
                <div className="text-xs sm:text-sm font-bold">Done</div>
                <div className="text-[11px] sm:text-xs text-[var(--muted)] truncate">
                  {selectedResolution.title}
                </div>
              </div>
            </div>
          ))}

          {/* Day 8 Focus Card */}
          <div
            data-week-card="eighth"
            className="border-r border-b border-[var(--rule)] bg-[var(--surface)] p-3 sm:p-4 flex flex-col justify-between min-h-[132px] sm:min-h-[168px] outline outline-2 outline-[var(--accent)] -outline-offset-2"
          >
            <div className="flex items-center justify-between font-mono-date text-[11px] sm:text-xs">
              <span className="font-bold text-[var(--accent)]">Fri</span>
              <span className="font-bold text-[var(--accent)]">Jan 8</span>
            </div>

            <div className="my-2 sm:my-3 flex items-center justify-center">
              <ProgressRingSvg
                size={44}
                progress={0}
                dayNumber={8}
                isToday={true}
                isDark={isDark}
                showCenterContent={true}
              />
            </div>

            <div>
              <div className="text-xs sm:text-sm font-bold text-[var(--accent)]">0% completed</div>
              <div className="text-[11px] sm:text-xs text-[var(--muted)] truncate">
                {selectedResolution.title}
              </div>
            </div>
          </div>
        </div>

        <div data-week-caption className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3 sm:gap-4 pt-1 sm:pt-2">
          <p className="font-serif-italic text-2xl sm:text-3xl lg:text-4xl leading-tight">
            &ldquo;The excitement wears off. Life gets busy.&rdquo;
          </p>
          <span className="font-mono-date text-xs text-[var(--muted)]">Example week</span>
        </div>
      </div>
    </section>
  );
}
