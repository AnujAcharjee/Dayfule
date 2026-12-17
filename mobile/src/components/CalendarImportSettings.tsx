import { useCallback, useEffect, useState } from 'react';
import {
  AppState, Linking, PermissionsAndroid, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import type { TasksRepository } from '@/database/tasksRepository';
import {
  calendarPermissionGranted, decodeCalendarSelection, deviceCalendarAvailable, getDeviceCalendars,
  importTodayCalendar, requestDeviceCalendarAccess, type DeviceCalendar,
} from '@/utils/deviceCalendar';

export function CalendarImportSettings({ repo, onChange }: {
  repo: TasksRepository;
  onChange: () => void;
}) {
  const { colors, mode } = useTheme();
  const [calendars, setCalendars] = useState<DeviceCalendar[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [granted, setGranted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(deviceCalendarAvailable);
  const [message, setMessage] = useState('');

  const refreshCalendars = useCallback(async () => {
    const access = await calendarPermissionGranted();
    setGranted(access);
    setCalendars(access ? await getDeviceCalendars() : []);
  }, []);

  useEffect(() => {
    if (!deviceCalendarAvailable) return;
    const refresh = () => {
      void refreshCalendars()
        .catch(() => setMessage('Could not read the device calendars.'))
        .finally(() => setLoading(false));
    };
    void repo.getSetting('calendarImport').then((value) => setSaved(decodeCalendarSelection(value)))
      .catch(() => setMessage('Could not read your saved calendar selection.'));
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [repo, refreshCalendars]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch {
      setMessage('Calendar import could not finish. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const selected = draft ?? saved;
  const selectedVisible = calendars.filter(({ id }) => selected.includes(id)).map(({ id }) => id);
  const active = saved.length > 0;
  const canSave = selectedVisible.length > 0 && !busy && !loading;

  return (
    <View style={styles.content}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
        <Text style={[styles.title, { color: colors.text }]}>Calendar events in Today</Text>
        <Text style={[styles.copy, { color: colors.textSecondary }]}>
          Open Dayfule to import today’s events from calendars already synced to your phone. Imports use
          read-only access, stay on this device, and hide event details from the widget and Year Rewind export.
        </Text>
      </View>

      {!deviceCalendarAvailable ? (
        <Text style={[styles.copy, { color: colors.textSecondary }]}>
          Calendar import is available in the installed Dayfule Android app.
        </Text>
      ) : loading ? (
        <Text accessibilityLiveRegion="polite" style={[styles.copy, { color: colors.textSecondary }]}>
          Checking calendar access…
        </Text>
      ) : granted ? (
        <View style={styles.content}>
          {calendars.length === 0 ? (
            <Text style={[styles.copy, { color: colors.textSecondary }]}>
              No calendars are visible on this device. Check that your calendar is synced and visible in your phone’s Calendar app.
            </Text>
          ) : (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
              <Text style={[styles.title, { color: colors.text }]}>Choose calendars</Text>
              {calendars.map(({ id, name, account }) => {
                const checked = selected.includes(id);
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked, disabled: busy }}
                    disabled={busy}
                    onPress={() => setDraft(checked ? selected.filter((value) => value !== id) : [...selected, id])}
                    style={styles.row}
                  >
                    <View style={styles.rowText}>
                      <Text style={[styles.label, { color: colors.text }]}>{name || 'Calendar'}</Text>
                      {account && <Text style={[styles.copy, { color: colors.textSecondary }]}>{account}</Text>}
                    </View>
                    <MaterialCommunityIcons
                      name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'}
                      color={checked ? (mode === 'dark' ? '#65BAFF' : '#1769AA') : colors.textSecondary}
                      size={23}
                    />
                  </Pressable>
                );
              })}
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            disabled={!canSave}
            style={[styles.primary, { opacity: canSave ? 1 : 0.5 }]}
            onPress={() => void run(async () => {
              await repo.setSetting('calendarImport', JSON.stringify(selectedVisible));
              setSaved(selectedVisible);
              setDraft(null);
              const added = await importTodayCalendar(repo);
              onChange();
              setMessage(added > 0 ? `Added ${added} to Today.` : 'Import is on. No new tasks added today.');
            })}
          >
            <Text style={styles.primaryText}>{active ? 'Save & import today' : 'Enable & import today'}</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={styles.primary}
          onPress={() => void run(async () => {
            const result = await requestDeviceCalendarAccess();
            if (result === PermissionsAndroid.RESULTS.GRANTED) await refreshCalendars();
            else setMessage('Allow calendar access in Android settings to choose calendars.');
          })}
        >
          <Text style={styles.primaryText}>Allow read-only access</Text>
        </Pressable>
      )}

      {deviceCalendarAvailable && !loading && !granted && (
        <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings().catch(() => {
          setMessage('Open Android settings and find Dayfule’s app permissions.');
        })} style={styles.secondary}>
          <Text style={[styles.label, { color: colors.text }]}>Open app settings</Text>
        </Pressable>
      )}
      {active && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={styles.secondary}
          onPress={() => void run(async () => {
            await repo.setSetting('calendarImport', '[]');
            setSaved([]);
            setDraft(null);
            setMessage('Import is off. Previously imported tasks remain in Dayfule.');
          })}
        >
          <Text style={[styles.label, { color: colors.text }]}>Turn off calendar import</Text>
        </Pressable>
      )}
      {message !== '' && (
        <Text accessibilityLiveRegion="polite" style={[styles.copy, { color: colors.textSecondary }]}>
          {message}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14 },
  card: { gap: 10, padding: 16, borderWidth: 1, borderRadius: 18 },
  title: { fontSize: 16, fontWeight: '700' },
  label: { fontSize: 14, fontWeight: '600' },
  copy: { fontSize: 14, lineHeight: 21 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 48, paddingVertical: 5 },
  rowText: { flex: 1 },
  primary: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 14, backgroundColor: '#0865C0' },
  primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  secondary: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
});
