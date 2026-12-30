'use client';

import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import {
  CAMPAIGN,
  PRIORITY_WEIGHTS,
  RESOLUTION_OPTIONS,
  ResolutionId,
} from '../campaign';
import { useWebTheme } from './webTheme';

export type TaskPriority = 'low' | 'normal' | 'high';
export type DayMode = 'normal' | 'break' | 'exam';
export type PlannerPreset = '7d' | 'weekdays' | '30d';
export type DemoTheme = 'dark' | 'light';

export interface DemoTask {
  id: string;
  title: string;
  note?: string;
  priority: TaskPriority;
  completed: boolean;
  isResolution?: boolean;
  isExamAuto?: boolean;
  isAlarmTask?: boolean;
  isCalendarEvent?: boolean;
}

export function orderedTasks(tasks: DemoTask[]) {
  const rank = { high: 0, normal: 1, low: 2 };
  return [...tasks].sort((a, b) => Number(a.completed) - Number(b.completed) || rank[a.priority] - rank[b.priority]);
}

export interface DemoState {
  resolutionId: ResolutionId;
  selectedDate: string;
  calendarYear: number;
  demoTheme: DemoTheme;
  plannerPreset: PlannerPreset;
  widgetPrivate: boolean;
  wakeAlarms: Record<string, { time: string; taskId: string; priority: TaskPriority }>;
  focusId?: string;
  permissions: Record<string, boolean>;
  calendars: string[];
  dayModes: Record<string, DayMode>;
  tasksByDate: Record<string, DemoTask[]>;
  interactions: {
    addedTask: boolean;
    savedPlan: boolean;
    toggledMode: boolean;
    toggledTheme: boolean;
    pinnedTask: boolean;
    movedTask: boolean;
    importedEvent: boolean;
    hidWidgetTitles: boolean;
  };
}

type Action =
  | { type: 'SET_RESOLUTION'; resolutionId: ResolutionId }
  | { type: 'SELECT_DATE'; dateStr: string }
  | { type: 'SET_YEAR'; year: number }
  | { type: 'SET_DEMO_THEME'; theme: DemoTheme; syncOnly?: boolean }
  | { type: 'ADD_TASK'; dateStr: string; title: string; priority: TaskPriority; note?: string }
  | {
      type: 'EDIT_TASK';
      dateStr: string;
      taskId: string;
      title: string;
      priority: TaskPriority;
      note?: string;
    }
  | { type: 'DELETE_TASK'; dateStr: string; taskId: string }
  | { type: 'TOGGLE_TASK'; dateStr: string; taskId: string }
  | { type: 'SET_DAY_MODE'; dateStr: string; mode: DayMode }
  | { type: 'SET_PLANNER_PRESET'; preset: PlannerPreset }
  | { type: 'SAVE_PLAN'; title: string; priority: TaskPriority; preset: PlannerPreset }
  | { type: 'SET_WAKE_ALARMS'; dates: string[]; time: string; timeLabel: string; priority: TaskPriority }
  | { type: 'PERMISSION'; key: string }
  | { type: 'IMPORT_CALENDARS'; ids: string[] }
  | { type: 'PIN_TASK'; taskId?: string }
  | { type: 'MOVE_TASK'; taskId: string }
  | { type: 'CANCEL_WAKE_ALARM'; key: string }
  | { type: 'TOGGLE_WIDGET_PRIVACY' }
  | { type: 'RESET_DEMO' };

function makeResolutionOption(resolutionId: ResolutionId) {
  return RESOLUTION_OPTIONS.find((item) => item.id === resolutionId) ?? RESOLUTION_OPTIONS[0];
}

