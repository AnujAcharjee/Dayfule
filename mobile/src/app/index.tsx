import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Text,
  AppState,
  Alert,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { TasksRepository } from '@/database/tasksRepository';
import { DayProgress, YearStats, Task, TaskPriority, WakeAlarm } from '@/types';
import { TodayPanel } from '@/components/TodayPanel';
import { YearHeader } from '@/components/YearHeader';
import { YearGrid } from '@/components/YearGrid';
import { DayDetailModal } from '@/components/DayDetailModal';
import { PlanPage } from '@/components/PlanPage';
import { TaskEditorModal, TaskRepeatOption } from '@/components/TaskEditorModal';
import { AlarmPage } from '@/components/AlarmPage';
import { WakeAlarmRinging } from '@/components/WakeAlarmRinging';
import { AppBlockPage } from '@/components/AppBlockPage';
import { syncTodayWidget } from '@/widgets/widgetManager';
import { AppWalkthrough } from '@/components/AppWalkthrough';
import { importTodayCalendar } from '@/utils/deviceCalendar';
import { DayfuleMenu } from '@/components/DayfuleMenu';
import { listenForDailyReview, reconcileReminder, reminderSupported, reminderAccessGranted } from '@/utils/dailyReminder';
import {
  consumePendingNativeStop,
  getActiveNativeRingingAlarm,
  isNativeWakeAlarmAvailable,
  listenForNativeAlarmEvents,
  listenForWakeAlarmNotifications,
  alarmAccessGranted,
  reconcileSystemAlarms,
  startAlarmSoundAndVibration,
  stopAlarmSoundAndVibration,
} from '@/utils/wakeAlarmManager';
import {
  addDaysToDateKey,
  computeAlarmTriggerMillis,
  generateYearDays,
  calculateYearStats,
  getDateRangeWithWeekdays,
  getTodayKey,
} from '@/utils/dateUtils';

