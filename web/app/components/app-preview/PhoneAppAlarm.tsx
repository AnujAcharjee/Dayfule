'use client';

import React, { useState } from 'react';
import { AlarmClock, CheckCircle2, Timer, X } from 'lucide-react';
import { CAMPAIGN } from '../../campaign';
import { useDemo } from '../../state/demoStore';

export function PhoneAppAlarm({ onClose }: { onClose?: () => void }) {
  const { state, dispatch } = useDemo();
  const isDark = state.demoTheme === 'dark';
  const [answerInput, setAnswerInput] = useState(state.alarmSolved ? String(CAMPAIGN.alarmAnswer) : '');
  const [errorMsg, setErrorMsg] = useState('');

  const cardBg = isDark ? 'bg-[#121216] border-[#26262E]' : 'bg-[#F8F9FA] border-[#DBE2EA]';
  const muted = isDark ? 'text-zinc-400' : 'text-zinc-600';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(answerInput.replace(/[^0-9]/g, ''));
    if (numeric === CAMPAIGN.alarmAnswer) {
      setErrorMsg('');
      dispatch({ type: 'SOLVE_ALARM' });
    } else {
      setErrorMsg('Not quite right. Check both numbers and try again.');
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col px-3 pb-2 gap-2.5">
      <div className="w-8 h-1 rounded-full bg-zinc-600/60 mx-auto mt-0.5 shrink-0" />

      {/* Header matching Wake Up Alarm blue-only icon */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-1.5">
            <AlarmClock size={15} className="text-[#0A84FF]" />
            <h4 className="text-[14px] font-bold">Wake Up Alarm</h4>
          </div>
          <p className={`text-[9px] mt-0.5 ${muted}`}>
            1 alarm/day · High priority (1.5×) · Simulated 10-min check
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono-date ${
              isDark ? 'bg-zinc-800 text-zinc-200' : 'bg-zinc-200 text-zinc-800'
            }`}
          >
            <Timer size={10} /> 09:42
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Wake Up Alarm"
              className={`w-6 h-6 rounded-full flex items-center justify-center ${
                isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-zinc-200 text-zinc-700'
              }`}
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Silent preview notice */}
      <div className={`rounded-xl border px-2.5 py-1.5 text-[9px] ${cardBg} ${muted}`}>
        Silent, permission-free preview of the offline 10-minute math challenge.
      </div>

      {/* Selected Day Strip (blue border on selected date matching Screenshot 2) */}
      <div className="grid grid-cols-3 gap-1.5 text-center text-[9.5px]">
        <div className={`rounded-xl border py-1.5 ${cardBg} ${muted}`}>Jan 7</div>
        <div className={`rounded-xl border border-[#0A84FF] py-1.5 font-bold ${cardBg}`}>
          Jan 8
        </div>
        <div className={`rounded-xl border py-1.5 ${cardBg} ${muted}`}>Jan 9</div>
      </div>

      {/* 5-Digit Math Sum Card */}
      <form
        onSubmit={handleSubmit}
        className={`flex-1 min-h-0 rounded-xl border p-3 flex flex-col justify-between ${cardBg}`}
      >
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          Add two 5-digit numbers
        </div>

        <div className="text-right font-mono-date space-y-1 my-1">
          <div className="text-[22px] font-bold leading-none">
            {CAMPAIGN.alarmNumA.toLocaleString('en-US')}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[18px] font-bold text-[#0A84FF]">+</span>
            <span className="text-[22px] font-bold leading-none">
              {CAMPAIGN.alarmNumB.toLocaleString('en-US')}
            </span>
          </div>
          <div className={`border-t pt-2 ${isDark ? 'border-white/15' : 'border-zinc-200'}`}>
            <input
              type="text"
              inputMode="numeric"
              value={answerInput}
              onChange={(e) => {
                setAnswerInput(e.target.value.replace(/[^0-9]/g, ''));
                setErrorMsg('');
              }}
              placeholder="Enter 5-digit sum"
              aria-label="Sum of 24781 and 13409"
              className={`w-full px-2.5 py-1.5 rounded-lg border text-right text-[16px] font-bold bg-transparent ${
                isDark ? 'border-zinc-700 text-white' : 'border-zinc-300 text-zinc-900'
              }`}
            />
          </div>
        </div>

        {errorMsg && <p className="text-[9.5px] text-amber-400 font-medium">{errorMsg}</p>}

        {state.alarmSolved ? (
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-2 flex items-center gap-1.5 text-[10.5px] font-bold text-emerald-400">
            <CheckCircle2 size={14} />
            <span>Awake confirmed · High-priority Wake Up task marked done</span>
          </div>
        ) : (
          <button
            type="submit"
            className={`w-full py-2 rounded-lg text-[11px] font-bold transition-colors ${
              isDark
                ? 'bg-[#272730] hover:bg-[#32323D] text-white'
                : 'bg-zinc-900 hover:bg-zinc-800 text-white'
            }`}
          >
            Confirm I&apos;m Up
          </button>
        )}
      </form>
    </div>
  );
}
