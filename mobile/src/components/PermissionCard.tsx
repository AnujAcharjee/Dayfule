import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { appBlockNative } from '@/utils/appBlockManager';
import { calendarPermissionGranted, deviceCalendarAvailable, requestDeviceCalendarAccess } from '@/utils/deviceCalendar';
import { prepareReminder, reminderAccessGranted } from '@/utils/dailyReminder';
import {
  isNativeWakeAlarmAvailable, areAlarmNotificationsEnabled, canScheduleExactAlarms, canUseFullScreenAlarms,
  openAlarmNotificationSettings, openExactAlarmSettings, openFullScreenAlarmSettings, prepareWakeAlarmPermissions,
} from '@/utils/wakeAlarmManager';

const permissions = {
  reminder: {
    title: 'Notifications',
    explanation: 'Daily Reminders use local notifications to prompt you to plan or review your day. They don’t include task titles or notes.',
    check: reminderAccessGranted,
    request: prepareReminder,
  },
  alarm: {
    title: 'Alarm notifications',
    explanation: 'Notifications let you stop a ringing alarm. The alert shows the time, not your task list.',
    check: areAlarmNotificationsEnabled,
    request: prepareWakeAlarmPermissions,
  },
  exact: {
    title: 'Alarms & reminders',
    explanation: 'Android needs this access to ring at the time you choose, even when Dayfule is closed. The schedule stays on your device.',
    check: canScheduleExactAlarms,
    request: openExactAlarmSettings,
  },
  screen: {
    title: 'Full-screen alerts',
    explanation: 'Show the alarm and its stop button over the lock screen. This permission doesn’t unlock your phone.',
    check: canUseFullScreenAlarms,
    request: openFullScreenAlarmSettings,
  },
  calendar: {
    title: 'Calendar events',
    explanation: 'Choose calendars to turn today’s events into tasks. Dayfule reads event details on your phone and can’t change your calendar.',
    check: calendarPermissionGranted,
    request: requestDeviceCalendarAccess,
  },
  block: {
    title: 'App Block · Accessibility',
    explanation: 'In Android Accessibility settings, select Dayfule App Block and allow access. Android may call this full control. Dayfule checks which app is open to enforce blocks. It cannot read screen content and keeps no usage history.',
    check: async () => !!await appBlockNative?.isEnabled(),
    request: async () => appBlockNative?.openSettings(),
  },
};

export type PermissionKind = keyof typeof permissions;

export const alarmPermissions: PermissionKind[] = Platform.OS === 'android'
  ? ['alarm', 'exact', 'screen']
  : ['alarm'];

function available(kind: PermissionKind) {
  if (kind === 'calendar') return deviceCalendarAvailable;
  if (kind === 'block') return !!appBlockNative;
  if (kind === 'exact' || kind === 'screen') return isNativeWakeAlarmAvailable();
  return true;
}

export function PermissionCard({ kind, onChange }: { kind: PermissionKind; onChange?: () => void }) {
  const { colors, button } = useTheme();
  const [granted, setGranted] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const permission = permissions[kind];
  const supported = available(kind);
  const refresh = useCallback(async () => {
    const allowed = await permission.check().catch(() => false);
    setGranted(allowed);
    if (allowed) setMessage('');
    return allowed;
  }, [permission]);

  useEffect(() => {
    if (!supported) return;
    void Promise.resolve().then(refresh);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void refresh();
        onChange?.();
      }
    });
    return () => sub.remove();
  }, [refresh, onChange, supported]);

  async function openSettings() {
    try {
      if (kind === 'alarm' && await openAlarmNotificationSettings()) return;
      if (kind === 'block' || kind === 'screen' || kind === 'exact') {
        await permission.request();
        return;
      }
      await Linking.openSettings();
    } catch {
      setMessage('Open the device Settings app and look for Dayfule.');
    }
  }

  async function request() {
    setBusy(true);
    try {
      await permission.request();
      const allowed = await refresh();
      onChange?.();
      if (!allowed) setMessage('If access is still off, enable it in system settings and return here.');
    } catch {
      setMessage('Could not open permission settings. Try again or open system settings.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.card, { borderColor: colors.surfaceBorder, backgroundColor: colors.surface }]}>
      <View style={styles.row}>
        <MaterialCommunityIcons name={granted ? 'check-circle' : 'shield-outline'} size={20}
          color={granted ? colors.teal : colors.textSecondary} />
        <Text style={[styles.title, { color: colors.text }]}>{permission.title}</Text>
      </View>
      <Text style={[styles.body, { color: colors.textSecondary }]}>{permission.explanation}</Text>
      {!supported ? (
        <Text style={{ color: colors.textSecondary }}>Requires an installed Android build of Dayfule.</Text>
      ) : granted ? (
        <View style={styles.row}>
          <Text style={{ color: colors.teal, flex: 1 }}>Allowed</Text>
          <Pressable accessibilityRole="button" onPress={() => void openSettings()} style={styles.action}>
            <Text style={{ color: colors.text }}>Manage access</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {granted === false && <Text style={{ color: colors.textSecondary }}>Off</Text>}
          <Pressable accessibilityRole="button" disabled={busy || granted === undefined}
            style={[styles.action, button]} onPress={() => void request()}>
            <Text style={{ color: colors.text, fontWeight: '600' }}>
              {busy || granted === undefined ? 'Checking…' : kind === 'block' ? 'Open Accessibility settings' : kind === 'calendar' ? 'Allow calendar access' : 'Allow ' + permission.title.toLowerCase()}
            </Text>
          </Pressable>
          {!!message && <>
            <Text style={{ color: colors.textSecondary }}>{message}</Text>
            <Pressable onPress={() => void openSettings()}>
              <Text style={{ color: colors.teal }}>Open system settings</Text>
            </Pressable>
          </>}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 21 },
  action: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
