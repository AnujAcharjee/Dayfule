import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  AppState,
  useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { WakeAlarm } from '@/types';
import { TasksRepository, formatTimeHmLabel } from '@/database/tasksRepository';
import { useTheme } from '@/context/ThemeContext';
import { addDaysToDateKey, computeAlarmTriggerMillis, formatDateKey, formatDateShort, getTodayKey } from '@/utils/dateUtils';
import {
  areAlarmNotificationsEnabled,
  canScheduleExactAlarms,
  canUseFullScreenAlarms,
  cancelSystemAlarm,
  isNativeWakeAlarmAvailable,
  openAlarmNotificationSettings,
  openExactAlarmSettings,
  openFullScreenAlarmSettings,
  prepareWakeAlarmPermissions,
  reconcileSystemAlarms,
} from '@/utils/wakeAlarmManager';

interface WakeAlarmModalProps {
  visible: boolean;
  repo: TasksRepository;
  breakDays?: Set<string>;
  onAlarmsChanged: () => void;
  onClose: () => void;
}

const ACCENT_BLUE = '#0A84FF';

const TIME_PRESETS: { label: string; hour24: number; minute: number }[] = [
  { label: '5:30 AM', hour24: 5, minute: 30 },
  { label: '6:00 AM', hour24: 6, minute: 0 },
  { label: '6:30 AM', hour24: 6, minute: 30 },
  { label: '7:00 AM', hour24: 7, minute: 0 },
];

