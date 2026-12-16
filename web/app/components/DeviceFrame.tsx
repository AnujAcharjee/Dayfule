'use client';

import React from 'react';
import { useDemo } from '../state/demoStore';

interface DeviceFrameProps {
  children: React.ReactNode;
  className?: string;
}

export function DeviceFrame({ children, className = '' }: DeviceFrameProps) {
  const { state } = useDemo();
  const isDark = state.demoTheme === 'dark';

  return (
    <div
      className={`relative mx-auto shrink-0 w-full max-w-[278px] sm:max-w-[305px] lg:max-w-none lg:h-[min(630px,calc(100svh-7rem))] lg:w-[calc(min(630px,calc(100svh-7rem))*9/19)] aspect-[9/19] rounded-[32px] sm:rounded-[34px] p-[7px] sm:p-[8px] bg-[#1D1D1B] border border-[#363632] shadow-[0_24px_56px_-18px_rgba(0,0,0,0.45)] ${className}`}
    >
      {/* Hardware side keys */}
      <div className="hidden sm:block absolute -left-[3px] top-24 w-[3px] h-7 bg-[#45453F]" />
      <div className="hidden sm:block absolute -left-[3px] top-36 w-[3px] h-11 bg-[#45453F]" />
      <div className="hidden sm:block absolute -right-[3px] top-28 w-[3px] h-12 bg-[#45453F]" />

      {/* Screen Container */}
      <div
        className={`relative w-full h-full rounded-[28px] overflow-hidden flex flex-col border ${
          isDark
            ? 'bg-[#09090B] text-[#F4F4F5] border-[#26262E]'
            : 'bg-[#FFFFFF] text-[#09090B] border-[#DBE2EA]'
        }`}
      >
        {/* Status Bar */}
        <div
          className={`w-full h-7 px-5 pt-1.5 flex items-center justify-between text-[10px] font-mono-date font-semibold z-20 shrink-0 ${
            isDark ? 'text-zinc-400' : 'text-zinc-600'
          }`}
        >
          <span>6:30</span>
          <div className="w-2.5 h-2.5 rounded-full bg-black border border-white/15" />
          <div className="flex items-center gap-1.5">
            <span>5G</span>
            <div
              className={`w-4 h-2 border rounded-[2px] p-[1px] flex items-center ${
                isDark ? 'border-zinc-400' : 'border-zinc-600'
              }`}
            >
              <div className={`w-2.5 h-full ${isDark ? 'bg-zinc-200' : 'bg-zinc-800'}`} />
            </div>
          </div>
        </div>

        {/* App Viewport */}
        <div className="phone-viewport flex-1 min-h-0 flex flex-col overflow-hidden relative select-none">
          {children}
        </div>

        {/* Bottom Android Gesture Indicator */}
        <div className="w-full h-4 flex items-center justify-center pointer-events-none z-20 shrink-0">
          <div className={`w-24 h-1 rounded-full ${isDark ? 'bg-zinc-700' : 'bg-zinc-300'}`} />
        </div>
      </div>
    </div>
  );
}
