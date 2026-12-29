export type TaskPriority = 'high' | 'normal' | 'low';

export interface Task {
  id: string;
  date_str: string; // YYYY-MM-DD
  title: string;
  completed: number; // 0 or 1
  completed_at?: string | null;
  priority: TaskPriority;
  notes?: string | null;
  plan_id?: string | null;
  is_calendar_import?: number;
  is_alarm_task?: number;
  created_at: string;
  updated_at: string;
}

export interface TaskPlan {
  id: string;
  title: string;
  notes?: string | null;
  priority: TaskPriority;
  start_date: string;
  end_date: string;
  weekdays_mask: string; // Comma-separated day indices 0 (Sun) - 6 (Sat)
  created_at: string;
}

export interface PlanSummary {
  id: string;
  title: string;
  notes?: string | null;
  priority: TaskPriority;
  startDate: string;
  endDate: string;
  weekdays: number[];
  totalCount: number;
  completedCount: number;
  upcomingEditableCount: number;
  isLegacyGroup?: boolean;
  legacyDateStrings?: string[];
}

export interface DayProgress {
  date_str: string; // YYYY-MM-DD
  dayOfMonth: number;
  monthIndex: number; // 0 to 11
  year: number;
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  totalTasks: number;
  completedTasks: number;
  weightedTotal?: number;
  weightedCompleted?: number;
  progress: number; // 0.0 to 1.0
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  isFrozen: boolean;
  isBreakDay: boolean;
  isExamDay: boolean;
}

export interface YearStats {
  year: number;
  totalDays: number;
  daysPassed: number;
  activeDays: number;
  perfectDays: number;
  totalTasks: number;
  completedTasks: number;
  completionRate: number; // 0 - 100
  currentStreak: number;
  longestStreak: number;
}

export interface YearArchive {
  year: number;
  archived_at: string;
  note?: string | null;
  total_tasks?: number;
  completed_tasks?: number;
}

export type ThemeMode = 'dark' | 'light';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceHover: string;
  surfaceBorder: string;
  card: string;
  cardBorder: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  teal: string;
  violet: string;
  danger: string;
  frozenText: string;
  frozenBg: string;
  frozenBorder: string;
  rainbow: readonly [string, string, ...string[]];
}

export type WakeAlarmStatus = 'scheduled' | 'ringing' | 'challenge' | 'awake' | 'missed' | 'dismissed';

export interface WakeAlarm {
  id: string;
  date_str: string;
  priority?: TaskPriority;
  time_hm: string; // HH:MM (24-hour local)
  task_id?: string | null;
  status: WakeAlarmStatus;
  stopped_at?: string | null;
  resolved_at?: string | null;
  created_at: string;
  updated_at: string;
}
