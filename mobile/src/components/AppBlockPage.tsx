import { PermissionCard } from './PermissionCard';
import { MenuButton } from './MenuButton';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, AppState, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '@/context/ThemeContext';
import { addDaysToDateKey, computeAlarmTriggerMillis, formatDateKey, formatDateShort, getTodayKey } from '@/utils/dateUtils';
import {
  appBlockNative, checkBlockConflicts, getAppBlockSchedules, revokeAppBlockSchedule, saveAppBlockSchedules,
  type AppBlockSchedule, type BlockableApp,
} from '@/utils/appBlockManager';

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

export function AppBlockPage({ onMenu }: { onMenu: () => void }) {
  const { colors, button } = useTheme();
  const db = useSQLiteContext();
  const preview = __DEV__ && !appBlockNative;
  const [apps, setApps] = useState<BlockableApp[]>(() => preview
    ? ['Instagram', 'YouTube', 'Reddit', 'TikTok', 'Discord', 'Facebook'].map(label => ({ label, packageName: label }))
    : []);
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
      setEnabled(false);
      setError('Could not load app blocks. Try opening App Block again.');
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
    if (busy || !selected.length) return;
    const dates = repeatWeek ? DAYS.map((offset) => addDaysToDateKey(selectedDate, offset)) : [selectedDate];
    const windows = dates.map((day) => ({
      start: computeAlarmTriggerMillis(day, timeValue(start)),
      end: computeAlarmTriggerMillis(overnight ? addDaysToDateKey(day, 1) : day, timeValue(end)),
    }));
    setBusy(true);
    setError('');
    try {
      if (start === end) throw new RangeError('Choose a different end time.');
      if (!preview && !await appBlockNative?.isEnabled()) {
        setEnabled(false);
        return;
      }
      checkBlockConflicts(windows, selected, schedules, labels);
      if (preview) {
        const samples = windows.map(({ start, end }, index) => ({
          id: -Date.now() - index, starts_at: start, ends_at: end, packages: selected,
        }));
        setSchedules(current => [...current, ...samples].sort((a, b) => a.starts_at - b.starts_at));
      } else {
        await saveAppBlockSchedules(db, windows, selected, labels);
        setSchedules(await getAppBlockSchedules(db));
      }
      setSelecting(false);
      setQuery('');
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
    if (preview) {
      setSchedules(current => current.filter(row => row.id !== id));
      return;
    }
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

  const activeSchedules = schedules.filter((schedule) => schedule.ends_at > now);
  const nextBlock = activeSchedules.find(block => block.starts_at > now);
  const currentBlock = activeSchedules.find(block => block.starts_at <= now);
  const nextDate = nextBlock ? formatDateKey(new Date(nextBlock.starts_at)) : '';
  const filteredApps = apps.filter((app) => app.label.toLowerCase().includes(query.trim().toLowerCase()));
  const allMatched = filteredApps.length > 0 && filteredApps.every(app => selected.includes(app.packageName));
  const toggleGroup = () => {
    const matches = new Set(filteredApps.map(app => app.packageName));
    setSelected(current => allMatched
      ? current.filter(id => !matches.has(id))
      : [...new Set([...current, ...matches])]);
  };
  const card = { backgroundColor: colors.card, borderColor: colors.cardBorder };
  const selectionColor = { backgroundColor: colors.surfaceHover, borderColor: colors.violet };
  const divider = { borderTopColor: colors.surfaceBorder };
  const label = { color: colors.textSecondary, fontWeight: '600' as const };

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>App Block</Text>
        <MenuButton onPress={onMenu} />
      </View>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {nextBlock
          ? 'Next · ' + (nextDate === today ? 'Today' : formatDateShort(nextDate)) + ' · ' + timeLabel(nextBlock.starts_at)
          : currentBlock ? 'Active until ' + timeLabel(currentBlock.ends_at) : 'No upcoming blocks'}
      </Text>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {preview && <Text style={{ color: colors.textSecondary }}>Preview only. Blocks here are temporary and won’t restrict apps.</Text>}
        {!preview && !appBlockNative && <Text style={{ color: colors.textSecondary }}>App Block requires an installed Android build of Dayfule.</Text>}
        {appBlockNative && enabled === false && <PermissionCard kind="block" onChange={load} />}
        {appBlockNative && enabled === null && <Text style={{ color: colors.textSecondary }}>Checking access…</Text>}
        {!enabled && !!error && <Text style={{ color: colors.danger }}>{error}</Text>}
        {(enabled || preview) && (
          <>
            <View style={[styles.card, card]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Schedule</Text>
              <Text style={label}>Repeat</Text>
              <View style={styles.row}>
                {[false, true].map((week) => (
                  <TouchableOpacity key={String(week)} accessibilityRole="button" accessibilityState={{ selected: repeatWeek === week }}
                    style={[styles.chip, styles.repeat, button, repeatWeek === week && selectionColor]} onPress={() => setRepeatWeek(week)}>
                    <Text style={repeatWeek === week ? { color: colors.violet, fontWeight: '700' } : label}>
                      {week ? 'Daily for 7 days' : 'Once'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={[styles.section, divider, label]}>{repeatWeek ? 'Start date' : 'Date'}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
                {DAYS.map((offset) => {
                  const day = addDaysToDateKey(today, offset);
                  return (
                    <TouchableOpacity key={day} accessibilityRole="button" accessibilityState={{ selected: day === selectedDate }}
                      style={[styles.chip, button, day === selectedDate && selectionColor]} onPress={() => setDate(day)}>
                      <Text style={day === selectedDate ? { color: colors.violet, fontWeight: '700' } : label}>
                        {offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : formatDateShort(day)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <Text style={[styles.section, divider, label]}>Time period</Text>
              <View style={styles.row}>
                {(['start', 'end'] as const).map((kind) => (
                  <TouchableOpacity key={kind} accessibilityRole="button" accessibilityState={{ expanded: editingTime === kind }}
                    style={[styles.chip, styles.timeChoice, button, editingTime === kind && selectionColor]}
                    onPress={() => setEditingTime(editingTime === kind ? null : kind)}>
                    <View style={styles.timeLabel}>
                      <Text style={{ color: colors.textSecondary }}>{kind === 'start' ? 'Start' : overnight ? 'End next day' : 'End'}</Text>
                      <MaterialCommunityIcons name={editingTime === kind ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
                    </View>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>
                      {timeLabel(computeAlarmTriggerMillis('2000-01-01', timeValue(kind === 'start' ? start : end)))}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {editingTime && <TimeStepper minutes={editingTime === 'start' ? start : end} onChange={editingTime === 'start' ? setStart : setEnd} />}
              <Text style={[styles.section, divider, label]}>Apps to block</Text>
              <TouchableOpacity style={[styles.listRow, styles.chip, button, selecting && selectionColor]} accessibilityRole="button" accessibilityState={{ expanded: selecting }}
                onPress={() => setSelecting(!selecting)}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{selected.length ? `${selected.length} selected` : 'Choose one or more apps'}</Text>
                <MaterialCommunityIcons name={selecting ? 'chevron-up' : 'chevron-down'} color={colors.text} size={22} />
              </TouchableOpacity>
              {selected.length > 0 && <View style={styles.selection}>
                {selected.map(id => (
                  <TouchableOpacity key={id} style={[styles.selectedApp, selectionColor]}
                    accessibilityLabel={`Remove ${labels.get(id) ?? id}`}
                    onPress={() => setSelected(current => current.filter(name => name !== id))}>
                    <Text style={{ color: colors.text }}>{labels.get(id) ?? id}</Text>
                    <MaterialCommunityIcons name="close" size={16} color={colors.violet} />
                  </TouchableOpacity>
                ))}
              </View>}
              {selecting && (
                <>
                  <TextInput accessibilityLabel="Search apps" placeholder="Search apps" placeholderTextColor={colors.textMuted}
                    value={query} onChangeText={setQuery} style={[styles.chip, { backgroundColor: colors.surfaceHover, color: colors.text }]} />
                  {filteredApps.length > 0 && <TouchableOpacity style={styles.listRow} accessibilityRole="button" onPress={toggleGroup}>
                    <Text style={{ color: colors.violet, fontWeight: '600' }}>
                      {allMatched ? 'Deselect' : 'Select'} {query.trim() ? 'matches' : 'all apps'} ({filteredApps.length})
                    </Text>
                  </TouchableOpacity>}
                  {filteredApps.length === 0 && <Text style={{ color: colors.textSecondary }}>{!preview && enabled === null ? 'Loading apps…' : 'No matching apps.'}</Text>}
                  {filteredApps.map((app) => {
                    const checked = selected.includes(app.packageName);
                    return (
                      <TouchableOpacity key={app.packageName} style={styles.listRow} accessibilityRole="checkbox"
                        accessibilityState={{ checked }} onPress={() => setSelected((current) => current.includes(app.packageName)
                          ? current.filter((name) => name !== app.packageName) : [...current, app.packageName])}>
                        <Text style={[styles.fill, { color: colors.text }]}>{app.label}</Text>
                        <MaterialCommunityIcons name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'} size={20}
                          color={checked ? colors.violet : colors.textSecondary} />
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity style={[styles.chip, button]} accessibilityRole="button" onPress={() => { setSelecting(false); setQuery(''); }}>
                    <Text style={{ color: colors.text }}>Done choosing apps</Text>
                  </TouchableOpacity>
                </>
              )}
              {!!error && <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{error}</Text>}
              <TouchableOpacity style={[styles.action, button, ((!preview && !enabled) || busy || !selected.length) && styles.disabled]}
                accessibilityRole="button" disabled={(!preview && !enabled) || busy || !selected.length} onPress={() => void save()}>
                <Text style={[styles.actionText, { color: colors.text }]}>{preview ? 'Preview block' : 'Schedule block'}</Text>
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
                    disabled={busy} onPress={() => Alert.alert(
                      'Remove app block?',
                      `This will unblock the selected apps for the period starting ${formatDateShort(startDay)} at ${timeLabel(schedule.starts_at)}.`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Remove', style: 'destructive', onPress: () => void revoke(schedule.id) },
                      ]
                    )}>
                    <Text style={{ color: colors.text }}>Revoke</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  title: { fontSize: 26, fontWeight: '700' },
  subtitle: { paddingHorizontal: 18, marginTop: 4, marginBottom: 14 },
  content: { paddingHorizontal: 18, paddingBottom: 34, gap: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 13, gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 10 },
  fill: { flex: 1, gap: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  chip: { minHeight: 44, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 10 },
  selection: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  selectedApp: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 9, borderRadius: 12, borderWidth: 1 },
  section: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4, paddingTop: 14 },
  repeat: { flex: 1, alignItems: 'center' },
  timeChoice: { flex: 1, paddingVertical: 10, gap: 4 },
  timeLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timeStepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  stepColumn: { alignItems: 'center' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  timeDigit: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  action: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10 },
  actionText: { fontWeight: '700' },
  disabled: { opacity: 0.45 },
});
