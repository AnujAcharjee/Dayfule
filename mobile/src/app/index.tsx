import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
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
import { TaskEditorModal } from '@/components/TaskEditorModal';
import { saveTaskEdit, type TaskEdit } from '@/database/taskEditing';
import { AlarmPage } from '@/components/AlarmPage';
import { WakeAlarmRinging } from '@/components/WakeAlarmRinging';
import { FocusPage } from '@/components/FocusPage';
import { syncTodayWidget } from '@/widgets/widgetManager';
import { AppWalkthrough } from '@/components/AppWalkthrough';
import { calendarPermissionGranted, decodeCalendarSelection, deviceCalendarAvailable, importTodayCalendar } from '@/utils/deviceCalendar';
import { DayfuleMenu } from '@/components/DayfuleMenu';
import { listenForDailyReview, reconcileReminder, reminderSupported } from '@/utils/dailyReminder';
import {
  isNativeWakeAlarmAvailable,
  listenForNativeAlarmEvents,
  listenForWakeAlarmNotifications,
} from '@/utils/wakeAlarmManager';
import { finishWakeAlarm, refreshWakeAlarmState, startScheduledWakeAlarm } from '@/utils/wakeAlarmLifecycle';
import {
  computeAlarmTriggerMillis,
  generateYearDays,
  calculateYearStats,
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
  const [loadedYear, setLoadedYear] = useState<number>();
  const [failedYear, setFailedYear] = useState<number>();
  const yearRequest = useRef(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [todayKey, setTodayKey] = useState(getTodayKey);
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const [archiveYears, setArchiveYears] = useState<number[]>([]);
  const [calendarPermissionMissing, setCalendarPermissionMissing] = useState(false);

  // Selected day for modal
  const [selectedDay, setSelectedDay] = useState<DayProgress | null>(null);
  const [isDayModalVisible, setIsDayModalVisible] = useState<boolean>(false);
  const [editingToday, setEditingToday] = useState<Task>();
  const [quickAddTodayVisible, setQuickAddTodayVisible] = useState<boolean>(false);
  const router = useRouter();
  const { page } = useLocalSearchParams<{ page?: string }>();
  const calendarOpen = page === 'calendar';
  const selectedYear = calendarOpen ? calendarYear : Number(todayKey.slice(0, 4));
  const yearReady = loadedYear === selectedYear;
  const [ringingAlarm, setRingingAlarm] = useState<WakeAlarm | null>(null);

  const refreshTodayWidget = useCallback(
    () => syncTodayWidget(repo, mode),
    [repo, mode]
  );

  // Load data for the selected year
  const loadYearData = useCallback(async () => {
    const request = ++yearRequest.current;
    setFailedYear(undefined);
    try {
      const [aggs, breaks, exams, archives] = await Promise.all([
        repo.getYearAggregations(selectedYear),
        repo.getYearBreakDays(selectedYear),
        repo.getYearExamDays(selectedYear),
        repo.getArchivedYears(),
      ]);
      if (request !== yearRequest.current) return;
      setAggregations(aggs);
      setBreakDays(breaks);
      setExamDays(exams);
      setArchived(archives.some(({ year }) => year === selectedYear));
      setArchiveYears(archives.map(({ year }) => year));
      setLoadedYear(selectedYear);
    } catch (err) {
      console.error('Failed to load year data', err);
      if (request === yearRequest.current) setFailedYear(selectedYear);
      return;
    }

    await Promise.all([
      (async () => {
        const selection = deviceCalendarAvailable ? await repo.getSetting('calendarImport') : undefined;
        const missing = deviceCalendarAvailable && decodeCalendarSelection(selection).length > 0
          && await calendarPermissionGranted().catch(() => undefined) === false;
        if (request === yearRequest.current) setCalendarPermissionMissing(missing);
      })(),
      refreshTodayWidget(),
    ]).catch(err => console.error('Failed to refresh calendar or widget status', err));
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

  const openAlarmRinging = useCallback(async (alarmId: string) => {
    const alarm = await startScheduledWakeAlarm(repo, alarmId);
    if (alarm) setRingingAlarm(alarm);
  }, [repo]);

  const syncWakeAlarms = useCallback(async () => {
    try {
      const { activeAlarm, stoppedId } = await refreshWakeAlarmState(repo);
      if (activeAlarm) setRingingAlarm(activeAlarm);
      else if (stoppedId) setRingingAlarm(current => current?.id === stoppedId ? null : current);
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
      ? listenForWakeAlarmNotifications(openAlarmRinging)
      : undefined;
    const stopNativeEvents = listenForNativeAlarmEvents(
      async (alarmId) => {
        const alarm = await repo.getWakeAlarmById(alarmId);
        if (alarm) {
          setRingingAlarm(alarm);
        }
      },
      async (alarmId) => {
        await finishWakeAlarm(repo, alarmId, 'native');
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
            if (!cancelled) void openAlarmRinging(alarm.id);
          }, delay));
        } else if (delay > -10 * 60 * 1000) {
          void openAlarmRinging(alarm.id);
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
    const yearDays = yearReady
      ? generateYearDays(selectedYear, aggregations, breakDays, examDays)
      : generateYearDays(selectedYear);
    return yearDays.map((day) => ({
      ...day, isToday: day.date_str === todayKey, isFrozen: day.isFrozen || (yearReady && archived),
    }));
  }, [selectedYear, yearReady, aggregations, breakDays, examDays, todayKey, archived]);

  useEffect(() => {
    if (!pendingDate) return;
    const year = Number(pendingDate.slice(0, 4));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Switch to the year requested by a notification before opening its day.
    if (year !== selectedYear) { router.setParams({ page: 'calendar' }); setSelectedYear(year); return; }
    if (loadedYear !== selectedYear) return;
    const day = days.find((entry) => entry.date_str === pendingDate);
    if (day) { setSelectedDay(day); setIsDayModalVisible(true); }
    setPendingDate(null);
  }, [pendingDate, selectedYear, days, loadedYear, router]);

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
    const { count } = await repo.createPlanWithTasks(data);
    await loadYearData();
    return count;
  };

  // Quick-add task (or 1-week plan) directly for Today
  const handleQuickAddTodaySave = async (data: TaskEdit) => {
    try {
      await saveTaskEdit(repo, getTodayKey(), data, editingToday?.id);
      setEditingToday(undefined);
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
          progressReady={yearReady}
          onPrevYear={() => setSelectedYear(y => y - 1)}
          onNextYear={() => setSelectedYear(y => y + 1)}
          archived={yearReady && archived}
          calendarPermissionMissing={calendarPermissionMissing}
        />
      ) : page === 'plan' ? (
        <PlanPage onMenu={() => setMenuOpen(true)} repo={repo} archiveYears={archiveYears} breakDays={breakDays}
          onSave={handleSaveStretchTask} onPlansChanged={() => void loadYearData()} />
      ) : page === 'alarm' ? (
        <AlarmPage onMenu={() => setMenuOpen(true)} repo={repo} breakDays={breakDays} onAlarmsChanged={() => void loadYearData()} />
      ) : page === 'focus' && Platform.OS === 'android' ? (
        <FocusPage onMenu={() => setMenuOpen(true)} />
      ) : (
        <TodayPanel
          key={todayKey}
          repo={repo}
          date={todayKey}
          rest={!!todayDay?.isBreakDay}
          frozen={archived || !!todayDay?.isBreakDay}
          revision={aggregations}
          calendarPermissionMissing={calendarPermissionMissing}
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

      {calendarOpen && (
        <>
          {!yearReady && failedYear === selectedYear && (
            <TouchableOpacity style={styles.calendarRetry} accessibilityRole="button" onPress={() => void loadYearData()}>
              <Text style={{ color: colors.text }}>Couldn’t load calendar progress. Tap to retry.</Text>
            </TouchableOpacity>
          )}
          <YearGrid key={selectedYear} days={days} progressReady={yearReady} onDayPress={handleDayPress} />
        </>
      )}

      <View style={[styles.navigation, { paddingBottom: Math.max(insets.bottom, 8), borderColor: colors.surfaceBorder }]}>
        {([
          ['Today', 'checkbox-marked-circle-outline', 'today'],
          ['Calendar', 'calendar-month-outline', 'calendar'],
          ['Plan', 'calendar-range', 'plan'],
          ['Alarm', 'alarm', 'alarm'],
          ['Focus', 'target', 'focus'],
        ] as const).map(([label, icon, target]) => {
          if (target === 'focus' && Platform.OS !== 'android') return null;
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
          await finishWakeAlarm(repo, ringingAlarm.id, 'app');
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
  calendarRetry: { paddingHorizontal: 16, paddingBottom: 8 },
  navigation: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  shortcut: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, gap: 3 },
});
