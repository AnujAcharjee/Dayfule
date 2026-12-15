import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Keyboard,
  LayoutAnimation,
  UIManager,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { TaskPriority } from '@/types';
import { TasksRepository } from '@/database/tasksRepository';
import { useTheme } from '@/context/ThemeContext';
import {
  formatDateKey,
  parseDateKey,
  getTodayKey,
  getDateRangeWithWeekdays,
  formatDateShort,
  addDaysToDateKey,
  formatWeekdayMaskLabel,
  MONTH_NAMES,
  WEEKDAY_NAMES_SHORT,
} from '@/utils/dateUtils';
import { ActivePlansList } from './ActivePlansList';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface StretchTaskModalProps {
  repo: TasksRepository;
  archiveYears: number[];
  visible: boolean;
  initialTab?: 'create' | 'manage';
  onSave: (data: {
    date_strings: string[];
    title: string;
    notes?: string;
    priority: TaskPriority;
    weekdays: number[];
  }) => Promise<void>;
  onPlansChanged: () => void;
  onClose: () => void;
}

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const WORK_WEEKDAYS = [1, 2, 3, 4, 5];

export const StretchTaskModal: React.FC<StretchTaskModalProps> = ({
  repo,
  archiveYears,
  visible,
  initialTab = 'create',
  onSave,
  onPlansChanged,
  onClose,
}) => {
  const { colors } = useTheme();
  const { height: windowHeight } = useWindowDimensions();

  const todayKey = getTodayKey();
  const [activeTab, setActiveTab] = useState<'create' | 'manage'>(initialTab);
  const [startDate, setStartDate] = useState<string>(todayKey);
  const [endDate, setEndDate] = useState<string>(() => addDaysToDateKey(todayKey, 6));
  const [weekdays, setWeekdays] = useState<number[]>(ALL_WEEKDAYS);

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [plansRefresh, setPlansRefresh] = useState(0);

  const maxSheetHeight =
    keyboardHeight > 0
      ? Math.max(300, windowHeight - keyboardHeight - (Platform.OS === 'android' ? 24 : 44))
      : windowHeight * 0.92;

  const [viewYearMonth, setViewYearMonth] = useState<{ year: number; month: number }>(() => {
    const today = new Date();
    return { year: today.getFullYear(), month: today.getMonth() };
  });

  const [selectionTarget, setSelectionTarget] = useState<'start' | 'end'>('start');

  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const notesInputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        if (Platform.OS === 'android') {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        }
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        if (Platform.OS === 'android') {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        }
        setKeyboardHeight(0);
      }
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (visible) {
      const currentToday = getTodayKey();
      setActiveTab(initialTab);
      setStartDate(currentToday);
      setEndDate(addDaysToDateKey(currentToday, 6));
      setWeekdays(ALL_WEEKDAYS);
      setTitle('');
      setNotes('');
      setShowNotes(false);
      setPriority('normal');
      setError('');
      setSaving(false);
      setSelectionTarget('start');
      setPlansRefresh((n) => n + 1);

      const d = new Date();
      setViewYearMonth({ year: d.getFullYear(), month: d.getMonth() });
    } else {
      setKeyboardHeight(0);
    }
  }, [visible, initialTab]);

  const matchingDates = useMemo(
    () => getDateRangeWithWeekdays(startDate, endDate, weekdays),
    [startDate, endDate, weekdays]
  );

  const selectedDates = useMemo(
    () =>
      matchingDates.filter(
        (date) => date >= todayKey && !archiveYears.includes(Number(date.slice(0, 4)))
      ),
    [matchingDates, todayKey, archiveYears]
  );

  const skippedCount = matchingDates.length - selectedDates.length;

  const selectedDatesSet = useMemo(() => new Set(selectedDates), [selectedDates]);
  const weekdaysSet = useMemo(() => new Set(weekdays), [weekdays]);

  const applyPreset = (daysCount: number, customWeekdays: number[]) => {
    const s = todayKey;
    const e = addDaysToDateKey(s, daysCount - 1);
    setStartDate(s);
    setEndDate(e);
    setWeekdays(customWeekdays);

    const startObj = parseDateKey(s);
    setViewYearMonth({
      year: startObj.getFullYear(),
      month: startObj.getMonth(),
    });
    setSelectionTarget('start');
  };

  const toggleWeekday = (dayIdx: number) => {
    setWeekdays((prev) => {
      if (prev.includes(dayIdx)) {
        if (prev.length === 1) return prev; // Keep at least 1 weekday active
        return prev.filter((d) => d !== dayIdx);
      }
      return [...prev, dayIdx].sort((a, b) => a - b);
    });
  };

  const handlePrevMonth = () => {
    setViewYearMonth((prev) =>
      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    setViewYearMonth((prev) =>
      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handleDayTap = (dateStr: string) => {
    if (dateStr < todayKey || archiveYears.includes(Number(dateStr.slice(0, 4)))) {
      return;
    }
    if (selectionTarget === 'start') {
      setStartDate(dateStr);
      if (dateStr > endDate) {
        setEndDate(dateStr);
      }
      setSelectionTarget('end');
    } else if (dateStr < startDate) {
      setStartDate(dateStr);
      setSelectionTarget('end');
    } else {
      setEndDate(dateStr);
      setSelectionTarget('start');
    }
  };

  const calendarCells = useMemo(() => {
    const { year, month } = viewYearMonth;
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);
    const daysInMonth = lastDayOfMonth.getDate();
    const startWeekday = firstDayOfMonth.getDay();

    const cells: { dateStr?: string; dayNum?: number; dayOfWeek?: number }[] = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({});
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      cells.push({
        dateStr: formatDateKey(date),
        dayNum: d,
        dayOfWeek: date.getDay(),
      });
    }
    return cells;
  }, [viewYearMonth]);

  const handleSave = async () => {
    if (savingRef.current) return;
    if (!title.trim()) {
      setError('Enter a task title first');
      return;
    }
    if (selectedDates.length === 0) {
      setError('Select at least 1 upcoming editable day');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      await onSave({
        date_strings: selectedDates,
        title: title.trim(),
        notes: notes.trim() || undefined,
        priority,
        weekdays,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save multi-day plan');
    } finally {
      setSaving(false);
      savingRef.current = false;
    }
  };

  if (!visible) return null;

  const isPreset7Daily =
    startDate === todayKey &&
    endDate === addDaysToDateKey(todayKey, 6) &&
    weekdays.length === 7;
  const isPresetWeekdays =
    startDate === todayKey &&
    endDate === addDaysToDateKey(todayKey, 6) &&
    weekdays.length === 5 &&
    WORK_WEEKDAYS.every((d) => weekdaysSet.has(d));
  const isPreset14Daily =
    startDate === todayKey &&
    endDate === addDaysToDateKey(todayKey, 13) &&
    weekdays.length === 7;
  const isPreset30Daily =
    startDate === todayKey &&
    endDate === addDaysToDateKey(todayKey, 29) &&
    weekdays.length === 7;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.overlay,
          Platform.OS === 'android' && { paddingBottom: keyboardHeight },
        ]}
      >
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />

        <View
          style={[
            styles.sheetContainer,
            { backgroundColor: colors.surface, maxHeight: maxSheetHeight },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <View style={styles.headerBadgeRow}>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Task Planner</Text>
                <View style={styles.stretchTag}>
                  <MaterialCommunityIcons name="calendar-range" size={12} color="#FF6D00" />
                  <Text style={styles.stretchTagText}>1-Week & Stretch</Text>
                </View>
              </View>
              <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
                {activeTab === 'create'
                  ? 'Build a structured plan or manage existing ones'
                  : 'Track or remove upcoming multi-day tasks'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.card }]}
              accessibilityLabel="Close planner"
            >
              <MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Segmented Tab Switcher */}
          <View style={[styles.tabBar, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                Keyboard.dismiss();
                setActiveTab('create');
              }}
              style={[
                styles.tabBtn,
                activeTab === 'create' && { backgroundColor: '#FF6D00' },
              ]}
            >
              <MaterialCommunityIcons
                name="calendar-plus"
                size={15}
                color={activeTab === 'create' ? '#FFFFFF' : colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabBtnText,
                  { color: activeTab === 'create' ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                Create Plan
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                Keyboard.dismiss();
                setPlansRefresh((n) => n + 1);
                setActiveTab('manage');
              }}
              style={[
                styles.tabBtn,
                activeTab === 'manage' && { backgroundColor: '#FF6D00' },
              ]}
            >
              <MaterialCommunityIcons
                name="format-list-checks"
                size={15}
                color={activeTab === 'manage' ? '#FFFFFF' : colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabBtnText,
                  { color: activeTab === 'manage' ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                Active Plans
              </Text>
            </TouchableOpacity>
          </View>

          {activeTab === 'create' ? (
            <ScrollView
              ref={scrollRef}
              style={styles.formScroll}
              contentContainerStyle={styles.formScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
            >
              {/* Step 1: Task Details First */}
              <Text style={[styles.label, { color: colors.textSecondary }]}>1. What is the task?</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.card,
                    borderColor: error ? '#FF9500' : colors.cardBorder,
                    color: colors.text,
                  },
                ]}
                placeholder="e.g. 30m Workout, Read 20 Pages, LeetCode"
                placeholderTextColor={colors.textMuted}
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  if (error) setError('');
                }}
                returnKeyType={showNotes ? 'next' : 'done'}
                onSubmitEditing={() => {
                  if (showNotes) notesInputRef.current?.focus();
                  else Keyboard.dismiss();
                }}
                onFocus={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
              />
              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              {/* Priority + Optional Notes Toggle */}
              <View style={styles.priorityMetaRow}>
                <View style={styles.priorityRow}>
                  {(['low', 'normal', 'high'] as TaskPriority[]).map((p) => {
                    const isSelected = priority === p;
                    const pColor = p === 'high' ? '#AF52DE' : p === 'low' ? '#00C7BE' : '#FF9500';
                    return (
                      <TouchableOpacity
                        key={p}
                        activeOpacity={0.8}
                        onPress={() => setPriority(p)}
                        style={[
                          styles.priorityOption,
                          {
                            backgroundColor: isSelected ? `${pColor}22` : colors.card,
                            borderColor: isSelected ? pColor : colors.cardBorder,
                          },
                        ]}
                      >
                        <View style={[styles.priorityDot, { backgroundColor: pColor }]} />
                        <Text
                          style={[
                            styles.priorityLabel,
                            {
                              color: isSelected ? colors.text : colors.textSecondary,
                              fontWeight: isSelected ? '700' : '600',
                            },
                          ]}
                        >
                          {p.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setShowNotes((v) => !v);
                  }}
                  style={[
                    styles.notesToggleBtn,
                    {
                      backgroundColor: showNotes ? 'rgba(10, 132, 255, 0.14)' : colors.card,
                      borderColor: showNotes ? '#0A84FF' : colors.cardBorder,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={showNotes ? 'note-text' : 'note-plus-outline'}
                    size={14}
                    color={showNotes ? '#0A84FF' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.notesToggleText,
                      { color: showNotes ? '#0A84FF' : colors.textSecondary },
                    ]}
                  >
                    Note
                  </Text>
                </TouchableOpacity>
              </View>

              {showNotes && (
                <TextInput
                  ref={notesInputRef}
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.cardBorder,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Optional steps, reps, or links..."
                  placeholderTextColor={colors.textMuted}
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  onFocus={() => {
                    setTimeout(() => scrollRef.current?.scrollTo({ y: 90, animated: true }), 80);
                  }}
                />
              )}

              {/* Step 2: Schedule Presets & Weekday Pattern */}
              <Text style={[styles.label, { color: colors.textSecondary, marginTop: 16 }]}>
                2. Schedule Duration & Days
              </Text>
              <View style={styles.presetRow}>
                {[
                  { label: '1 Week', active: isPreset7Daily, onPress: () => applyPreset(7, ALL_WEEKDAYS) },
                  { label: 'M–F', active: isPresetWeekdays, onPress: () => applyPreset(7, WORK_WEEKDAYS) },
                  { label: '2 Weeks', active: isPreset14Daily, onPress: () => applyPreset(14, ALL_WEEKDAYS) },
                  { label: '30 Days', active: isPreset30Daily, onPress: () => applyPreset(30, ALL_WEEKDAYS) },
                ].map((preset) => (
                  <TouchableOpacity
                    key={preset.label}
                    activeOpacity={0.8}
                    onPress={preset.onPress}
                    style={[
                      styles.presetBtn,
                      preset.active
                        ? styles.presetBtnActive
                        : { backgroundColor: colors.card, borderColor: colors.cardBorder },
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetBtnText,
                        preset.active ? styles.presetBtnTextActive : { color: colors.textSecondary },
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Weekday Toggle Pills */}
              <View style={styles.weekdayFilterRow}>
                {WEEKDAY_NAMES_SHORT.map((letter, idx) => {
                  const active = weekdaysSet.has(idx);
                  return (
                    <TouchableOpacity
                      key={idx}
                      activeOpacity={0.75}
                      onPress={() => toggleWeekday(idx)}
                      style={[
                        styles.weekdayChip,
                        {
                          backgroundColor: active ? 'rgba(255, 109, 0, 0.18)' : colors.card,
                          borderColor: active ? '#FF6D00' : colors.cardBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.weekdayChipText,
                          { color: active ? '#FF8A3D' : colors.textMuted },
                        ]}
                      >
                        {letter}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Step 3: Calendar Range Map */}
              <View style={[styles.calendarMapCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <View style={styles.calendarHeaderRow}>
                  <TouchableOpacity onPress={handlePrevMonth} style={styles.monthNavBtn}>
                    <MaterialCommunityIcons name="chevron-left" size={20} color={colors.text} />
                  </TouchableOpacity>

                  <Text style={[styles.calendarMonthText, { color: colors.text }]}>
                    {MONTH_NAMES[viewYearMonth.month]} {viewYearMonth.year}
                  </Text>

                  <TouchableOpacity onPress={handleNextMonth} style={styles.monthNavBtn}>
                    <MaterialCommunityIcons name="chevron-right" size={20} color={colors.text} />
                  </TouchableOpacity>
                </View>

                <View style={styles.weekdayRow}>
                  {WEEKDAY_NAMES_SHORT.map((w, idx) => (
                    <Text key={idx} style={[styles.weekdayText, { color: colors.textMuted }]}>
                      {w}
                    </Text>
                  ))}
                </View>

                <View style={styles.daysGrid}>
                  {calendarCells.map((cell, idx) => {
                    if (!cell.dateStr) {
                      return <View key={`pad-${idx}`} style={styles.dayCellContainer} />;
                    }

                    const dateStr = cell.dateStr;
                    const isReadOnly =
                      dateStr < todayKey || archiveYears.includes(Number(dateStr.slice(0, 4)));
                    const inSpan = dateStr >= startDate && dateStr <= endDate && !isReadOnly;
                    const isSelected = selectedDatesSet.has(dateStr);
                    const isStart = dateStr === startDate;
                    const isEnd = dateStr === endDate;
                    const isCurrentDay = dateStr === todayKey;

                    return (
                      <TouchableOpacity
                        key={dateStr}
                        activeOpacity={isReadOnly ? 1 : 0.7}
                        onPress={() => handleDayTap(dateStr)}
                        style={[
                          styles.dayCellContainer,
                          inSpan && styles.dayCellSelectedTrack,
                          isStart && !isReadOnly && styles.dayCellStartTrack,
                          isEnd && !isReadOnly && styles.dayCellEndTrack,
                        ]}
                      >
                        <View
                          style={[
                            styles.dayCellCircle,
                            isSelected && styles.dayCellCircleHighlighted,
                            (isStart || isEnd) && isSelected && styles.dayCellCircleEndpoint,
                            isCurrentDay && !isSelected && styles.dayCellCurrentDay,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayCellNum,
                              { color: isReadOnly ? colors.textMuted : colors.text },
                              isSelected && styles.dayCellNumSelected,
                              (isStart || isEnd) && isSelected && styles.dayCellNumEndpoint,
                            ]}
                          >
                            {cell.dayNum}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Range Summary Bar */}
                <View style={[styles.rangeSummaryBar, { borderTopColor: colors.surfaceBorder }]}>
                  <View style={styles.rangeDatesBadge}>
                    <Text style={[styles.rangeDatesText, { color: colors.text }]}>
                      {formatDateShort(startDate)} → {formatDateShort(endDate)}
                    </Text>
                    <Text style={[styles.rangePatternSub, { color: colors.textSecondary }]}>
                      {formatWeekdayMaskLabel(weekdays)}
                      {skippedCount > 0 ? ` · ${skippedCount} locked skipped` : ''}
                    </Text>
                  </View>
                  <View style={styles.rangeCountPill}>
                    <MaterialCommunityIcons name="fire" size={13} color="#FF6D00" />
                    <Text style={styles.rangeCountText}>
                      {selectedDates.length} {selectedDates.length === 1 ? 'Day' : 'Days'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={saving}
                style={[styles.saveButton, { backgroundColor: '#FF6D00' }]}
                onPress={handleSave}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <View style={styles.saveBtnContent}>
                    <MaterialCommunityIcons name="calendar-check" size={18} color="#FFFFFF" />
                    <Text style={styles.saveText}>
                      Create {selectedDates.length}-Day Plan
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </ScrollView>
          ) : (
            <ScrollView
              style={styles.formScroll}
              contentContainerStyle={styles.formScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.manageHint, { color: colors.textSecondary }]}>
                Remove any upcoming 1-week or stretch plan in one tap. Past completed tasks stay permanently in your year grid.
              </Text>
              <ActivePlansList
                repo={repo}
                refreshTrigger={plansRefresh}
                onChanged={onPlansChanged}
                onCreateNew={() => setActiveTab('create')}
              />
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 32 : 16,
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  stretchTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 109, 0, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 109, 0, 0.3)',
  },
  stretchTagText: {
    color: '#FF6D00',
    fontSize: 10,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 4,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  formScroll: {
    marginBottom: 0,
  },
  formScrollContent: {
    paddingBottom: 24,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  priorityMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  priorityRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  priorityOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  priorityDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  priorityLabel: {
    fontSize: 10,
    letterSpacing: 0.4,
  },
  notesToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  notesToggleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 72,
    marginTop: 10,
  },
  errorText: {
    color: '#FF9500',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  presetBtnActive: {
    backgroundColor: '#FF6D00',
    borderColor: '#FF6D00',
  },
  presetBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  presetBtnTextActive: {
    color: '#FFFFFF',
  },
  weekdayFilterRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  weekdayChip: {
    flex: 1,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  calendarMapCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    marginBottom: 6,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  calendarMonthText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  monthNavBtn: {
    padding: 4,
    borderRadius: 8,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellContainer: {
    width: `${100 / 7}%`,
    aspectRatio: 1.15,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 1,
  },
  dayCellSelectedTrack: {
    backgroundColor: 'rgba(255, 109, 0, 0.12)',
  },
  dayCellStartTrack: {
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    backgroundColor: 'rgba(255, 109, 0, 0.22)',
  },
  dayCellEndTrack: {
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: 'rgba(255, 109, 0, 0.22)',
  },
  dayCellCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellCircleHighlighted: {
    backgroundColor: 'rgba(255, 109, 0, 0.3)',
  },
  dayCellCircleEndpoint: {
    backgroundColor: '#FF6D00',
  },
  dayCellCurrentDay: {
    borderWidth: 1,
    borderColor: '#0A84FF',
  },
  dayCellNum: {
    fontSize: 11,
    fontWeight: '600',
  },
  dayCellNumSelected: {
    color: '#FFA800',
    fontWeight: '700',
  },
  dayCellNumEndpoint: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  rangeSummaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
  },
  rangeDatesBadge: {
    flex: 1,
    paddingRight: 8,
  },
  rangeDatesText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rangePatternSub: {
    fontSize: 11,
    marginTop: 1,
  },
  rangeCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 109, 0, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 109, 0, 0.35)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  rangeCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFA800',
  },
  saveButton: {
    marginTop: 14,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  manageHint: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
});
