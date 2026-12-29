import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '@/context/ThemeContext';
import { addDaysToDateKey, computeAlarmTriggerMillis, formatDateKey, formatDateShort, getTodayKey } from '@/utils/dateUtils';
import {
  appBlockNative, getAppBlockSchedules, revokeAppBlockSchedule, saveAppBlockSchedules,
  type AppBlockSchedule, type BlockableApp,
} from '@/utils/appBlockManager';

const BLUE = '#0A84FF';
const DAYS = [0, 1, 2, 3, 4, 5, 6];

function timeValue(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

function timeLabel(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function TimeStepper({ minutes, onChange }: { minutes: number; onChange: (next: number) => void }) {
  const { colors } = useTheme();
  const hours = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const parts = [
    { label: 'hour', value: String(hours % 12 || 12), step: 60 },
    { label: 'minute', value: String(minute).padStart(2, '0'), step: 1 },
  ];
  return (
    <View style={styles.timeStepper}>
      {parts.map(({ label, value, step }) => (
        <View key={label} style={styles.stepColumn}>
          <TouchableOpacity style={styles.iconButton} accessibilityRole="button" accessibilityLabel={`Increase ${label}`}
            onPress={() => onChange(label === 'hour' ? (minutes + step) % 1440 : hours * 60 + (minute + 1) % 60)}>
            <MaterialCommunityIcons name="chevron-up" color={colors.text} size={22} />
          </TouchableOpacity>
          <Text style={[styles.timeDigit, { color: colors.text }]}>{value}</Text>
          <TouchableOpacity style={styles.iconButton} accessibilityRole="button" accessibilityLabel={`Decrease ${label}`}
            onPress={() => onChange(label === 'hour' ? (minutes - step + 1440) % 1440 : hours * 60 + (minute + 59) % 60)}>
            <MaterialCommunityIcons name="chevron-down" color={colors.text} size={22} />
          </TouchableOpacity>
        </View>
      ))}
      <TouchableOpacity style={[styles.chip, { backgroundColor: colors.surfaceHover }]} accessibilityRole="button"
        accessibilityLabel="Toggle AM or PM" onPress={() => onChange((minutes + 720) % 1440)}>
        <Text style={{ color: colors.text }}>{hours < 12 ? 'AM' : 'PM'}</Text>
      </TouchableOpacity>
    </View>
  );
}

export function AppBlockModal({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const db = useSQLiteContext();
  const [apps, setApps] = useState<BlockableApp[]>([]);
  const [schedules, setSchedules] = useState<AppBlockSchedule[]>([]);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [query, setQuery] = useState('');
  const [date, setDate] = useState(() => addDaysToDateKey(getTodayKey(), 1));
  const [repeatWeek, setRepeatWeek] = useState(false);
  const [start, setStart] = useState(9 * 60);
  const [end, setEnd] = useState(12 * 60);
  const [editingTime, setEditingTime] = useState<'start' | 'end' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const today = formatDateKey(new Date(now));
  const selectedDate = date < today ? today : date;
  const overnight = end < start;
  const labels = new Map(apps.map((app) => [app.packageName, app.label]));

  const load = useCallback(async () => {
    if (!appBlockNative) return;
    try {
      const [availableApps, rows, permission] = await Promise.all([
        appBlockNative.listApps(), getAppBlockSchedules(db), appBlockNative.isEnabled(),
      ]);
      setApps(availableApps);
      setSchedules(rows);
      setEnabled(permission);
    } catch {
      setError('Could not load app blocks. Close this sheet and try again.');
    }
  }, [db]);

  useEffect(() => {
    void Promise.resolve().then(load);
    const timer = setInterval(() => setNow(Date.now()), 5000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNow(Date.now());
        void load();
      }
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [load]);

  const save = async () => {
    if (busy) return;
    const dates = repeatWeek ? DAYS.map((offset) => addDaysToDateKey(selectedDate, offset)) : [selectedDate];
    const windows = dates.map((day) => ({
      start: computeAlarmTriggerMillis(day, timeValue(start)),
      end: computeAlarmTriggerMillis(overnight ? addDaysToDateKey(day, 1) : day, timeValue(end)),
    }));
    setBusy(true);
    setError('');
    try {
      if (start === end) throw new RangeError('Choose a different end time.');
      await saveAppBlockSchedules(db, windows, selected);
      setSchedules(await getAppBlockSchedules(db));
      setSelected([]);
      setEditingTime(null);
    } catch (failure) {
      if (failure instanceof RangeError) {
        setError(failure.message);
      } else {
        setError('Could not save the app block. Check the scheduled list before retrying.');
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: number) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await revokeAppBlockSchedule(db, id);
      setSchedules(await getAppBlockSchedules(db));
    } catch {
      setError('Could not refresh app blocks. Check the scheduled list before retrying.');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const openSettings = async () => {
    try {
      await appBlockNative?.openSettings();
    } catch {
      setError('Open Android Settings, then Accessibility, and enable Dayfule App Block.');
    }
  };

  const activeSchedules = schedules.filter((schedule) => schedule.ends_at > now);
  const filteredApps = apps.filter((app) => app.label.toLowerCase().includes(query.trim().toLowerCase()));
  const card = { backgroundColor: colors.card, borderColor: colors.cardBorder };
  const selectionColor = { backgroundColor: colors.surfaceHover, borderColor: BLUE };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder, maxHeight: height * 0.88 }]}>
          <View style={[styles.handle, { backgroundColor: colors.textMuted }]} />
          <View style={styles.header}>
            <MaterialCommunityIcons name="cancel" size={20} color={BLUE} />
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>App Block</Text>
            <TouchableOpacity style={[styles.iconButton, { backgroundColor: colors.surfaceHover }]}
              accessibilityRole="button" accessibilityLabel="Close App Block" onPress={onClose}>
              <MaterialCommunityIcons name="close" color={colors.textSecondary} size={18} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {!appBlockNative && <Text style={{ color: colors.textSecondary }}>App Block requires an installed Android build of Dayfule.</Text>}
            {appBlockNative && enabled === false && (
              <View style={[styles.card, card]}>
                <Text style={{ color: colors.text }}>
                  Enable Dayfule App Block in Android Accessibility settings. It detects which app is open so it can block only the apps you choose. It works offline and never reads screen content or saves usage history.
                </Text>
                <TouchableOpacity style={styles.action} accessibilityRole="button" onPress={() => void openSettings()}>
                  <Text style={styles.actionText}>Open Accessibility settings</Text>
                </TouchableOpacity>
              </View>
            )}
            {!!error && <Text accessibilityLiveRegion="polite" style={{ color: colors.text }}>{error}</Text>}
            {appBlockNative && (
              <>
                <View style={[styles.card, card]}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>Schedule</Text>
                  <View style={styles.row}>
                    {[false, true].map((week) => (
                      <TouchableOpacity key={String(week)} accessibilityRole="button" accessibilityState={{ selected: repeatWeek === week }}
                        style={[styles.chip, repeatWeek === week && selectionColor]} onPress={() => setRepeatWeek(week)}>
                        <Text style={{ color: colors.text }}>{week ? '7 days' : 'One day'}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
                    {DAYS.map((offset) => {
                      const day = addDaysToDateKey(today, offset);
                      return (
                        <TouchableOpacity key={day} accessibilityRole="button" accessibilityState={{ selected: day === selectedDate }}
                          style={[styles.chip, day === selectedDate && selectionColor]} onPress={() => setDate(day)}>
                          <Text style={{ color: colors.text }}>
                            {offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : formatDateShort(day)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                  <View style={styles.row}>
                    {(['start', 'end'] as const).map((kind) => (
                      <TouchableOpacity key={kind} accessibilityRole="button" accessibilityState={{ expanded: editingTime === kind }}
                        style={[styles.chip, styles.timeChoice, editingTime === kind && selectionColor]}
                        onPress={() => setEditingTime(editingTime === kind ? null : kind)}>
                        <Text style={{ color: colors.textSecondary }}>{kind === 'start' ? 'Start' : overnight ? 'End next day' : 'End'}</Text>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>
                          {timeLabel(computeAlarmTriggerMillis('2000-01-01', timeValue(kind === 'start' ? start : end)))}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {editingTime && <TimeStepper minutes={editingTime === 'start' ? start : end} onChange={editingTime === 'start' ? setStart : setEnd} />}
                  <TouchableOpacity style={styles.listRow} accessibilityRole="button" accessibilityState={{ expanded: selecting }}
                    onPress={() => setSelecting(!selecting)}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{selected.length ? `${selected.length} selected` : 'Choose apps'}</Text>
                    <MaterialCommunityIcons name={selecting ? 'chevron-up' : 'chevron-down'} color={colors.text} size={22} />
                  </TouchableOpacity>
                  {selecting && (
                    <>
                      <TextInput accessibilityLabel="Search apps" placeholder="Search apps" placeholderTextColor={colors.textMuted}
                        value={query} onChangeText={setQuery} style={[styles.chip, { backgroundColor: colors.surfaceHover, color: colors.text }]} />
                      {filteredApps.length === 0 && <Text style={{ color: colors.textSecondary }}>{enabled === null ? 'Loading apps…' : 'No matching apps.'}</Text>}
                      {filteredApps.map((app) => {
                        const checked = selected.includes(app.packageName);
                        return (
                          <TouchableOpacity key={app.packageName} style={styles.listRow} accessibilityRole="checkbox"
                            accessibilityState={{ checked }} onPress={() => setSelected((current) => current.includes(app.packageName)
                              ? current.filter((name) => name !== app.packageName) : [...current, app.packageName])}>
                            <Text style={[styles.fill, { color: colors.text }]}>{app.label}</Text>
                            <MaterialCommunityIcons name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'} size={20}
                              color={checked ? BLUE : colors.textSecondary} />
                          </TouchableOpacity>
                        );
                      })}
                      <TouchableOpacity style={styles.chip} accessibilityRole="button" onPress={() => setSelecting(false)}>
                        <Text style={{ color: colors.text }}>Done choosing apps</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  <TouchableOpacity style={[styles.action, (!enabled || busy || !selected.length) && styles.disabled]}
                    accessibilityRole="button" disabled={!enabled || busy || !selected.length} onPress={() => void save()}>
                    <Text style={styles.actionText}>Schedule block</Text>
                  </TouchableOpacity>
                </View>
                <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Scheduled blocks</Text>
                {activeSchedules.length === 0 && <Text style={{ color: colors.textSecondary }}>No upcoming blocks.</Text>}
                {activeSchedules.map((schedule) => {
                  const startDay = formatDateKey(new Date(schedule.starts_at));
                  const endDay = formatDateKey(new Date(schedule.ends_at));
                  return (
                    <View key={schedule.id} style={[styles.card, styles.listRow, card]}>
                      <View style={styles.fill}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>
                          {schedule.starts_at <= now && enabled ? 'Active · ' : ''}{formatDateShort(startDay)}
                        </Text>
                        <Text style={{ color: colors.textSecondary }}>
                          {timeLabel(schedule.starts_at)} – {endDay === startDay ? '' : `${formatDateShort(endDay)} `}{timeLabel(schedule.ends_at)}
                        </Text>
                        <Text style={{ color: colors.textSecondary }}>{schedule.packages.map((name) => labels.get(name) ?? name).join(', ')}</Text>
                      </View>
                      <TouchableOpacity style={[styles.chip, { backgroundColor: colors.surfaceHover }]} accessibilityRole="button"
                        accessibilityLabel={`Revoke block starting ${formatDateShort(startDay)} at ${timeLabel(schedule.starts_at)}`}
                        disabled={busy} onPress={() => void revoke(schedule.id)}>
                        <Text style={{ color: colors.text }}>Revoke</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1 },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginTop: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingVertical: 12 },
  title: { flex: 1, fontSize: 18, fontWeight: '700' },
  content: { paddingHorizontal: 18, paddingBottom: 34, gap: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 13, gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 10 },
  fill: { flex: 1, gap: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  chip: { minHeight: 44, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 10 },
  timeChoice: { flex: 1, paddingVertical: 6 },
  timeStepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  stepColumn: { alignItems: 'center' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  timeDigit: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  action: { minHeight: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: '#006FD8', borderRadius: 12, paddingHorizontal: 10 },
  actionText: { color: '#FFFFFF', fontWeight: '700' },
  disabled: { opacity: 0.45 },
});