function toTimeHm(hour24: number, minute: number): string {
  return `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export const WakeAlarmModal: React.FC<WakeAlarmModalProps> = ({
  visible,
  repo,
  breakDays,
  onAlarmsChanged,
  onClose,
}) => {
  const { colors, mode } = useTheme();
  const { height: windowHeight } = useWindowDimensions();

  const [scope, setScope] = useState<'single' | 'week'>('single');
  const [hour24, setHour24] = useState(6);
  const [minute, setMinute] = useState(30);
  const [chosenDate, setChosenDate] = useState<string | null>(null);
  const [alarms, setAlarms] = useState<WakeAlarm[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [exactAllowed, setExactAllowed] = useState(true);
  const [notifAllowed, setNotifAllowed] = useState(true);
  const [fullScreenAllowed, setFullScreenAllowed] = useState(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const todayKey = formatDateKey(new Date(nowMs));
  const timeHm = toTimeHm(hour24, minute);
  const isNative = isNativeWakeAlarmAvailable();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, exact, notif, fullScreen] = await Promise.all([
        repo.getWakeAlarms(getTodayKey()),
        canScheduleExactAlarms(),
        areAlarmNotificationsEnabled(),
        canUseFullScreenAlarms(),
      ]);
      setAlarms(rows);
      setExactAllowed(exact);
      setNotifAllowed(notif);
      setFullScreenAllowed(fullScreen);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  const [previousVisible, setPreviousVisible] = useState(false);
  if (visible !== previousVisible) {
    setPreviousVisible(visible);
    if (visible) {
      setMessage(null);
      setChosenDate(null);
      setShowInfo(false);
    }
  }

  useEffect(() => {
    if (!visible) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Sample the device clock as soon as the alarm sheet opens.
    setNowMs(Date.now());
    void prepareWakeAlarmPermissions().then(() => loadData());
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNowMs(Date.now());
        void loadData();
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [visible, loadData]);

  const upcomingDayChoices = useMemo(() => {
    const items: { dateStr: string; shortLabel: string; tag: string; isBreak: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const dateStr = addDaysToDateKey(todayKey, i);
      const tag = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : '';
      items.push({
        dateStr,
        shortLabel: formatDateShort(dateStr),
        tag,
        isBreak: breakDays?.has(dateStr) ?? false,
      });
    }
    return items;
  }, [todayKey, breakDays]);

  const weekStartOffset = useMemo(() => {
    const triggerToday = computeAlarmTriggerMillis(todayKey, timeHm);
    return triggerToday > nowMs ? 0 : 1;
  }, [todayKey, timeHm, nowMs]);

  const selectedDate = chosenDate && upcomingDayChoices.some((day) => day.dateStr === chosenDate)
    ? chosenDate
    : addDaysToDateKey(todayKey, weekStartOffset);

  const upcomingAlarms = alarms.filter(
    (alarm) => computeAlarmTriggerMillis(alarm.date_str, alarm.time_hm) > nowMs
  );

  const targetDates = useMemo(() => {
    if (scope === 'single') {
      return [selectedDate];
    }
    const list: string[] = [];
    for (let i = 0; i < 7; i++) {
      list.push(addDaysToDateKey(todayKey, weekStartOffset + i));
    }
    return list;
  }, [scope, selectedDate, todayKey, weekStartOffset]);

  const stepHour = (delta: number) => {
    setHour24((h) => (h + delta + 24) % 24);
    setMessage(null);
  };

  const stepMinute = (delta: number) => {
    setMinute((m) => (m + delta + 60) % 60);
    setMessage(null);
  };

  const togglePeriod = () => {
    setHour24((h) => (h + 12) % 24);
    setMessage(null);
  };

  const handleSave = async () => {
    if (saving) return;
    setMessage(null);

    if (scope === 'single') {
      const onlyDate = targetDates[0];
      if (breakDays?.has(onlyDate)) {
        setMessage({ text: 'Break Days cannot have alarms or tasks.', isError: true });
        return;
      }
      if (computeAlarmTriggerMillis(onlyDate, timeHm) <= Date.now()) {
        setMessage({ text: 'Pick a time later than right now for today.', isError: true });
        return;
      }
    }

    setSaving(true);
    try {
      const result = await repo.scheduleWakeAlarms(targetDates, timeHm);
      const allAlarms = await repo.getWakeAlarms(todayKey);
      setAlarms(allAlarms);
      await reconcileSystemAlarms(allAlarms);
      onAlarmsChanged();

      if (result.alarms.length === 0) {
        setMessage({
          text:
            result.skippedBreakDays.length > 0
              ? 'All selected days are Break Days.'
              : 'No valid future days could be scheduled.',
          isError: true,
        });
      } else {
        const skippedMsg =
          result.skippedBreakDays.length > 0
            ? ` (${result.skippedBreakDays.length} Break Day skipped)`
            : '';
        setMessage({
          text:
            result.alarms.length === 1
              ? `Wake Up Alarm set for ${formatDateShort(result.alarms[0].date_str)} · High priority task added.`
              : `${result.alarms.length} daily alarms scheduled at ${formatTimeHmLabel(timeHm)}${skippedMsg}.`,
        });
      }
    } catch (err: unknown) {
      setMessage({
        text: err instanceof Error ? err.message : 'Could not schedule alarm.',
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancelAlarm = async (alarm: WakeAlarm) => {
    await cancelSystemAlarm(alarm.id);
    await repo.cancelWakeAlarm(alarm.date_str);
    const allAlarms = await repo.getWakeAlarms(todayKey);
    setAlarms(allAlarms);
    onAlarmsChanged();
  };

  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const saveButtonBg = mode === 'dark' ? '#272730' : '#18181B';
  const saveButtonBorder = mode === 'dark' ? '#383846' : '#18181B';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.surfaceBorder,
              maxHeight: windowHeight * 0.88,
            },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.titleBlock}>
              <View style={styles.titleRow}>
                <MaterialCommunityIcons name="alarm" size={20} color={ACCENT_BLUE} />
                <Text style={[styles.title, { color: colors.text }]}>Wake Up Alarm</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="How Wake Up Alarm works"
                  accessibilityState={{ expanded: showInfo }}
                  hitSlop={6}
                  onPress={() => setShowInfo((shown) => !shown)}
                  style={styles.infoButton}
                >
                  <MaterialCommunityIcons
                    name={showInfo ? 'information' : 'information-outline'}
                    size={17}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceHover }]}
              accessibilityLabel="Close Wake Up Alarm"
            >
              <MaterialCommunityIcons name="close" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {showInfo && (
            <View style={[styles.infoRow, { backgroundColor: colors.card, borderColor: colors.surfaceBorder }]}>
              <Text accessibilityLiveRegion="polite" style={[styles.infoText, { color: colors.textSecondary }]}>
                Set a morning alarm to add a Wake Up task for that day. One alarm per day.
              </Text>
            </View>
          )}

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {Platform.OS === 'android' && isNative && !notifAllowed && (
              <TouchableOpacity
                onPress={() => openAlarmNotificationSettings()}
                style={[
                  styles.noticeBox,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.cardBorder,
                  },
                ]}
              >
                <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.textSecondary} />
                <Text style={[styles.noticeText, { color: colors.text }]}>
                  Enable notifications so you can tap Turn Off when the alarm rings.
                </Text>
                <Text style={[styles.noticeAction, { color: colors.text }]}>Enable</Text>
              </TouchableOpacity>
            )}

            {Platform.OS === 'android' && isNative && !fullScreenAllowed && (
              <TouchableOpacity
                onPress={() => openFullScreenAlarmSettings()}
                style={[
                  styles.noticeBox,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.cardBorder,
                  },
                ]}
              >
                <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.textSecondary} />
                <Text style={[styles.noticeText, { color: colors.text }]}>
                  Allow full-screen alarm popups on your lock screen in Android Settings.
                </Text>
                <Text style={[styles.noticeAction, { color: colors.text }]}>Allow</Text>
              </TouchableOpacity>
            )}

            {Platform.OS === 'android' && isNative && !exactAllowed && (
              <TouchableOpacity
                onPress={() => openExactAlarmSettings()}
                style={[
                  styles.noticeBox,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.cardBorder,
                  },
                ]}
              >
                <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.textSecondary} />
                <Text style={[styles.noticeText, { color: colors.text }]}>
                  Allow exact alarms in Android Settings so Wake Up Alarm rings on time.
                </Text>
                <Text style={[styles.noticeAction, { color: colors.text }]}>Allow</Text>
              </TouchableOpacity>
            )}

            {/* Time Stepper Card */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
              ]}
            >
              <View style={styles.timeRow}>
                {/* Hour */}
                <View style={styles.stepperCol}>
                  <TouchableOpacity
                    onPress={() => stepHour(1)}
                    style={[styles.stepBtn, { backgroundColor: colors.surfaceHover }]}
                    accessibilityLabel="Increase hour"
                  >
                    <MaterialCommunityIcons name="chevron-up" size={22} color={colors.text} />
                  </TouchableOpacity>
                  <Text style={[styles.timeDigit, { color: colors.text }]}>
                    {String(hour12).padStart(2, '0')}
                  </Text>
                  <TouchableOpacity
                    onPress={() => stepHour(-1)}
                    style={[styles.stepBtn, { backgroundColor: colors.surfaceHover }]}
                    accessibilityLabel="Decrease hour"
                  >
                    <MaterialCommunityIcons name="chevron-down" size={22} color={colors.text} />
                  </TouchableOpacity>
                </View>

                <Text style={[styles.timeColon, { color: colors.textMuted }]}>:</Text>

                {/* Minute */}
                <View style={styles.stepperCol}>
                  <TouchableOpacity
                    onPress={() => stepMinute(5)}
                    style={[styles.stepBtn, { backgroundColor: colors.surfaceHover }]}
                    accessibilityLabel="Increase minutes"
                  >
                    <MaterialCommunityIcons name="chevron-up" size={22} color={colors.text} />
                  </TouchableOpacity>
                  <Text style={[styles.timeDigit, { color: colors.text }]}>
                    {String(minute).padStart(2, '0')}
                  </Text>
                  <TouchableOpacity
                    onPress={() => stepMinute(-5)}
                    style={[styles.stepBtn, { backgroundColor: colors.surfaceHover }]}
                    accessibilityLabel="Decrease minutes"
                  >
                    <MaterialCommunityIcons name="chevron-down" size={22} color={colors.text} />
                  </TouchableOpacity>
                </View>

                {/* AM / PM */}
                <TouchableOpacity
                  onPress={togglePeriod}
                  style={[
                    styles.periodBtn,
                    {
                      backgroundColor: colors.surfaceHover,
                      borderColor: colors.surfaceBorder,
                    },
                  ]}
                  accessibilityLabel="Toggle AM or PM"
                >
                  <Text style={[styles.periodText, { color: colors.text }]}>{period}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.presetsRow}>
                {TIME_PRESETS.map((preset) => {
                  const active = preset.hour24 === hour24 && preset.minute === minute;
                  return (
                    <TouchableOpacity
                      key={preset.label}
                      onPress={() => {
                        setHour24(preset.hour24);
                        setMinute(preset.minute);
                        setMessage(null);
                      }}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: colors.surfaceHover,
                          borderColor: active ? colors.textSecondary : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetText,
                          { color: active ? colors.text : colors.textSecondary },
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Scope Toggle: Single Day vs 1 Week */}
            <View
              style={[
                styles.scopeBar,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
              ]}
            >
              <TouchableOpacity
                onPress={() => {
                  setScope('single');
                  setMessage(null);
                }}
                style={[
                  styles.scopeOption,
                  scope === 'single' && { backgroundColor: colors.surfaceHover },
                ]}
              >
                <Text
                  style={[
                    styles.scopeText,
                    { color: scope === 'single' ? colors.text : colors.textSecondary },
                  ]}
                >
                  One Day
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setScope('week');
                  setMessage(null);
                }}
                style={[
                  styles.scopeOption,
                  scope === 'week' && { backgroundColor: colors.surfaceHover },
                ]}
              >
                <Text
                  style={[
                    styles.scopeText,
                    { color: scope === 'week' ? colors.text : colors.textSecondary },
                  ]}
                >
                  1 Week Ahead
                </Text>
              </TouchableOpacity>
            </View>

            {scope === 'single' ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.dayChipRow}
              >
                {upcomingDayChoices.map((day) => {
                  const selected = day.dateStr === selectedDate;
                  return (
                    <TouchableOpacity
                      key={day.dateStr}
                      onPress={() => {
                        setChosenDate(day.dateStr);
                        setMessage(null);
                      }}
                      style={[
                        styles.dayChip,
                        {
                          backgroundColor: colors.card,
                          borderColor: selected ? ACCENT_BLUE : colors.cardBorder,
                          opacity: day.isBreak ? 0.5 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayChipLabel,
                          { color: colors.text },
                        ]}
                      >
                        {day.tag || day.shortLabel}
                      </Text>
                      {day.isBreak ? (
                        <Text style={[styles.dayChipSub, { color: colors.textMuted }]}>Break</Text>
                      ) : day.tag ? (
                        <Text style={[styles.dayChipSub, { color: colors.textMuted }]}>
                          {day.shortLabel}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <View
                style={[
                  styles.weekSummary,
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                ]}
              >
                <MaterialCommunityIcons name="calendar-range" size={16} color={colors.textSecondary} />
                <Text style={[styles.weekSummaryText, { color: colors.textSecondary }]}>
                  Schedules {formatDateShort(targetDates[0])} to{' '}
                  {formatDateShort(targetDates[targetDates.length - 1])} (up to 7 days · 1 alarm/day)
                </Text>
              </View>
            )}

            {message && (
              <Text
                style={[
                  styles.feedbackText,
                  { color: message.isError ? colors.text : colors.textSecondary },
                ]}
              >
                {message.text}
              </Text>
            )}

            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={[
                styles.saveBtn,
                {
                  backgroundColor: saveButtonBg,
                  borderColor: saveButtonBorder,
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>
                  {scope === 'single' ? 'Set Wake Up Alarm' : 'Schedule 1-Week Alarms'}
                </Text>
              )}
            </TouchableOpacity>

            {/* Scheduled Alarms List */}
            <View style={styles.listHeader}>
              <Text style={[styles.listTitle, { color: colors.textSecondary }]}>
                UPCOMING ALARMS
              </Text>
              {loading && <ActivityIndicator size="small" color={colors.textMuted} />}
            </View>

            {upcomingAlarms.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                ]}
              >
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                  No wake up alarms scheduled yet.
                </Text>
              </View>
            ) : (
              <View style={styles.alarmList}>
                {upcomingAlarms.map((alarm) => (
                  <View
                    key={alarm.id}
                    style={[
                      styles.alarmRow,
                      { backgroundColor: colors.card, borderColor: colors.cardBorder },
                    ]}
                  >
                    <View style={styles.alarmInfo}>
                      <Text style={[styles.alarmTime, { color: colors.text }]}>
                        {formatTimeHmLabel(alarm.time_hm)}
                      </Text>
                      <Text style={[styles.alarmDate, { color: colors.textSecondary }]}>
                        {alarm.date_str === todayKey ? 'Today' : formatDateShort(alarm.date_str)}
                      </Text>
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: colors.surfaceHover }]}>
                      <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                        High · 1.5×
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleCancelAlarm(alarm)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityLabel={`Delete alarm for ${alarm.date_str}`}
                    >
                      <MaterialCommunityIcons
                        name="trash-can-outline"
                        size={18}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingBottom: 28,
    paddingTop: 10,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#52525B',
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  titleBlock: {
    flex: 1,
    paddingRight: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  infoButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoRow: {
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 12,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  infoText: {
    fontSize: 11,
    lineHeight: 15,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 12,
    gap: 12,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
  },
  noticeAction: {
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stepperCol: {
    alignItems: 'center',
    gap: 4,
  },
  stepBtn: {
    width: 48,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeDigit: {
    fontSize: 38,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
    minWidth: 56,
    textAlign: 'center',
  },
  timeColon: {
    fontSize: 32,
    fontWeight: '700',
    paddingBottom: 4,
  },
  periodBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginLeft: 6,
  },
  periodText: {
    fontSize: 15,
    fontWeight: '700',
  },
  presetsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetText: {
    fontSize: 11,
    fontWeight: '600',
  },
  scopeBar: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  scopeOption: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  scopeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  dayChipRow: {
    gap: 8,
  },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    minWidth: 74,
  },
  dayChipLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  dayChipSub: {
    fontSize: 10,
    marginTop: 2,
  },
  weekSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  weekSummaryText: {
    flex: 1,
    fontSize: 12,
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  saveBtn: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  listTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  emptyBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
  },
  alarmList: {
    gap: 8,
  },
  alarmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  alarmInfo: {
    flex: 1,
  },
  alarmTime: {
    fontSize: 15,
    fontWeight: '700',
  },
  alarmDate: {
    fontSize: 12,
    marginTop: 1,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