function buildSeededTasks(resolutionId: ResolutionId): Record<string, DemoTask[]> {
  const res = makeResolutionOption(resolutionId);
  const seeded: Record<string, DemoTask[]> = {};

  // Illustrative completed first week (Jan 1 - Jan 7, 2027)
  for (let day = 1; day <= 7; day++) {
    const key = `2027-01-${String(day).padStart(2, '0')}`;
    seeded[key] = [
      {
        id: `seed-${key}-res`,
        title: res.title,
        note: res.note,
        priority: res.priority,
        completed: true,
        isResolution: true,
      },
      {
        id: `seed-${key}-review`,
        title: 'Plan tomorrow before bed',
        priority: 'low',
        completed: true,
      },
    ];
  }

  // Jan 8, 2027: active demo day ready for interaction
  seeded[CAMPAIGN.demoDate] = [
    {
      id: 'jan8-res',
      title: res.title,
      note: res.note,
      priority: res.priority,
      completed: false,
      isResolution: true,
    },
    {
      id: 'jan8-wake',
      title: `Wake Up · 6:30 AM`,
      priority: 'high',
      completed: false,
      isAlarmTask: true,
    },
    {
      id: 'jan8-inbox',
      title: 'Clear afternoon priorities',
      priority: 'low',
      completed: true,
    },
    {
      id: 'jan8-water',
      title: 'Drink 2L of water',
      priority: 'normal',
      completed: true,
    },
    {
      id: 'jan8-review',
      title: 'Review tomorrow’s plan',
      priority: 'low',
      completed: false,
    },
  ];

  // Sample upcoming dates for planner & special-day inspection
  seeded['2027-01-12'] = [
    {
      id: 'jan12-exam',
      title: 'Exam',
      note: 'Auto-added High priority task',
      priority: 'high',
      completed: false,
      isExamAuto: true,
    },
    {
      id: 'jan12-res',
      title: res.title,
      priority: res.priority,
      completed: false,
      isResolution: true,
    },
  ];

  return seeded;
}

function buildInitialDayModes(): Record<string, DayMode> {
  return {
    '2027-01-12': 'exam',
    '2027-01-15': 'break',
  };
}

function createInitialState(resolutionId: ResolutionId = 'read'): DemoState {
  return {
    resolutionId,
    selectedDate: CAMPAIGN.demoDate,
    calendarYear: CAMPAIGN.year,
    demoTheme: 'dark',
    plannerPreset: '7d',
    widgetPrivate: false,
    permissions: { notifications: true, exact: true, screen: true, calendar: true },
    calendars: [],
    wakeAlarms: { [CAMPAIGN.demoDate + 'T06:30']: { time: '06:30', taskId: 'jan8-wake', priority: 'high' } },
    dayModes: buildInitialDayModes(),
    tasksByDate: buildSeededTasks(resolutionId),
    interactions: {
      addedTask: false,
      savedPlan: false,
      toggledMode: false,
      toggledTheme: false,
      pinnedTask: false,
      movedTask: false,
      importedEvent: false,
      hidWidgetTitles: false,
    },
  };
}

