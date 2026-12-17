import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Text,
  AppState,
  Alert,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { TasksRepository } from '@/database/tasksRepository';
import { DayProgress, YearStats, TaskPriority, WakeAlarm } from '@/types';
import { YearHeader } from '@/components/YearHeader';
import { YearGrid } from '@/components/YearGrid';
import { DayDetailModal } from '@/components/DayDetailModal';
import { StretchTaskModal } from '@/components/StretchTaskModal';
import { TaskEditorModal, TaskRepeatOption } from '@/components/TaskEditorModal';
import { WakeAlarmModal } from '@/components/WakeAlarmModal';
import { WakeChallengeOverlay } from '@/components/WakeChallengeOverlay';
import { syncTodayWidget } from '@/widgets/widgetManager';
import { DayfuleMenu } from '@/components/DayfuleMenu';
import { listenForDailyReview, reconcileReminder, reminderSupported } from '@/utils/dailyReminder';
import {
  computeAlarmTriggerMillis,
  consumePendingNativeStop,
  getActiveNativeRingingAlarm,
  isNativeWakeAlarmAvailable,
  listenForNativeAlarmEvents,
  listenForWakeAlarmNotifications,
  reconcileSystemAlarms,
  startAlarmSoundAndVibration,
  stopAlarmSoundAndVibration,
} from '@/utils/wakeAlarmManager';
import {
  addDaysToDateKey,
  generateYearDays,
  calculateYearStats,
  getDateRangeWithWeekdays,
  getTodayKey,
} from '@/utils/dateUtils';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function IndexScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const repo = useMemo(() => new TasksRepository(db), [db]);

  const currentActualYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentActualYear);
  const [aggregations, setAggregations] = useState<
    Record<string, { total: number; completed: number; weightedTotal?: number; weightedCompleted?: number }>
  >({});
  const [breakDays, setBreakDays] = useState<Set<string>>(new Set());
  const [examDays, setExamDays] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<boolean>(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [todayKey, setTodayKey] = useState(getTodayKey);
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const [archiveYears, setArchiveYears] = useState<number[]>([]);
  const [reminderEnabled, setReminderEnabled] = useState(false);

  // Selected day for modal
  const [selectedDay, setSelectedDay] = useState<DayProgress | null>(null);
  const [isDayModalVisible, setIsDayModalVisible] = useState<boolean>(false);
  const [isStretchModalVisible, setIsStretchModalVisible] = useState<boolean>(false);
  const [plannerInitialTab, setPlannerInitialTab] = useState<'create' | 'manage'>('create');
  const [quickAddTodayVisible, setQuickAddTodayVisible] = useState<boolean>(false);
  const [isWakeAlarmModalVisible, setIsWakeAlarmModalVisible] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [wakeChallenge, setWakeChallenge] = useState<{
    visible: boolean;
    stage: 'ringing' | 'challenge' | 'expired' | 'awake';
    alarm: WakeAlarm | null;
    error?: string;
  }>({
    visible: false,
    stage: 'ringing',
    alarm: null,
  });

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
      await syncTodayWidget(privateWidget ? todayTasks.map((task) => ({ ...task, title: 'Task' })) : todayTasks, isBreak, isExam);
    } catch (err) {
      console.warn('Widget update error', err);
    }
  }, [repo]);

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
      setReminderEnabled(eveningSetting === 'on' || morningSetting === 'on');
      await refreshTodayWidget();
    } catch (err) {
      console.error('Failed to load year data', err);
    } finally {
      setLoading(false);
    }
  }, [repo, selectedYear, refreshTodayWidget]);

  useEffect(() => {
    loadYearData();
  }, [loadYearData]);

  const openAlarmRinging = useCallback((alarm: WakeAlarm) => {
    void startAlarmSoundAndVibration(alarm.id, `Wake Up · ${alarm.time_hm}`);
    setWakeChallenge({ visible: true, stage: 'ringing', alarm });
  }, []);

  const syncWakeAlarmsAndChallenges = useCallback(async () => {
    try {
      const pendingNative = await consumePendingNativeStop();
      if (pendingNative) {
        const started = await repo.startAlarmChallenge(
          pendingNative.alarmId,
          new Date(pendingNative.stoppedAtMillis).toISOString()
        );
        if (started) {
          setWakeChallenge({
            visible: true,
            stage: started.status === 'missed' ? 'expired' : 'challenge',
            alarm: started,
          });
        }
      } else {
        const activeRing = await getActiveNativeRingingAlarm();
        if (activeRing) {
          const alarm = (await repo.getWakeAlarmById(activeRing.alarmId)) ?? {
            id: activeRing.alarmId,
            date_str: getTodayKey(),
            time_hm: `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`,
            status: 'ringing',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          setWakeChallenge({ visible: true, stage: 'ringing', alarm });
        } else {
          const activeChallenge = await repo.getPendingChallengeAlarm();
          if (activeChallenge) {
            setWakeChallenge((prev) =>
              prev.visible && prev.alarm?.id === activeChallenge.id
                ? prev
                : { visible: true, stage: 'challenge', alarm: activeChallenge }
            );
          }
        }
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
      void syncWakeAlarmsAndChallenges();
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
            openAlarmRinging(alarm);
          }
        })
      : undefined;
    const stopNativeEvents = listenForNativeAlarmEvents(
      async (alarmId) => {
        const alarm = await repo.getWakeAlarmById(alarmId);
        if (alarm) {
          setWakeChallenge({ visible: true, stage: 'ringing', alarm });
        }
      },
      async (alarmId, stoppedAtMillis) => {
        await consumePendingNativeStop();
        const started = await repo.startAlarmChallenge(
          alarmId,
          new Date(stoppedAtMillis).toISOString()
        );
        if (started) {
          setWakeChallenge({
            visible: true,
            stage: started.status === 'missed' ? 'expired' : 'challenge',
            alarm: started,
          });
        }
      }
    );
    return () => {
      foreground.remove();
      stop?.();
      stopWakeListener?.();
      stopNativeEvents();
    };
  }, [repo, refreshTodayWidget, syncWakeAlarmsAndChallenges, openAlarmRinging]);

  // Foreground fallback timer for Expo Go / non-native testing while app stays open
  useEffect(() => {
    if (isNativeWakeAlarmAvailable()) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const scheduleForegroundCheck = async () => {
      const todayAlarm = await repo.getWakeAlarmByDate(todayKey);
      if (cancelled || !todayAlarm || todayAlarm.status !== 'scheduled') return;
      const delay = computeAlarmTriggerMillis(todayAlarm.date_str, todayAlarm.time_hm) - Date.now();
      if (delay > 0 && delay <= 24 * 60 * 60 * 1000) {
        timer = setTimeout(() => {
          if (!cancelled) openAlarmRinging(todayAlarm);
        }, delay);
      } else if (delay <= 0 && delay > -10 * 60 * 1000) {
        openAlarmRinging(todayAlarm);
      }
    };

    void scheduleForegroundCheck();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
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
    if (year !== selectedYear) { setSelectedYear(year); return; }
    if (loading) return;
    const day = days.find((entry) => entry.date_str === pendingDate);
    if (day) { setSelectedDay(day); setIsDayModalVisible(true); }
    setPendingDate(null);
  }, [pendingDate, selectedYear, days, loading]);

  useEffect(() => {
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

  // Toggle bottom dock squeeze/expand
  const handleToggleDock = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setDockCollapsed((prev) => !prev);
  };

  // Jump to today
  const handleJumpToToday = () => {
    setPendingDate(getTodayKey());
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
      if (data.repeat && data.repeat !== 'single') {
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
      {/* Year Header & Stats */}
      <YearHeader
        onOpenMenu={() => setMenuOpen(true)}
        year={selectedYear}
        stats={stats}
        onPrevYear={() => setSelectedYear((y) => y - 1)}
        onNextYear={() => setSelectedYear((y) => y + 1)}
        archived={archived}
        reminderEnabled={reminderEnabled}
        todayDay={todayDay}
        onPressToday={handleJumpToToday}
        onQuickAddToday={() => setQuickAddTodayVisible(true)}
      />
      {menuOpen && (
        <DayfuleMenu
          repo={repo}
          year={selectedYear}
          archived={archived}
          close={() => setMenuOpen(false)}
          onChange={() => void loadYearData()}
          onOpenNewPlan={() => {
            setPlannerInitialTab('create');
            setIsStretchModalVisible(true);
          }}
        />
      )}

      {/* Grid or Loader */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0A84FF" />
        </View>
      ) : (
        <YearGrid
          days={days}
          onDayPress={handleDayPress}
        />
      )}

      {/* Floating Action Buttons: Plan, Today, Alarm Clock + thin blue side-pull toggle */}
      <View style={styles.floatingActionsRow}>
        {!dockCollapsed && (
          <>
            <TouchableOpacity
              style={[styles.floatingStretchBtn, { backgroundColor: '#10B981' }]}
              activeOpacity={0.85}
              onPress={() => {
                setPlannerInitialTab('create');
                setIsStretchModalVisible(true);
              }}
            >
              <MaterialCommunityIcons name="calendar-range" size={17} color="#FFFFFF" />
              <Text style={styles.floatingBtnText}>Plan</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.floatingTodayBtn, { backgroundColor: '#0A84FF' }]}
              activeOpacity={0.85}
              onPress={handleJumpToToday}
            >
              <MaterialCommunityIcons name="target" size={17} color="#FFFFFF" />
              <Text style={styles.floatingBtnText}>Today</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.floatingAlarmBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.surfaceBorder,
                },
              ]}
              activeOpacity={0.85}
              onPress={() => setIsWakeAlarmModalVisible(true)}
              accessibilityLabel="Wake Up Alarm"
            >
              <MaterialCommunityIcons name="alarm" size={20} color={colors.text} />
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity
          onPress={handleToggleDock}
          activeOpacity={0.8}
          accessibilityLabel={dockCollapsed ? 'Show bottom actions' : 'Shrink bottom actions'}
          style={[
            styles.sidePullBtn,
            {
              backgroundColor: colors.surface,
              borderColor: '#0A84FF55',
            },
          ]}
        >
          <MaterialCommunityIcons
            name={dockCollapsed ? 'chevron-left' : 'chevron-right'}
            size={15}
            color="#0A84FF"
          />
          <View style={styles.sidePullLine} />
        </TouchableOpacity>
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
        visible={quickAddTodayVisible}
        dateStr={todayKey}
        onSave={(data) => void handleQuickAddTodaySave(data)}
        onClose={() => setQuickAddTodayVisible(false)}
      />

      {/* Multi-Day Plan / Manager Modal */}
      <StretchTaskModal
        repo={repo}
        archiveYears={archiveYears}
        breakDays={breakDays}
        visible={isStretchModalVisible}
        initialTab={plannerInitialTab}
        onSave={handleSaveStretchTask}
        onPlansChanged={() => void loadYearData()}
        onClose={() => setIsStretchModalVisible(false)}
      />

      {/* Wake Up Alarm Modal */}
      <WakeAlarmModal
        visible={isWakeAlarmModalVisible}
        repo={repo}
        breakDays={breakDays}
        onAlarmsChanged={() => void loadYearData()}
        onTriggerTestAlarm={(alarm) => openAlarmRinging(alarm)}
        onClose={() => setIsWakeAlarmModalVisible(false)}
      />

      {/* Wake Up Ringing & 10-Min 5-Digit Math Challenge Overlay */}
      <WakeChallengeOverlay
        visible={wakeChallenge.visible}
        stage={wakeChallenge.stage}
        alarm={wakeChallenge.alarm}
        errorText={wakeChallenge.error}
        onTurnOffRinging={async () => {
          await stopAlarmSoundAndVibration();
          await consumePendingNativeStop();
          const current = wakeChallenge.alarm;
          if (!current) return;
          const started = await repo.startAlarmChallenge(current.id);
          if (started) {
            setWakeChallenge({
              visible: true,
              stage: started.status === 'missed' ? 'expired' : 'challenge',
              alarm: started,
            });
          } else {
            setWakeChallenge({ visible: false, stage: 'ringing', alarm: null });
          }
        }}
        onSubmitAnswer={async (answer) => {
          const current = wakeChallenge.alarm;
          if (!current) return;
          setWakeChallenge((prev) => ({ ...prev, error: undefined }));
          const result = await repo.submitAlarmChallenge(current.id, answer);
          if (result.expired) {
            setWakeChallenge({
              visible: true,
              stage: 'expired',
              alarm: result.alarm ?? current,
            });
            await loadYearData();
            return;
          }
          if (!result.ok) {
            setWakeChallenge((prev) => ({
              ...prev,
              alarm: result.alarm ?? prev.alarm,
              error: 'Incorrect sum — check both 5-digit numbers and try again.',
            }));
            return;
          }
          setWakeChallenge({
            visible: true,
            stage: 'awake',
            alarm: result.alarm ?? current,
          });
          await loadYearData();
        }}
        onExpireElapsed={async () => {
          const current = wakeChallenge.alarm;
          if (!current) return;
          await repo.markExpiredAlarmChallenges();
          const updated = await repo.getWakeAlarmById(current.id);
          setWakeChallenge({
            visible: true,
            stage: 'expired',
            alarm: updated ?? current,
          });
          await loadYearData();
        }}
        onDismiss={() => {
          void stopAlarmSoundAndVibration();
          setWakeChallenge({ visible: false, stage: 'ringing', alarm: null });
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
  floatingActionsRow: {
    position: 'absolute',
    bottom: 24,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sidePullBtn: {
    height: 38,
    paddingLeft: 5,
    paddingRight: 4,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    borderWidth: 1,
    borderRightWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    shadowColor: '#000000',
    shadowOffset: { width: -1, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 5,
  },
  sidePullLine: {
    width: 2,
    height: 20,
    borderRadius: 1,
    backgroundColor: '#0A84FF',
  },
  floatingAlarmBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 6,
  },
  floatingStretchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.24,
    shadowRadius: 6,
    elevation: 6,
  },
  floatingTodayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#0A84FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  floatingBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.4,
  },
});
