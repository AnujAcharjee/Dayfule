'use client';

import React, { useId } from 'react';
import { Check, Lock, Smile, Trophy } from 'lucide-react';
import { DayMode } from '../../state/demoStore';

interface ProgressRingSvgProps {
  size?: number;
  strokeWidth?: number;
  percentage?: boolean;
  progress: number; // 0 to 1
  mode?: DayMode;
  dayNumber?: number;
  isToday?: boolean;
  isFrozen?: boolean;
  isDark?: boolean;
  showCenterContent?: boolean;
}

export function ProgressRingSvg({
  size = 32,
  strokeWidth = 2.5,
  percentage = false,
  progress,
  mode = 'normal',
  dayNumber,
  isToday = false,
  isFrozen = false,
  isDark = true,
  showCenterContent = true,
}: ProgressRingSvgProps) {
  const gradId = useId();
  const r = size / 2 - strokeWidth;
  const cx = size / 2;
  const cy = size / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const isComplete = clamped >= 0.999 && mode === 'normal';
  const offset = c * (1 - clamped);

  let ringStroke = '#DF804A';
  if (mode === 'break') ringStroke = '#FF8DA1';
  else if (mode === 'exam') ringStroke = '#FFD600';

  const trackColor = isDark ? '#272732' : '#E2E8F0';
  const mutedText = isDark ? '#71717A' : '#64748B';
  const activeText = isDark ? '#F4F4F5' : '#09090B';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FF595E" />
            <stop offset="25%" stopColor="#FFCA3A" />
            <stop offset="55%" stopColor="#2ECC71" />
            <stop offset="80%" stopColor="#00C9FF" />
            <stop offset="100%" stopColor="#AF52DE" />
          </linearGradient>
        </defs>

        <circle cx={cx} cy={cy} r={r} fill="none" stroke={trackColor} strokeWidth={strokeWidth} />

        {(mode === 'break' || mode === 'exam') && (
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={ringStroke} strokeWidth={strokeWidth} />
        )}

        {mode === 'normal' && clamped > 0 && (
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={isComplete || percentage ? `url(#${gradId})` : ringStroke}
            strokeWidth={strokeWidth}
            strokeDasharray={c}
            strokeDashoffset={isComplete ? 0 : offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 280ms ease' }}
          />
        )}
      </svg>

      {showCenterContent && (
        <span
          className="absolute inset-0 flex items-center justify-center text-[10px] font-mono-date font-semibold leading-none"
          style={{ color: isToday ? activeText : mutedText }}
        >
          {percentage ? <strong>{Math.round(clamped * 100)}%</strong> : mode === 'break' ? (
            <Smile size={Math.round(size * 0.44)} strokeWidth={2.2} color="#FF8DA1" />
          ) : mode === 'exam' ? (
            <Trophy size={Math.round(size * 0.4)} strokeWidth={2.2} color="#FFD600" />
          ) : isComplete ? (
            <Check size={Math.round(size * 0.42)} strokeWidth={2.8} color={activeText} />
          ) : isFrozen && clamped > 0 ? (
            <Lock size={Math.round(size * 0.36)} strokeWidth={2.2} color={mutedText} />
          ) : dayNumber !== undefined ? (
            dayNumber
          ) : null}
        </span>
      )}
    </div>
  );
}