export function addDaysKey(baseDateStr: string, offsetDays: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + offsetDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function getPlannerSchedule(
  preset: PlannerPreset,
  dayModes: Record<string, DayMode>
): { allDates: string[]; activeDates: string[]; skippedBreakCount: number } {
  const totalSpan = preset === '30d' ? 30 : preset === 'weekdays' ? 14 : 7;
  const startDate = '2027-01-09';
  const allDates: string[] = [];
  const activeDates: string[] = [];
  let skippedBreakCount = 0;

  for (let i = 0; i < totalSpan; i++) {
    const key = addDaysKey(startDate, i);
    const [yy, mm, dd] = key.split('-').map(Number);
    const weekday = new Date(yy, mm - 1, dd).getDay();
    if (preset === 'weekdays' && (weekday === 0 || weekday === 6)) continue;

    allDates.push(key);
    if (dayModes[key] === 'break') {
      skippedBreakCount += 1;
    } else {
      activeDates.push(key);
    }
  }

  return { allDates, activeDates, skippedBreakCount };
}

function applyPlannerToTasks(
  tasksByDate: Record<string, DemoTask[]>,
  dayModes: Record<string, DayMode>,
  resolutionId: ResolutionId,
  preset: PlannerPreset
): Record<string, DemoTask[]> {
  const res = makeResolutionOption(resolutionId);
  const next = { ...tasksByDate };

  // Clear earlier planner-generated entries across the 30-day window (Jan 9 - Feb 7)
  for (let i = 0; i < 30; i++) {
    const key = addDaysKey('2027-01-09', i);
    if (next[key]) {
      next[key] = next[key].filter((task) => !task.id.startsWith('plan-'));
    }
  }

  const { activeDates } = getPlannerSchedule(preset, dayModes);
  for (const key of activeDates) {
    const existing = next[key] ?? [];
    if (!existing.some((task) => task.isResolution)) {
      next[key] = [
        ...existing,
        {
          id: `plan-${key}`,
          title: res.title,
          note: res.note || undefined,
          priority: res.priority,
          completed: false,
          isResolution: true,
        },
      ];
    }
  }

  return next;
}

function demoReducer(state: DemoState, action: Action): DemoState {
  switch (action.type) {
    case 'SET_RESOLUTION': {
      const res = makeResolutionOption(action.resolutionId);
      const updatedTasks: Record<string, DemoTask[]> = {};
      for (const [dateKey, list] of Object.entries(state.tasksByDate)) {
        updatedTasks[dateKey] = list.map((task) =>
          task.isResolution
            ? { ...task, title: res.title, note: res.note, priority: res.priority }
            : task
        );
      }
      return {
        ...state,
        resolutionId: action.resolutionId,
        tasksByDate: updatedTasks,
      };
    }

    case 'SELECT_DATE':
      return {
        ...state,
        selectedDate: action.dateStr,
        calendarYear: Number(action.dateStr.slice(0, 4)),
      };

    case 'SET_YEAR':
      return { ...state, calendarYear: action.year };


    case 'SET_DEMO_THEME':
      return {
        ...state,
        demoTheme: action.theme,
        interactions: action.syncOnly
          ? state.interactions
          : { ...state.interactions, toggledTheme: true },
      };

    case 'ADD_TASK': {
      if (state.dayModes[action.dateStr] === 'break') return state;
      const current = state.tasksByDate[action.dateStr] ?? [];
      const created: DemoTask = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: action.title.trim(),
        note: action.note?.trim() || undefined,
        priority: action.priority,
        completed: false,
      };
      return {
        ...state,
        tasksByDate: {
          ...state.tasksByDate,
          [action.dateStr]: [...current, created],
        },
        interactions: { ...state.interactions, addedTask: true },
      };
    }

    case 'EDIT_TASK': {
      const current = state.tasksByDate[action.dateStr] ?? [];
      return {
        ...state,
        tasksByDate: {
          ...state.tasksByDate,
          [action.dateStr]: current.map((task) =>
            task.id === action.taskId
              ? {
                  ...task,
                  title: action.title.trim() || task.title,
                  priority: action.priority,
                  note: action.note?.trim() || undefined,
                }
              : task
          ),
        },
      };
    }

    case 'DELETE_TASK': {
      const current = state.tasksByDate[action.dateStr] ?? [];
      return {
        ...state,
        tasksByDate: {
          ...state.tasksByDate,
          [action.dateStr]: current.filter((task) => task.id !== action.taskId),
        },
      };
    }

    case 'TOGGLE_TASK': {
      const current = state.tasksByDate[action.dateStr] ?? [];
      return {
        ...state,
        tasksByDate: {
          ...state.tasksByDate,
          [action.dateStr]: current.map((task) =>
            task.id === action.taskId ? { ...task, completed: !task.completed } : task
          ),
        },
      };
    }

    case 'SET_DAY_MODE': {
      const current = state.tasksByDate[action.dateStr] ?? [];
      const nextModes = { ...state.dayModes, [action.dateStr]: action.mode };
      let nextList = current;
      const wakeAlarms = { ...state.wakeAlarms };

      if (action.mode === 'break') {
        // Confirming Break Day clears scheduled tasks on that date
        nextList = [];
        for (const key of Object.keys(wakeAlarms)) {
          if (key.startsWith(action.dateStr)) delete wakeAlarms[key];
        }
      } else if (action.mode === 'exam') {
        const cleaned = current.filter((t) => !t.isExamAuto);
        const hasExam = current.some((t) => t.title.trim().toLowerCase() === 'exam');
        nextList = hasExam
          ? cleaned.map((t) =>
              t.title.trim().toLowerCase() === 'exam' ? { ...t, priority: 'high', isExamAuto: true } : t
            )
          : [
              {
                id: `exam-${action.dateStr}`,
                title: 'Exam',
                note: 'Auto-added High priority task',
                priority: 'high',
                completed: false,
                isExamAuto: true,
              },
              ...cleaned,
            ];
      } else {
        // Switching back to Normal removes the auto-created Exam task while preserving others
        nextList = current.filter((t) => !t.isExamAuto);
      }

      return {
        ...state,
        dayModes: nextModes,
        wakeAlarms,
        tasksByDate: {
          ...state.tasksByDate,
          [action.dateStr]: nextList,
        },
        interactions: { ...state.interactions, toggledMode: true },
      };
    }

    case 'SET_PLANNER_PRESET': {
      return {
        ...state,
        plannerPreset: action.preset,
        tasksByDate: applyPlannerToTasks(
          state.tasksByDate,
          state.dayModes,
          state.resolutionId,
          action.preset
        ),
      };
    }

    case 'SAVE_PLAN': {
      const next = { ...state.tasksByDate };
      const cleanTitle = action.title.trim() || makeResolutionOption(state.resolutionId).title;

      for (let i = 0; i < 30; i++) {
        const key = addDaysKey('2027-01-09', i);
        if (next[key]) {
          next[key] = next[key].filter((t) => !t.id.startsWith('plan-'));
        }
      }

      const { activeDates } = getPlannerSchedule(action.preset, state.dayModes);
      for (const key of activeDates) {
        const existing = next[key] ?? [];
        next[key] = [
          ...existing,
          {
            id: `plan-${key}`,
            title: cleanTitle,
            priority: action.priority,
            completed: false,
            isResolution: true,
          },
        ];
      }

      return {
        ...state,
        plannerPreset: action.preset,
        tasksByDate: next,
        interactions: { ...state.interactions, savedPlan: true },
      };
    }

    case 'PIN_TASK':
      return {
        ...state,
        focusId: action.taskId,
        interactions: { ...state.interactions, pinnedTask: state.interactions.pinnedTask || action.taskId !== undefined },
      };

    case 'MOVE_TASK': {
      const today = CAMPAIGN.demoDate;
      const tomorrow = addDaysKey(today, 1);
      const tasks = state.tasksByDate[today] ?? [];
      const task = tasks.find(item => item.id === action.taskId);
      if (!task || task.completed || state.dayModes[tomorrow] === 'break') return state;
      return {
        ...state,
        interactions: { ...state.interactions, movedTask: true },
        tasksByDate: {
          ...state.tasksByDate,
          [today]: tasks.filter(item => item.id !== task.id),
          [tomorrow]: [...(state.tasksByDate[tomorrow] ?? []), task],
        },
      };
    }

    case 'PERMISSION':
      return { ...state, permissions: { ...state.permissions, [action.key]: !state.permissions[action.key] } };

    case 'IMPORT_CALENDARS': {
      if (!state.permissions.calendar || state.dayModes[CAMPAIGN.demoDate] === 'break') return state;
      const tasks = state.tasksByDate[CAMPAIGN.demoDate] ?? [];
      const titles: Record<string, string> = { personal: 'Dentist appointment', work: 'Team standup', study: 'Study group' };
      const added = action.ids.filter(id => !tasks.some(task => task.id === 'calendar-' + id)).map(id => ({
        id: 'calendar-' + id, title: titles[id], priority: 'normal' as const, completed: false, isCalendarEvent: true,
      }));
      return {
        ...state,
        calendars: action.ids,
        interactions: { ...state.interactions, importedEvent: state.interactions.importedEvent || added.length > 0 },
        tasksByDate: { ...state.tasksByDate, [CAMPAIGN.demoDate]: [...tasks, ...added] },
      };
    }

    case 'SET_WAKE_ALARMS': {
      if (!state.permissions.notifications || !state.permissions.exact || !state.permissions.screen) return state;
      const wakeAlarms = { ...state.wakeAlarms };
      const tasksByDate = { ...state.tasksByDate };
      if (action.dates.some(date => wakeAlarms[date + 'T' + action.time])) return state;
      for (const date of action.dates) {
        if (state.dayModes[date] === 'break') continue;
        const key = date + 'T' + action.time;
        const task: DemoTask = {
          id: 'wake-' + key, title: `Wake Up · ${action.timeLabel}`, priority: action.priority,
          completed: false, isAlarmTask: true,
        };
        tasksByDate[date] = [...(tasksByDate[date] ?? []), task];
        wakeAlarms[key] = { time: action.time, taskId: task.id, priority: action.priority };
      }
      return { ...state, wakeAlarms, tasksByDate };
    }

    case 'CANCEL_WAKE_ALARM': {
      const alarm = state.wakeAlarms[action.key];
      if (!alarm) return state;
      const date = action.key.slice(0, 10);
      const wakeAlarms = { ...state.wakeAlarms };
      delete wakeAlarms[action.key];
      return {
        ...state, wakeAlarms,
        tasksByDate: {
          ...state.tasksByDate,
          [date]: (state.tasksByDate[date] ?? []).filter(task => task.id !== alarm.taskId || task.completed),
        },
      };
    }

    case 'TOGGLE_WIDGET_PRIVACY':
      return {
        ...state,
        widgetPrivate: !state.widgetPrivate,
        interactions: { ...state.interactions, hidWidgetTitles: state.interactions.hidWidgetTitles || !state.widgetPrivate },
      };

    case 'RESET_DEMO':
      return {
        ...createInitialState(state.resolutionId),
        demoTheme: state.demoTheme,
      };

    default:
      return state;
  }
}

