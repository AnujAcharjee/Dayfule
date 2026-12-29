import { FIRE_RING } from '@/utils/colors';
 import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
  Alert,
  AccessibilityInfo,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { useSQLiteContext } from 'expo-sqlite';
import { DayProgress, Task, TaskPriority } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import { TasksRepository } from '@/database/tasksRepository';
import { TaskItem } from './TaskItem';
import { TaskEditorModal, TaskRepeatOption } from './TaskEditorModal';
import { RainbowCelebration } from './RainbowCelebration';
import {
  addDaysToDateKey,
  formatFullDate,
  getDateRangeWithWeekdays,
  getTodayKey,
} from '@/utils/dateUtils';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface DayDetailModalProps {
  day: DayProgress | null;
  visible: boolean;
  onClose: () => void;
  onDayUpdated: () => void;
  onOpenToday: () => void;
  archiveYears?: number[];
  currentStreak?: number;
}

export const DayDetailModal: React.FC<DayDetailModalProps> = ({
  day,
  visible,
  onClose,
  onDayUpdated,
  onOpenToday,
  archiveYears = [],
  currentStreak = 0,
}) => {
  const { colors, button, mode } = useTheme();
  const db = useSQLiteContext();
  const repo = useMemo(() => new TasksRepository(db), [db]);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [deletedTask, setDeletedTask] = useState<Task | null>(null);
  const [isBreakDay, setIsBreakDay] = useState(day?.isBreakDay || false);
  const [isExamDay, setIsExamDay] = useState(day?.isExamDay || false);

  useEffect(() => {
    if (!deletedTask) return;
    const timer = setTimeout(() => setDeletedTask(null), 8000);
    return () => clearTimeout(timer);
  }, [deletedTask]);

  const date = day?.date_str;
  const breakDay = day?.isBreakDay ?? false;
  const examDay = day?.isExamDay ?? false;
  const [previousDay, setPreviousDay] = useState({ date, breakDay, examDay });
  if (date !== previousDay.date || breakDay !== previousDay.breakDay || examDay !== previousDay.examDay) {
    setPreviousDay({ date, breakDay, examDay });
    setIsBreakDay(breakDay);
    setIsExamDay(examDay);
  }

  // Load tasks for this day
  const loadTasks = useCallback(async () => {
    if (!date) return;
    setLoading(true);
    try {
      const list = await repo.getTasksByDate(date);
      setTasks(list);
    } catch (err) {
      console.error('Failed to load tasks', err);
    } finally {
      setLoading(false);
    }
  }, [date, repo]);

  useEffect(() => {
    if (visible && day) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Load this day from SQLite and show its loading state.
      void loadTasks();
    }
  }, [visible, day, loadTasks]);

  if (!day || !visible) return null;

  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.completed === 1).length;
  const progressRatio = totalCount > 0 ? completedCount / totalCount : 0;
  const progressPct = Math.round(progressRatio * 100);
  const weight = { high: 1.5, normal: 1, low: 0.5 };
  const weightedTotal = tasks.reduce((sum, task) => sum + weight[task.priority], 0);
  const weightedDone = tasks.reduce((sum, task) => sum + task.completed * weight[task.priority], 0);
  const isPerfect = totalCount > 0 && completedCount === totalCount;

  // Toggle completion
  const handleToggleTask = async (id: string) => {
    if (day.isFrozen) return;
    try {
      const newCompleted = await repo.setTaskCompleted(id, tasks.find((task) => task.id === id)?.completed !== 1);
      const updated = await repo.getTasksByDate(day.date_str);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setTasks(updated);
      onDayUpdated();

      // Check if this action made the day 100% complete
      const newCompletedCount = updated.filter((t) => t.completed === 1).length;
      if (newCompletedCount === updated.length && updated.length > 0 && newCompleted === 1) {
        if (!(await AccessibilityInfo.isReduceMotionEnabled())) setShowCelebration(true);
      }
    } catch {
      Alert.alert('Could not update task', 'The day may be read-only.');
    }
  };

  const applyToggleBreakDay = async () => {
    try {
      const nowBreak = await repo.toggleBreakDay(day.date_str);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setIsBreakDay(nowBreak);
      if (nowBreak) {
        setIsExamDay(false);
        setTasks([]);
        setDeletedTask(null);
      }
      onDayUpdated();
    } catch (err) {
      console.error('Toggle break day error', err);
    }
  };

  // Toggle break day status (warn & clear existing tasks if turning on)
  const handleToggleBreakDay = () => {
    if (day.isFrozen) return;
    if (!isBreakDay && tasks.length > 0) {
      Alert.alert(
        'Switch to Break Day?',
        `Break days cannot have tasks. Turning on Break Day will remove ${tasks.length} ${
          tasks.length === 1 ? 'task' : 'tasks'
        } for this day.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove Tasks & Set Break',
            style: 'destructive',
            onPress: () => void applyToggleBreakDay(),
          },
        ]
      );
      return;
    }
    void applyToggleBreakDay();
  };

  // Toggle exam day status (auto-adds/removes "Exam" task)
  const handleToggleExamDay = async () => {
    if (day.isFrozen) return;
    try {
      const nowExam = await repo.toggleExamDay(day.date_str);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setIsExamDay(nowExam);
      if (nowExam) setIsBreakDay(false);
      await loadTasks();
      onDayUpdated();
    } catch (err) {
      console.error('Toggle exam day error', err);
    }
  };

  // Delete single task
  const deleteSingleTask = async (task: Task) => {
    try {
      await repo.deleteTask(task.id);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      setDeletedTask(task);
      onDayUpdated();
    } catch {
      Alert.alert('Could not delete task', 'The day may be read-only.');
    }
  };

  // Delete task (with scope prompt if linked to a multi-day plan)
  const handleDeleteTask = async (id: string) => {
    if (day.isFrozen) return;
    const task = tasks.find((entry) => entry.id === id);
    if (!task) return;

    if (task.plan_id) {
      const planId = task.plan_id;
      Alert.alert(
        'Planned Task',
        `"${task.title}" belongs to a multi-day plan. Which occurrences would you like to remove?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'This Day Only',
            onPress: () => void deleteSingleTask(task),
          },
          {
            text: 'This & Upcoming Days',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                try {
                  await repo.removePlanUpcoming(planId, day.date_str);
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  await loadTasks();
                  onDayUpdated();
                } catch {
                  Alert.alert('Could not remove plan', 'Try again.');
                }
              })();
            },
          },
        ]
      );
      return;
    }

    await deleteSingleTask(task);
  };

  const undoDelete = async (task: Task) => {
    setDeletedTask(null);
    try {
      await repo.restoreTask(task);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      await loadTasks();
      onDayUpdated();
    } catch {
      Alert.alert('Could not restore task', 'The day may be read-only.');
    }
  };

  // Add / update task
  const handleSaveTask = async (data: {
    title: string;
    notes?: string;
    priority: TaskPriority;
    repeat?: TaskRepeatOption;
  }) => {
    try {
      if (editingTask) {
        await repo.updateTask(editingTask.id, {
          title: data.title,
          notes: data.notes,
          priority: data.priority,
        });
      } else if (data.repeat && data.repeat !== 'single') {
        const weekdays = data.repeat === 'weekdays' ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
        const today = getTodayKey();
        const endDate = addDaysToDateKey(day.date_str, 6);
        const targetDates = getDateRangeWithWeekdays(day.date_str, endDate, weekdays).filter(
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
          date_str: day.date_str,
          title: data.title,
          notes: data.notes,
          priority: data.priority,
        });
      }
      setShowEditor(false);
      setEditingTask(null);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      await loadTasks();
      onDayUpdated();
    } catch (err) {
      Alert.alert('Could not save task', err instanceof Error ? err.message : 'Try again.');
    }
  };

  // Compact Header Loader Ring metrics
  const loaderSize = 38;
  const strokeWidth = 3.5;
  const radius = (loaderSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progressRatio * circumference;

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.overlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onClose}
          />

          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            {/* Grab handle indicator */}
            <View style={styles.handleContainer}>
              <View style={[styles.handle, { backgroundColor: colors.surfaceBorder }]} />
            </View>

            {/* Header: Date & Close Button */}
            <View style={styles.headerRow}>
              <View style={styles.dateInfo}>
                <Text style={[styles.fullDate, { color: colors.text }]}>
                  {formatFullDate(day.date_str)}
                </Text>

                {/* Status tags */}
                <View style={styles.tagRow}>
                  {isBreakDay && (
                    <View style={[styles.statusTag, { backgroundColor: '#FF8DA1' }]}>
                      <MaterialCommunityIcons name="emoticon-happy-outline" size={11} color="#FFFFFF" style={{ marginRight: 2 }} />
                      <Text style={[styles.todayTagText, { color: '#FFFFFF' }]}>BREAK DAY</Text>
                    </View>
                  )}

                  {isExamDay && (
                    <View style={[styles.statusTag, { backgroundColor: '#FFD600' }]}>
                      <MaterialCommunityIcons name="trophy-outline" size={11} color="#000000" style={{ marginRight: 2 }} />
                      <Text style={[styles.todayTagText, { color: '#000000' }]}>EXAM DAY</Text>
                    </View>
                  )}

                  {day.isFrozen && (
                    <View
                      style={[
                        styles.frozenTag,
                        { backgroundColor: mode === 'dark' ? '#202026' : '#E2E8F0' },
                      ]}
                    >
                      <MaterialCommunityIcons name="lock" size={11} color={colors.textMuted} />
                      <Text style={[styles.frozenTagText, { color: colors.textMuted }]}>
                        FROZEN
                      </Text>
                    </View>
                  )}

                  {day.isFuture && (
                    <View
                      style={[
                        styles.futureTag,
                        { backgroundColor: mode === 'dark' ? '#181E29' : '#EEF2FF' },
                      ]}
                    >
                      <MaterialCommunityIcons name="calendar-clock" size={11} color={colors.textSecondary} />
                      <Text style={styles.futureTagText}>UPCOMING</Text>
                    </View>
                  )}
                </View>
              </View>

              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Compact Progress & Action Bar */}
            <View
              style={[
                styles.compactActionBar,
                {
                  backgroundColor: colors.card,
                  borderColor: isBreakDay
                    ? '#FF8DA1'
                    : isExamDay
                    ? '#FFD600'
                    : isPerfect
                    ? '#2ECC71'
                    : colors.cardBorder,
                },
              ]}
            >
              {/* Day Loader Ring: Full round pink if break day, yellow if exam day, or rainbow arc */}
              <View style={styles.loaderWrapper}>
                <Svg width={loaderSize} height={loaderSize}>
                  <Defs>
                    <SvgLinearGradient id="fireRing" x1="0%" y1="100%" x2="100%" y2="0%">
                      {FIRE_RING.map((color, index) => <Stop key={color} offset={index / 2} stopColor={color} />)}
                    </SvgLinearGradient>
                    <SvgLinearGradient id="modalDayGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <Stop offset="0%" stopColor="#FF2D55" />
                      <Stop offset="25%" stopColor="#FFA500" />
                      <Stop offset="50%" stopColor="#2ECC71" />
                      <Stop offset="75%" stopColor="#00C9FF" />
                      <Stop offset="100%" stopColor="#AF52DE" />
                    </SvgLinearGradient>
                  </Defs>

                  {isBreakDay ? (
                    <Circle
                      cx={loaderSize / 2}
                      cy={loaderSize / 2}
                      r={radius}
                      stroke="#FF8DA1"
                      strokeWidth={strokeWidth}
                      fill="transparent"
                    />
                  ) : isExamDay ? (
                    <Circle
                      cx={loaderSize / 2}
                      cy={loaderSize / 2}
                      r={radius}
                      stroke="#FFD600"
                      strokeWidth={strokeWidth}
                      fill="transparent"
                    />
                  ) : (
                    <>
                      <Circle
                        cx={loaderSize / 2}
                        cy={loaderSize / 2}
                        r={radius}
                        stroke={mode === 'dark' ? '#2A2A38' : '#E2E8F0'}
                        strokeWidth={strokeWidth}
                        fill="transparent"
                      />
                      {totalCount > 0 && progressRatio > 0 && (
                        <Circle
                          cx={loaderSize / 2}
                          cy={loaderSize / 2}
                          r={radius}
                          stroke={isPerfect ? "url(#modalDayGrad)" : "url(#fireRing)"}
                          strokeWidth={strokeWidth}
                          strokeDasharray={circumference}
                          strokeDashoffset={strokeDashoffset}
                          strokeLinecap="round"
                          fill="transparent"
                          transform={`rotate(-90 ${loaderSize / 2} ${loaderSize / 2})`}
                        />
                      )}
                    </>
                  )}
                </Svg>
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <View style={styles.loaderCenter}>
                    {isBreakDay ? (
                      <MaterialCommunityIcons name="emoticon-happy-outline" size={18} color="#FF8DA1" />
                    ) : isExamDay ? (
                      <MaterialCommunityIcons name="trophy-outline" size={17} color="#FFD600" />
                    ) : isPerfect ? (
                      <MaterialCommunityIcons name="check-bold" size={15} color="#2ECC71" />
                    ) : (
                      <Text style={[styles.loaderPctText, { color: colors.text }]}>
                        {totalCount > 0 ? `${progressPct}%` : '0%'}
                      </Text>
                    )}
                  </View>
                </View>
              </View>

              {/* Action Buttons: Break, Exams, Add Task (All on One Single Line) */}
              {!day.isFrozen && (
                <View style={styles.actionButtonsRow}>
                  {/* Break button in pink #FF8DA1 */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    style={[
                      styles.actionBtn,
                      isBreakDay
                        ? { backgroundColor: '#FF8DA1', borderColor: '#FF8DA1' }
                        : { backgroundColor: 'transparent', borderColor: '#FF8DA1' },
                    ]}
                    onPress={handleToggleBreakDay}
                  >
                    <MaterialCommunityIcons
                      name={isBreakDay ? 'emoticon-happy' : 'emoticon-happy-outline'}
                      size={13}
                      color={isBreakDay ? '#FFFFFF' : '#FF8DA1'}
                    />
                    <Text
                      style={[
                        styles.actionBtnText,
                        { color: isBreakDay ? '#FFFFFF' : '#FF8DA1' },
                      ]}
                    >
                      Break
                    </Text>
                  </TouchableOpacity>

                  {/* Exams button in yellow #FFD600 */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    style={[
                      styles.actionBtn,
                      isExamDay
                        ? { backgroundColor: '#FFD600', borderColor: '#FFD600' }
                        : { backgroundColor: 'transparent', borderColor: '#FFD600' },
                    ]}
                    onPress={handleToggleExamDay}
                  >
                    <MaterialCommunityIcons
                      name={isExamDay ? 'trophy' : 'trophy-outline'}
                      size={13}
                      color={isExamDay ? '#000000' : '#FFD600'}
                    />
                    <Text
                      style={[
                        styles.actionBtnText,
                        { color: isExamDay ? '#000000' : '#FFD600' },
                      ]}
                    >
                      Exams
                    </Text>
                  </TouchableOpacity>

                  {/* Add Task button (blocked on Break Days) */}
                  {!isBreakDay && (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      style={[styles.addButton, button]}
                      onPress={() => {
                        setEditingTask(null);
                        setShowEditor(true);
                      }}
                    >
                      <MaterialCommunityIcons name="plus" size={14} color={colors.text} />
                      <Text style={[styles.addButtonText, { color: colors.text }]}>Add Task</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            {/* Frozen Notice Banner if day is frozen */}
            {day.isFrozen && (
              <View
                style={[
                  styles.frozenBanner,
                  {
                    backgroundColor: colors.frozenBg,
                    borderColor: colors.frozenBorder,
                  },
                ]}
              >
                <MaterialCommunityIcons name="lock" size={15} color={colors.textMuted} />
                <Text style={[styles.frozenBannerText, { color: colors.textSecondary }]}>
                  This day is read-only because it has ended or its year is archived.
                </Text>
                {!day.isToday && (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => { onClose(); onOpenToday(); }}
                    style={[styles.openTodayPill, button]}
                  >
                    <Text style={[styles.openTodayPillText, { color: colors.text }]}>Open Today</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Tasks section title + motivating counter */}
            <View style={styles.tasksHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                {completedCount} of {totalCount} tasks done
              </Text>
              {totalCount > 0 && !day.isFrozen && (
                <Text
                  style={[
                    styles.momentumCue,
                    { color: isPerfect ? '#2ECC71' : '#34D399' },
                  ]}
                >
                  {isPerfect
                    ? 'Day complete'
                    : totalCount - completedCount === 1
                    ? '1 task left'
                    : `${totalCount - completedCount} to go`}
                </Text>
              )}
            </View>

            {totalCount > 0 && (
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 8 }}>
                Weighted progress {Math.round(100 * weightedDone / weightedTotal)}%
              </Text>
            )}

            {/* Tasks list - maximized height to fit 5+ tasks easily */}
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={colors.textSecondary} />
              </View>
            ) : tasks.length === 0 ? (
              <View style={styles.emptyContainer}>
                <MaterialCommunityIcons
                  name="calendar-check-outline"
                  size={46}
                  color={colors.textMuted}
                />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  {isBreakDay
                    ? 'No tasks needed for today. Enjoy your break!'
                    : isExamDay
                    ? 'Exam day active. Best of luck with your tests!'
                    : 'No tasks recorded for this day.'}
                </Text>
                {!day.isFrozen && (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <TouchableOpacity
                      style={[
                        styles.emptyBreakBtn,
                        isBreakDay
                          ? { backgroundColor: '#FF8DA1', borderColor: '#FF8DA1' }
                          : { backgroundColor: 'transparent', borderColor: '#FF8DA1' },
                      ]}
                      activeOpacity={0.8}
                      onPress={handleToggleBreakDay}
                    >
                      <MaterialCommunityIcons
                        name={isBreakDay ? 'check' : 'emoticon-happy-outline'}
                        size={16}
                        color={isBreakDay ? '#FFFFFF' : '#FF8DA1'}
                      />
                      <Text style={[styles.emptyBreakBtnText, { color: isBreakDay ? '#FFFFFF' : '#FF8DA1' }]}>
                        {isBreakDay ? 'Break Active' : 'Break'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.emptyExamBtn,
                        isExamDay
                          ? { backgroundColor: '#FFD600', borderColor: '#FFD600' }
                          : { backgroundColor: 'transparent', borderColor: '#FFD600' },
                      ]}
                      activeOpacity={0.8}
                      onPress={handleToggleExamDay}
                    >
                      <MaterialCommunityIcons
                        name={isExamDay ? 'check' : 'trophy-outline'}
                        size={16}
                        color={isExamDay ? '#000000' : '#FFD600'}
                      />
                      <Text style={[styles.emptyExamBtnText, { color: isExamDay ? '#000000' : '#FFD600' }]}>
                        {isExamDay ? 'Exam Active' : 'Exams'}
                      </Text>
                    </TouchableOpacity>

                    {!isBreakDay && (
                      <TouchableOpacity
                        style={[styles.emptyAddBtn, button]}
                        activeOpacity={0.8}
                        onPress={() => {
                          setEditingTask(null);
                          setShowEditor(true);
                        }}
                      >
                        <MaterialCommunityIcons name="plus" size={16} color={colors.text} />
                        <Text style={[styles.emptyAddBtnText, { color: colors.text }]}>Add Task</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            ) : (
              <ScrollView
                style={styles.tasksList}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.tasksScrollContent}
              >
                {tasks.map((task) => (
                  <TaskItem
                    key={task.id}
                    task={task}
                    isFrozen={day.isFrozen}
                    onToggle={handleToggleTask}
                    onEdit={(t) => {
                      setEditingTask(t);
                      setShowEditor(true);
                    }}
                    onDelete={handleDeleteTask}
                  />
                ))}
              </ScrollView>
            )}

            {/* Floating Undo Deletion Snackbar */}
            {deletedTask?.date_str === day.date_str && !day.isFrozen && (
              <View style={[styles.undoToast, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <View style={styles.undoLeft}>
                  <MaterialCommunityIcons name="delete-restore" size={17} color={colors.textSecondary} />
                  <Text style={[styles.undoText, { color: colors.text }]} numberOfLines={1}>
                    {`Removed "${deletedTask.title}"`}
                  </Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => void undoDelete(deletedTask)}
                  style={styles.undoActionBtn}
                >
                  <Text style={styles.undoActionText}>UNDO</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Task Editor Modal */}
      <TaskEditorModal
        visible={showEditor}
        dateStr={day.date_str}
        initialTask={editingTask}
        onSave={handleSaveTask}
        onClose={() => {
          setShowEditor(false);
          setEditingTask(null);
        }}
      />

      {/* Celebration Popup */}
      <RainbowCelebration
        visible={showCelebration}
        title="Day Complete!"
        subtitle={`All ${totalCount} tasks done. Enjoy the rest of your day.`}
        dateStr={day.date_str}
        streak={day.isToday ? Math.max(1, currentStreak) : currentStreak}
        onClose={() => setShowCelebration(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 10,
    paddingHorizontal: 18,
    paddingBottom: Platform.OS === 'ios' ? 36 : 18,
    height: '88%',
    maxHeight: '92%',
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 4,
    marginBottom: 6,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  dateInfo: {
    flex: 1,
  },
  fullDate: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  statusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  todayTagText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 0.5,
  },
  frozenTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  frozenTagText: {
    fontWeight: '700',
    fontSize: 10,
    letterSpacing: 0.5,
  },
  futureTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  futureTagText: {
    color: '#71717A',
    fontWeight: '700',
    fontSize: 10,
    letterSpacing: 0.5,
  },
  closeButton: {
    padding: 6,
    borderRadius: 20,
  },
  compactActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
    gap: 6,
  },
  loaderWrapper: {
    position: 'relative',
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  loaderCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderPctText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    flexShrink: 1,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 5.5,
    borderRadius: 8,
    borderWidth: 1.5,
    flexShrink: 0,
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    flexShrink: 0,
  },
  addButtonText: {
    fontSize: 11,
    fontWeight: '700',
  },
  frozenBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  frozenBannerText: {
    flex: 1,
    fontSize: 11,
  },
  openTodayPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  openTodayPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tasksHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  momentumCue: {
    fontSize: 11,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
    marginTop: 2,
    textAlign: 'center',
  },
  emptyBreakBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  emptyBreakBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyExamBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  emptyExamBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
  },
  emptyAddBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  tasksList: {
    flex: 1,
  },
  tasksScrollContent: {
    paddingBottom: 60,
  },
  undoToast: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 28 : 14,
    left: 18,
    right: 18,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  undoLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  undoText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  undoActionBtn: {
    backgroundColor: 'rgba(128, 128, 128, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  undoActionText: {
    color: '#71717A',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
