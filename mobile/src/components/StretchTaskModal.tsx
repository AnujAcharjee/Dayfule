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
import { PrioritySelector } from './PrioritySelector';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface StretchTaskModalProps {
  repo: TasksRepository;
  archiveYears: number[];
  breakDays?: Set<string>;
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
const SAGE_GREEN = '#10B981';
const SAGE_SOFT = '#34D399';

export const StretchTaskModal: React.FC<StretchTaskModalProps> = ({
  repo,
  archiveYears,
  breakDays,
  visible,
  initialTab = 'create',
  onSave,
  onPlansChanged,
  onClose,
}) => {
  const { colors, mode } = useTheme();
  const { height: windowHeight } = useWindowDimensions();

  const todayKey = getTodayKey();
  const [activeTab, setActiveTab] = useState<'create' | 'manage'>(initialTab);
  const [startDate, setStartDate] = useState<string>(todayKey);
  const [endDate, setEndDate] = useState<string>(() => addDaysToDateKey(todayKey, 6));
  const [weekdays, setWeekdays] = useState<number[]>(ALL_WEEKDAYS);
  const [showCustomDays, setShowCustomDays] = useState(false);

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
      ? Math.max(300, windowHeight - keyboardHeight - (Platform.OS === 'android' ? 20 : 40))
      : windowHeight * 0.9;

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
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset the planner draft using the device date on open.
      setActiveTab(initialTab);
      setStartDate(currentToday);
      setEndDate(addDaysToDateKey(currentToday, 6));
      setWeekdays(ALL_WEEKDAYS);
      setShowCustomDays(false);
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
        (date) =>
          date >= todayKey &&
          !archiveYears.includes(Number(date.slice(0, 4))) &&
          !breakDays?.has(date)
      ),
    [matchingDates, todayKey, archiveYears, breakDays]
  );

  const skippedCount = matchingDates.length - selectedDates.length;

  const selectedDatesSet = useMemo(() => new Set(selectedDates), [selectedDates]);
  const weekdaysSet = useMemo(() => new Set(weekdays), [weekdays]);

  const applyPreset = (daysCount: number, customWeekdays: number[], expandCustom = false) => {
    const s = todayKey;
    const e = addDaysToDateKey(s, daysCount - 1);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setStartDate(s);
    setEndDate(e);
    setWeekdays(customWeekdays);
    setShowCustomDays(expandCustom);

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
        if (prev.length === 1) return prev;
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

    const cells: { dateStr?: string; dayNum?: number }[] = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({});
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      cells.push({
        dateStr: formatDateKey(date),
        dayNum: d,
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
    !showCustomDays &&
    startDate === todayKey &&
    endDate === addDaysToDateKey(todayKey, 6) &&
    weekdays.length === 7;
  const isPresetWeekdays =
    !showCustomDays &&
    startDate === todayKey &&
    endDate === addDaysToDateKey(todayKey, 6) &&
    weekdays.length === 5 &&
    WORK_WEEKDAYS.every((d) => weekdaysSet.has(d));
  const isPreset14Daily =
    !showCustomDays &&
    startDate === todayKey &&
    endDate === addDaysToDateKey(todayKey, 13) &&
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
          {/* Minimal Header */}
          <View style={styles.header}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Task Planner</Text>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.card }]}
              accessibilityLabel="Close planner"
            >
              <MaterialCommunityIcons name="close" size={19} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Soft Segmented Tabs */}
          <View style={[styles.tabBar, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                Keyboard.dismiss();
                setActiveTab('create');
              }}
              style={[
                styles.tabBtn,
                activeTab === 'create' && styles.tabBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.tabBtnText,
                  { color: activeTab === 'create' ? SAGE_SOFT : colors.textSecondary },
                ]}
              >
                New Plan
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
                activeTab === 'manage' && styles.tabBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.tabBtnText,
                  { color: activeTab === 'manage' ? SAGE_SOFT : colors.textSecondary },
                ]}
              >
                Active Plans
              </Text>
            </TouchableOpacity>
          </View>

          {activeTab === 'create' ? (
            <>
              <ScrollView
                ref={scrollRef}
                style={styles.formScroll}
                contentContainerStyle={styles.formScrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
              >
                {/* Clean Title Input */}
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.card,
                      borderColor: error ? '#F59E0B' : colors.cardBorder,
                      color: colors.text,
                    },
                  ]}
                  placeholder="What do you want to plan? (e.g. Workout)"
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

                {/* Subtle Priority Dots + Note Toggle */}
                <View style={styles.priorityWrap}>
                  <PrioritySelector
                    value={priority}
                    onChange={setPriority}
                    rightSlot={
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                          setShowNotes((v) => !v);
                        }}
                        style={[
                          styles.notesToggleBtn,
                          {
                            backgroundColor: showNotes ? 'rgba(16, 185, 129, 0.14)' : 'transparent',
                            borderColor: showNotes ? SAGE_GREEN : colors.cardBorder,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={showNotes ? 'note-text-outline' : 'plus'}
                          size={14}
                          color={showNotes ? SAGE_SOFT : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.notesToggleText,
                            { color: showNotes ? SAGE_SOFT : colors.textSecondary },
                          ]}
                        >
                          Note
                        </Text>
                      </TouchableOpacity>
                    }
                  />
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
                    placeholder="Optional routine steps or notes..."
                    placeholderTextColor={colors.textMuted}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={2}
                    textAlignVertical="top"
                    onFocus={() => {
                      setTimeout(() => scrollRef.current?.scrollTo({ y: 60, animated: true }), 80);
                    }}
                  />
                )}

                {/* Clean Duration Pills */}
                <View style={styles.presetRow}>
                  {[
                    { label: '1 Week', active: isPreset7Daily, onPress: () => applyPreset(7, ALL_WEEKDAYS, false) },
                    { label: 'Weekdays', active: isPresetWeekdays, onPress: () => applyPreset(7, WORK_WEEKDAYS, false) },
                    { label: '2 Weeks', active: isPreset14Daily, onPress: () => applyPreset(14, ALL_WEEKDAYS, false) },
                    {
                      label: 'Custom',
                      active: showCustomDays || (!isPreset7Daily && !isPresetWeekdays && !isPreset14Daily),
                      onPress: () => {
                        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                        setShowCustomDays((v) => !v);
                      },
                    },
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

                {/* Expandable Weekday Filter Strip (only shown when Custom is toggled) */}
                {showCustomDays && (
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
                              backgroundColor: active ? 'rgba(16, 185, 129, 0.16)' : colors.card,
                              borderColor: active ? SAGE_GREEN : colors.cardBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.weekdayChipText,
                              { color: active ? SAGE_SOFT : colors.textMuted },
                            ]}
                          >
                            {letter}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Compact Calm Calendar */}
                <View style={[styles.calendarMapCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                  <View style={styles.calendarHeaderRow}>
                    <TouchableOpacity onPress={handlePrevMonth} style={styles.monthNavBtn}>
                      <MaterialCommunityIcons name="chevron-left" size={18} color={colors.textSecondary} />
                    </TouchableOpacity>

                    <Text style={[styles.calendarMonthText, { color: colors.text }]}>
                      {MONTH_NAMES[viewYearMonth.month]} {viewYearMonth.year}
                    </Text>

                    <TouchableOpacity onPress={handleNextMonth} style={styles.monthNavBtn}>
                      <MaterialCommunityIcons name="chevron-right" size={18} color={colors.textSecondary} />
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
                        dateStr < todayKey ||
                        archiveYears.includes(Number(dateStr.slice(0, 4))) ||
                        !!breakDays?.has(dateStr);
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

                  <View style={[styles.rangeSummaryBar, { borderTopColor: colors.surfaceBorder }]}>
                    <Text style={[styles.rangeDatesText, { color: colors.textSecondary }]}>
                      {formatDateShort(startDate)} – {formatDateShort(endDate)} · {formatWeekdayMaskLabel(weekdays)}
                      {skippedCount > 0 ? ` (${skippedCount} skipped)` : ''}
                    </Text>
                    <Text style={styles.rangeCountText}>
                      {selectedDates.length} {selectedDates.length === 1 ? 'day' : 'days'}
                    </Text>
                  </View>
                </View>
              </ScrollView>

              {/* Pinned Bottom CTA — always visible above the fold */}
              <View style={[styles.footerBar, { borderTopColor: colors.surfaceBorder }]}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={saving}
                  style={[
                    styles.saveButton,
                    {
                      backgroundColor: mode === 'dark' ? '#24242D' : '#E2E8F0',
                      borderColor: mode === 'dark' ? '#3A3A4A' : '#CBD5E1',
                      borderWidth: 1,
                    },
                  ]}
                  onPress={handleSave}
                >
                  {saving ? (
                    <ActivityIndicator color={colors.text} size="small" />
                  ) : (
                    <Text style={[styles.saveText, { color: colors.text }]}>
                      Save {selectedDates.length}-Day Plan
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <ScrollView
              style={styles.formScroll}
              contentContainerStyle={styles.manageScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.manageHint, { color: colors.textSecondary }]}>
                Remove upcoming days of a plan in one tap. Past finished tasks stay untouched.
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
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
    paddingHorizontal: 18,
    paddingBottom: Platform.OS === 'ios' ? 28 : 14,
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 11,
    borderWidth: 1,
    padding: 3,
    gap: 4,
    marginBottom: 12,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 8,
  },
  tabBtnActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  formScroll: {
    flexGrow: 0,
  },
  formScrollContent: {
    paddingBottom: 10,
  },
  manageScrollContent: {
    paddingBottom: 24,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  priorityWrap: {
    marginTop: 10,
  },
  notesToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  notesToggleText: {
    fontSize: 11,
    fontWeight: '600',
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 60,
    marginTop: 10,
  },
  errorText: {
    color: '#F59E0B',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
    marginBottom: 8,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  presetBtnActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: SAGE_GREEN,
  },
  presetBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  presetBtnTextActive: {
    color: SAGE_SOFT,
  },
  weekdayFilterRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  weekdayChip: {
    flex: 1,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  calendarMapCard: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  calendarMonthText: {
    fontSize: 13,
    fontWeight: '700',
  },
  monthNavBtn: {
    padding: 4,
    borderRadius: 8,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '600',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellContainer: {
    width: `${100 / 7}%`,
    height: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellSelectedTrack: {
    backgroundColor: 'rgba(16, 185, 129, 0.11)',
  },
  dayCellStartTrack: {
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
  },
  dayCellEndTrack: {
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
  },
  dayCellCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellCircleHighlighted: {
    backgroundColor: 'rgba(16, 185, 129, 0.25)',
  },
  dayCellCircleEndpoint: {
    backgroundColor: SAGE_GREEN,
  },
  dayCellCurrentDay: {
    borderWidth: 1,
    borderColor: '#0A84FF',
  },
  dayCellNum: {
    fontSize: 11,
    fontWeight: '500',
  },
  dayCellNumSelected: {
    color: SAGE_SOFT,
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
    marginTop: 6,
    paddingTop: 7,
    borderTopWidth: 1,
  },
  rangeDatesText: {
    fontSize: 11,
    fontWeight: '600',
  },
  rangeCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: SAGE_SOFT,
  },
  footerBar: {
    paddingTop: 10,
    borderTopWidth: 1,
  },
  saveButton: {
    borderRadius: 13,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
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
