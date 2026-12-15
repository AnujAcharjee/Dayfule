import { Platform, Vibration } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { WakeAlarm } from '@/types';
import { parseDateKey } from './dateUtils';
import { formatTimeHmLabel } from '@/database/tasksRepository';

interface WakeAlarmNativeModule {
  isNativeSupported(): boolean;
  canScheduleExactAlarms(): Promise<boolean>;
  openExactAlarmSettings(): Promise<boolean>;
  scheduleAlarm(alarmId: string, triggerAtMillis: number, label: string): Promise<boolean>;
  cancelAlarm(alarmId: string): Promise<boolean>;
  startInAppRing(alarmId: string, label: string): Promise<boolean>;
  stopRinging(): Promise<boolean>;
  consumePendingAlarmAction(): Promise<{ alarmId: string; stoppedAtMillis: number } | null>;
}

const WAKE_FALLBACK_CHANNEL_ID = 'dayfule-wake-alarm';
export const WAKE_ALARM_NOTIFICATION_KIND = 'wake-alarm';

const nativeModule =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<WakeAlarmNativeModule>('WakeAlarmModule')
    : null;

export function isNativeWakeAlarmAvailable(): boolean {
  try {
    return Platform.OS === 'android' && nativeModule?.isNativeSupported() === true;
  } catch {
    return false;
  }
}

export async function canScheduleExactAlarms(): Promise<boolean> {
  if (!isNativeWakeAlarmAvailable() || !nativeModule) return true;
  try {
    return await nativeModule.canScheduleExactAlarms();
  } catch {
    return true;
  }
}

export async function openExactAlarmSettings(): Promise<boolean> {
  if (!isNativeWakeAlarmAvailable() || !nativeModule) return false;
  try {
    return await nativeModule.openExactAlarmSettings();
  } catch {
    return false;
  }
}

export function computeAlarmTriggerMillis(dateStr: string, timeHm: string): number {
  const [hh, mm] = timeHm.split(':').map(Number);
  const d = parseDateKey(dateStr);
  d.setHours(hh, mm, 0, 0);
  return d.getTime();
}

export async function prepareWakeAlarmPermissions(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(WAKE_FALLBACK_CHANNEL_ID, {
      name: 'Wake Up Alarm Alerts',
      importance: AndroidImportance.MAX,
      enableVibrate: true,
      vibrationPattern: [0, 700, 400, 700],
      sound: 'default',
    });
  }
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function scheduleSingleSystemAlarm(alarm: WakeAlarm): Promise<boolean> {
  if (alarm.status !== 'scheduled') return false;
  const triggerMs = computeAlarmTriggerMillis(alarm.date_str, alarm.time_hm);
  if (triggerMs <= Date.now()) return false;

  const label = `Wake Up · ${formatTimeHmLabel(alarm.time_hm)}`;

  if (isNativeWakeAlarmAvailable() && nativeModule) {
    try {
      return await nativeModule.scheduleAlarm(alarm.id, triggerMs, label);
    } catch {
      return false;
    }
  }

  try {
    await prepareWakeAlarmPermissions();
    await Notifications.scheduleNotificationAsync({
      identifier: alarm.id,
      content: {
        title: 'Wake Up Alarm',
        body: `${label} · Turn off & solve 5-digit math within 10 min`,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { kind: WAKE_ALARM_NOTIFICATION_KIND, alarmId: alarm.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(triggerMs),
        channelId: WAKE_FALLBACK_CHANNEL_ID,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelSystemAlarm(alarmId: string): Promise<void> {
  if (isNativeWakeAlarmAvailable() && nativeModule) {
    try {
      await nativeModule.cancelAlarm(alarmId);
    } catch {
      // Ignore native cancel errors
    }
  }
  try {
    await Notifications.cancelScheduledNotificationAsync(alarmId);
  } catch {
    // Ignore if not scheduled via Notifications
  }
}

export async function reconcileSystemAlarms(alarms: WakeAlarm[]): Promise<void> {
  const activeIds = new Set(
    alarms
      .filter((a) => a.status === 'scheduled' && computeAlarmTriggerMillis(a.date_str, a.time_hm) > Date.now())
      .map((a) => a.id)
  );

  try {
    const scheduledNotifs = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduledNotifs
        .filter((req) => req.content.data?.kind === WAKE_ALARM_NOTIFICATION_KIND)
        .filter((req) => !activeIds.has(String(req.content.data?.alarmId ?? req.identifier)))
        .map((req) => Notifications.cancelScheduledNotificationAsync(req.identifier))
    );
  } catch {
    // Ignore notification listing errors
  }

  for (const alarm of alarms) {
    if (activeIds.has(alarm.id)) {
      await scheduleSingleSystemAlarm(alarm);
    }
  }
}

export async function startAlarmSoundAndVibration(alarmId: string, label: string): Promise<void> {
  if (isNativeWakeAlarmAvailable() && nativeModule) {
    try {
      await nativeModule.startInAppRing(alarmId, label);
      return;
    } catch {
      // Fall back to JS vibration
    }
  }
  try {
    Vibration.vibrate([0, 700, 450], true);
  } catch {
    // Ignore on unsupported platforms
  }
}

export async function stopAlarmSoundAndVibration(): Promise<void> {
  if (isNativeWakeAlarmAvailable() && nativeModule) {
    try {
      await nativeModule.stopRinging();
    } catch {
      // Ignore
    }
  }
  try {
    Vibration.cancel();
  } catch {
    // Ignore
  }
}

export async function consumePendingNativeStop(): Promise<{
  alarmId: string;
  stoppedAtMillis: number;
} | null> {
  if (!isNativeWakeAlarmAvailable() || !nativeModule) return null;
  try {
    return await nativeModule.consumePendingAlarmAction();
  } catch {
    return null;
  }
}

export function listenForWakeAlarmNotifications(
  onTriggerAlarm: (alarmId: string) => void
): () => void {
  const handleData = (data: Record<string, unknown> | undefined) => {
    if (data?.kind !== WAKE_ALARM_NOTIFICATION_KIND) return;
    const alarmId = typeof data.alarmId === 'string' ? data.alarmId : '';
    if (alarmId) onTriggerAlarm(alarmId);
  };

  const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
    handleData(response.notification.request.content.data as Record<string, unknown> | undefined);
    Notifications.clearLastNotificationResponse();
  });

  const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
    handleData(notification.request.content.data as Record<string, unknown> | undefined);
  });

  const last = Notifications.getLastNotificationResponse();
  if (last) {
    handleData(last.notification.request.content.data as Record<string, unknown> | undefined);
    Notifications.clearLastNotificationResponse();
  }

  return () => {
    responseSub.remove();
    receivedSub.remove();
  };
}