export default function IndexScreen() {
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();
  const db = useSQLiteContext();
  const repo = useMemo(() => new TasksRepository(db), [db]);

  const currentActualYear = new Date().getFullYear();
  const [calendarYear, setSelectedYear] = useState<number>(currentActualYear);
  const [aggregations, setAggregations] = useState<
    Record<string, { total: number; completed: number; weightedTotal?: number; weightedCompleted?: number }>
  >({});
  const [breakDays, setBreakDays] = useState<Set<string>>(new Set());
  const [examDays, setExamDays] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<boolean>(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [todayKey, setTodayKey] = useState(getTodayKey);
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const [archiveYears, setArchiveYears] = useState<number[]>([]);
  const [reminderEnabled, setReminderEnabled] = useState(false);

  // Selected day for modal
  const [selectedDay, setSelectedDay] = useState<DayProgress | null>(null);
  const [isDayModalVisible, setIsDayModalVisible] = useState<boolean>(false);
  const [editingToday, setEditingToday] = useState<Task>();
  const [quickAddTodayVisible, setQuickAddTodayVisible] = useState<boolean>(false);
  const router = useRouter();
  const { page } = useLocalSearchParams<{ page?: string }>();
  const calendarOpen = page === 'calendar';
  const selectedYear = calendarOpen ? calendarYear : Number(todayKey.slice(0, 4));
  const [ringingAlarm, setRingingAlarm] = useState<WakeAlarm | null>(null);

  // Sync Today's tasks to the home screen widget
  const refreshTodayWidget = useCallback(async () => {
    try {
      const todayKey = getTodayKey();
      const [todayTasks, isBreak, isExam] = await Promise.all([
        repo.getTasksByDate(todayKey),
        repo.isBreakDay(todayKey),
        repo.isExamDay(todayKey),
      ]);
      const privateWidget = await repo.getSetting('privateWidget') === 'on';
      const widgetTasks = todayTasks.map((task) => ({
        ...task,
        title: privateWidget ? 'Task' : task.is_calendar_import ? 'Calendar event' : task.title,
      }));
      await syncTodayWidget(widgetTasks, isBreak, isExam, mode);
    } catch (err) {
      console.warn('Widget update error', err);
    }
  }, [repo, mode]);

  // Load data for the selected year
  const loadYearData = useCallback(async () => {
    setLoading(true);
    try {
      const [aggs, breaks, exams, archives, eveningSetting, morningSetting] = await Promise.all([
        repo.getYearAggregations(selectedYear),
        repo.getYearBreakDays(selectedYear),
        repo.getYearExamDays(selectedYear),
        repo.getArchivedYears(),
        repo.getSetting('dailyReminder'),
        repo.getSetting('dailyMorningReminder'),
      ]);
      setAggregations(aggs);
      setBreakDays(breaks);
      setExamDays(exams);
      setArchived(archives.some(({ year }) => year === selectedYear));
      setArchiveYears(archives.map(({ year }) => year));
      setReminderEnabled((eveningSetting === 'on' || morningSetting === 'on') && await reminderAccessGranted().catch(() => false));
      await refreshTodayWidget();
    } catch (err) {
      console.error('Failed to load year data', err);
    } finally {
      setLoading(false);
    }
  }, [repo, selectedYear, refreshTodayWidget]);

  useEffect(() => {
    let active = true;
    void repo.getSetting('walkthroughSeen').then((seen) => {
      if (active && seen !== 'on') setWalkthroughOpen(true);
    }).catch(() => {});
    return () => { active = false; };
  }, [repo]);

  useEffect(() => {
    let active = true;
    let midnightTimer: ReturnType<typeof setTimeout>;
    const refresh = async (initial: boolean) => {
      const added = await importTodayCalendar(repo).catch(() => 0);
      if (active && (initial || added > 0)) await loadYearData();
    };
    const scheduleMidnight = () => {
      clearTimeout(midnightTimer);
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      midnightTimer = setTimeout(() => {
        setTodayKey(getTodayKey());
        void refresh(true);
        scheduleMidnight();
      }, Math.max(1, midnight.getTime() - Date.now()));
    };
    void refresh(true);
    scheduleMidnight();
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refresh(true);
        scheduleMidnight();
      }
    });
    return () => {
      active = false;
      clearTimeout(midnightTimer);
      foreground.remove();
    };
  }, [repo, loadYearData]);

  const openAlarmRinging = useCallback(async (alarm: WakeAlarm) => {
    if (!await alarmAccessGranted().catch(() => false)) return;
    void startAlarmSoundAndVibration(alarm.id, `Wake Up · ${alarm.time_hm}`);
    setRingingAlarm(alarm);
  }, []);

  const syncWakeAlarms = useCallback(async () => {
    try {
      const pendingNative = await consumePendingNativeStop();
      if (pendingNative) await repo.dismissWakeAlarm(pendingNative.alarmId);
      const activeRing = await getActiveNativeRingingAlarm();
      if (activeRing) {
        setRingingAlarm(await repo.getWakeAlarmById(activeRing.alarmId));
      } else if (pendingNative) {
        setRingingAlarm((current) => current?.id === pendingNative.alarmId ? null : current);
      }

      const upcoming = await repo.getWakeAlarms(getTodayKey());
      await reconcileSystemAlarms(upcoming);
    } catch (err) {
      console.warn('Wake alarm sync error', err);
    }
  }, [repo]);

  useEffect(() => {
    const refresh = () => {
      setTodayKey(getTodayKey());
      void refreshTodayWidget();
      void syncWakeAlarms();
      if (reminderSupported) {
        void Promise.all([
          repo.getSetting('dailyReminder').then((s) => reconcileReminder(s === 'on', 'evening')),
          repo.getSetting('dailyMorningReminder').then((s) => reconcileReminder(s === 'on', 'morning')),
        ]).catch(() => {});
      }
    };
    refresh();
    const foreground = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    const stop = reminderSupported ? listenForDailyReview(setPendingDate) : undefined;
    const stopWakeListener = reminderSupported
      ? listenForWakeAlarmNotifications(async (alarmId) => {
          const alarm = await repo.getWakeAlarmById(alarmId);
          if (alarm && alarm.status === 'scheduled') {
            void openAlarmRinging(alarm);
          }
        })
      : undefined;
    const stopNativeEvents = listenForNativeAlarmEvents(
      async (alarmId) => {
        const alarm = await repo.getWakeAlarmById(alarmId);
        if (alarm) {
          setRingingAlarm(alarm);
        }
      },
      async (alarmId) => {
        await consumePendingNativeStop();
        await repo.dismissWakeAlarm(alarmId);
        setRingingAlarm((current) => current?.id === alarmId ? null : current);
      }
    );
    return () => {
      foreground.remove();
      stop?.();
      stopWakeListener?.();
      stopNativeEvents();
    };
  }, [repo, refreshTodayWidget, syncWakeAlarms, openAlarmRinging]);

  // Foreground fallback timer for Expo Go / non-native testing while app stays open
  useEffect(() => {
    if (isNativeWakeAlarmAvailable()) return;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const scheduleForegroundCheck = async () => {
      const alarms = await repo.getWakeAlarmsByDate(todayKey);
      if (cancelled) return;
      for (const alarm of alarms) {
        if (alarm.status !== 'scheduled') continue;
        const delay = computeAlarmTriggerMillis(alarm.date_str, alarm.time_hm) - Date.now();
        if (delay > 0) {
          timers.push(setTimeout(() => {
            if (!cancelled) void openAlarmRinging(alarm);
          }, delay));
        } else if (delay > -10 * 60 * 1000) {
          void openAlarmRinging(alarm);
        }
      }
    };

    void scheduleForegroundCheck();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [repo, todayKey, aggregations, openAlarmRinging]);

  useEffect(() => {
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => { setTodayKey(getTodayKey()); void refreshTodayWidget(); }, midnight.getTime() - Date.now() + 100);
    return () => clearTimeout(timer);
  }, [todayKey, refreshTodayWidget]);

  // Generate 365/366 day progress items - auto-freezes past days at end of day
  const days = useMemo(() => {
    return generateYearDays(selectedYear, aggregations, breakDays, examDays).map((day) => ({
      ...day, isToday: day.date_str === todayKey, isFrozen: day.isFrozen || archived,
    }));
  }, [selectedYear, aggregations, breakDays, examDays, todayKey, archived]);

  useEffect(() => {
    if (!pendingDate) return;
    const year = Number(pendingDate.slice(0, 4));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Switch to the year requested by a notification before opening its day.
    if (year !== selectedYear) { router.setParams({ page: 'calendar' }); setSelectedYear(year); return; }
    if (loading) return;
    const day = days.find((entry) => entry.date_str === pendingDate);
    if (day) { setSelectedDay(day); setIsDayModalVisible(true); }
    setPendingDate(null);
  }, [pendingDate, selectedYear, days, loading, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Refresh the open day after the calendar loads its SQLite data.
    setSelectedDay((day) => day ? days.find((entry) => entry.date_str === day.date_str) ?? day : null);
  }, [days]);

  // Compute Year stats
  const stats: YearStats = useMemo(() => {
    return calculateYearStats(selectedYear, days);
  }, [selectedYear, days]);

  const todayDay = useMemo(() => {
    if (selectedYear !== Number(todayKey.slice(0, 4))) return null;
    return days.find((entry) => entry.date_str === todayKey) ?? null;
  }, [days, selectedYear, todayKey]);

  // Handle Day tap
  const handleDayPress = (day: DayProgress) => {
    setSelectedDay(day);
    setIsDayModalVisible(true);
  };

  // Re-fetch when day is updated in modal
  const handleDayUpdated = async () => {
    try {
      const [aggs, breaks, exams] = await Promise.all([
        repo.getYearAggregations(selectedYear),
        repo.getYearBreakDays(selectedYear),
        repo.getYearExamDays(selectedYear),
      ]);
      setAggregations(aggs);
      setBreakDays(breaks);
      setExamDays(exams);
      await refreshTodayWidget();

      // Also update selectedDay reference
      if (selectedDay) {
        const todayAgg = aggs[selectedDay.date_str] || { total: 0, completed: 0 };
        const totalTasks = todayAgg.total;
        const completedTasks = todayAgg.completed;
        const progress = totalTasks > 0 ? completedTasks / totalTasks : 0;
        const isBreak = breaks.has(selectedDay.date_str);
        const isExam = exams.has(selectedDay.date_str);
        setSelectedDay((prev) =>
          prev
            ? {
                ...prev,
                totalTasks,
                completedTasks,
                progress,
                isBreakDay: isBreak,
                isExamDay: isExam,
              }
            : null
        );
      }
    } catch (err) {
      console.error('Update day error', err);
    }
  };

  const handleJumpToToday = () => {
    router.setParams({ page: 'today' });
    setSelectedYear(Number(todayKey.slice(0, 4)));
  };

  // Save stretch / multi-day task plan
  const handleSaveStretchTask = async (data: {
    date_strings: string[];
    title: string;
    notes?: string;
    priority: TaskPriority;
    weekdays: number[];
  }) => {
    await repo.createPlanWithTasks(data);
    await loadYearData();
  };

  // Quick-add task (or 1-week plan) directly for Today
  const handleQuickAddTodaySave = async (data: {
    title: string;
    notes?: string;
    priority: TaskPriority;
    repeat?: TaskRepeatOption;
  }) => {
    try {
      const today = getTodayKey();
      if (editingToday) {
        await repo.updateTask(editingToday.id, { ...data, notes: data.notes ?? null });
        setEditingToday(undefined);
      } else if (data.repeat && data.repeat !== 'single') {
        const weekdays = data.repeat === 'weekdays' ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
        const endDate = addDaysToDateKey(today, 6);
        const targetDates = getDateRangeWithWeekdays(today, endDate, weekdays).filter(
          (date) => date >= today && !archiveYears.includes(Number(date.slice(0, 4)))
        );
        await repo.createPlanWithTasks({
          date_strings: targetDates,
          title: data.title,
          notes: data.notes,
          priority: data.priority,
          weekdays,
        });
      } else {
        await repo.createTask({
          date_str: today,
          title: data.title,
          notes: data.notes,
          priority: data.priority,
        });
      }
      setQuickAddTodayVisible(false);
      await loadYearData();
    } catch (err) {
      Alert.alert('Could not save task', err instanceof Error ? err.message : 'Try again.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {calendarOpen ? (
        <YearHeader
          onOpenMenu={() => setMenuOpen(true)}
          year={selectedYear}
          stats={stats}
          onPrevYear={() => setSelectedYear(y => y - 1)}
          onNextYear={() => setSelectedYear(y => y + 1)}
          archived={archived}
          reminderEnabled={reminderEnabled}
        />
      ) : page === 'plan' ? (
        <PlanPage onMenu={() => setMenuOpen(true)} repo={repo} archiveYears={archiveYears} breakDays={breakDays}
          onSave={handleSaveStretchTask} onPlansChanged={() => void loadYearData()} />
      ) : page === 'alarm' ? (
        <AlarmPage onMenu={() => setMenuOpen(true)} repo={repo} breakDays={breakDays} onAlarmsChanged={() => void loadYearData()} />
      ) : page === 'block' && Platform.OS === 'android' ? (
        <AppBlockPage onMenu={() => setMenuOpen(true)} />
      ) : (
        <TodayPanel
          key={todayKey}
          repo={repo}
          date={todayKey}
          rest={!!todayDay?.isBreakDay}
          frozen={archived || !!todayDay?.isBreakDay}
          revision={aggregations}
          onChanged={handleDayUpdated}
          onAdd={() => setQuickAddTodayVisible(true)}
          onEdit={task => { setEditingToday(task); setQuickAddTodayVisible(true); }}
          onMenu={() => setMenuOpen(true)}
        />
      )}
      {menuOpen && (
        <DayfuleMenu
          repo={repo}
          year={selectedYear}
          archived={archived}
          close={() => setMenuOpen(false)}
          onChange={() => void loadYearData()}
          onOpenWalkthrough={() => {
            setMenuOpen(false);
            setWalkthroughOpen(true);
          }}
        />
      )}

      {walkthroughOpen && (
        <AppWalkthrough repo={repo} onChange={() => void loadYearData()} onFinish={() => {
          setWalkthroughOpen(false);
          void repo.setSetting('walkthroughSeen', 'on').catch(() => {});
        }} />
      )}

      {calendarOpen && (loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.textSecondary} />
        </View>
      ) : (
        <YearGrid days={days} onDayPress={handleDayPress} />
      ))}

      <View style={[styles.navigation, { paddingBottom: Math.max(insets.bottom, 8), borderColor: colors.surfaceBorder }]}>
        {([
          ['Today', 'checkbox-marked-circle-outline', 'today'],
          ['Calendar', 'calendar-month-outline', 'calendar'],
          ['Plan', 'calendar-range', 'plan'],
          ['Alarm', 'alarm', 'alarm'],
          ['App Block', 'cancel', 'block'],
        ] as const).map(([label, icon, target]) => {
          if (target === 'block' && Platform.OS !== 'android') return null;
          const selected = (page ?? 'today') === target;
          const onPress = target === 'today' ? handleJumpToToday : () => router.setParams({ page: target });
          const color = selected ? colors.text : colors.textSecondary;
          return (
            <TouchableOpacity key={label} style={styles.shortcut} onPress={onPress}
              accessibilityRole="button" accessibilityState={{ selected }}>
              <MaterialCommunityIcons name={icon} size={22} color={color} />
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 12, color, fontWeight: selected ? '700' : '500' }}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Day Dropdown / Sheet Modal */}
      <DayDetailModal
        day={selectedDay}
        visible={isDayModalVisible}
        onClose={() => {
          setIsDayModalVisible(false);
          setSelectedDay(null);
        }}
        onDayUpdated={handleDayUpdated}
        onOpenToday={handleJumpToToday}
        archiveYears={archiveYears}
        currentStreak={stats.currentStreak}
      />

      {/* Quick-Add Today Modal */}
      <TaskEditorModal
        initialTask={editingToday}
        visible={quickAddTodayVisible}
        dateStr={todayKey}
        onSave={(data) => void handleQuickAddTodaySave(data)}
        onClose={() => { setEditingToday(undefined); setQuickAddTodayVisible(false); }}
      />

      <WakeAlarmRinging
        alarm={ringingAlarm}
        onStop={async () => {
          if (!ringingAlarm) return;
          await stopAlarmSoundAndVibration();
          await repo.dismissWakeAlarm(ringingAlarm.id);
          setRingingAlarm((current) => current?.id === ringingAlarm.id ? null : current);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navigation: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  shortcut: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, gap: 3 },
});