export function calcDayStats(tasks: DemoTask[], mode: DayMode) {
  if (mode === 'break' || tasks.length === 0) {
    return {
      totalCount: 0,
      completedCount: 0,
      totalWeight: 0,
      completedWeight: 0,
      progress: 0,
      pct: 0,
    };
  }
  let totalWeight = 0;
  let completedWeight = 0;
  let completedCount = 0;

  for (const task of tasks) {
    const w = PRIORITY_WEIGHTS[task.priority];
    totalWeight += w;
    if (task.completed) {
      completedWeight += w;
      completedCount += 1;
    }
  }

  const progress = totalWeight > 0 ? completedWeight / totalWeight : 0;
  return {
    totalCount: tasks.length,
    completedCount,
    totalWeight,
    completedWeight,
    progress,
    pct: Math.round(progress * 100),
  };
}

interface DemoContextValue {
  state: DemoState;
  dispatch: React.Dispatch<Action>;
  selectedResolution: ReturnType<typeof makeResolutionOption>;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({
  children,
  initialResolutionId = 'read',
}: {
  children: React.ReactNode;
  initialResolutionId?: ResolutionId;
}) {
  const { theme: webTheme } = useWebTheme();
  const [state, dispatch] = useReducer(demoReducer, initialResolutionId, (id) => ({
    ...createInitialState(id),
    demoTheme: webTheme,
  }));

  useEffect(() => {
    dispatch({ type: 'SET_RESOLUTION', resolutionId: initialResolutionId });
  }, [initialResolutionId]);

  useEffect(() => {
    dispatch({ type: 'SET_DEMO_THEME', theme: webTheme, syncOnly: true });
  }, [webTheme]);

  const selectedResolution = useMemo(
    () => makeResolutionOption(state.resolutionId),
    [state.resolutionId]
  );

  const value = useMemo(
    () => ({ state, dispatch, selectedResolution }),
    [state, selectedResolution]
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error('useDemo must be used inside DemoProvider');
  return ctx;
}
