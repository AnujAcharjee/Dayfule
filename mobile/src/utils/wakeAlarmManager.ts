import { Platform, Vibration } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { WakeAlarm } from '@/types';
import { computeAlarmTriggerMillis } from './dateUtils';
import { formatTimeHmLabel } from '@/database/tasksRepository';

interface WakeAlarmNativeModule {
  isNativeSupported(): boolean;
  canScheduleExactAlarms(): Promise<boolean>;
  areNotificationsEnabled(): Promise<boolean>;
  canUseFullScreenIntent(): Promise<boolean>;
  openExactAlarmSettings(): Promise<boolean>;
  openFullScreenIntentSettings(): Promise<boolean>;
  openNotificationSettings(): Promise<boolean>;
  scheduleAlarm(alarmId: string, triggerAtMillis: number, label: string): Promise<boolean>;
  cancelAlarm(alarmId: string): Promise<boolean>;
  getScheduledAlarmIds?(): Promise<string[]>;
  startInAppRing(alarmId: string, label: string): Promise<boolean>;
  stopRinging(): Promise<boolean>;
  getActiveRingingAlarm(): Promise<{ alarmId: string; label: string } | null>;
  consumePendingAlarmAction(): Promise<{ alarmId: string; stoppedAtMillis: number } | null>;
  addListener?: (
    eventName: string,
    listener: (payload: Record<string, unknown>) => void
  ) => { remove(): void };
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
    return false;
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

export async function areAlarmNotificationsEnabled(): Promise<boolean> {
  if (isNativeWakeAlarmAvailable() && nativeModule) {
    try {
      return await nativeModule.areNotificationsEnabled();
    } catch {
      return false;
    }
  }
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return false;
  if (Platform.OS !== 'android') return true;
  const channel = await Notifications.getNotificationChannelAsync(WAKE_FALLBACK_CHANNEL_ID);
  return channel?.importance !== AndroidImportance.NONE;
}

export async function canUseFullScreenAlarms(): Promise<boolean> {
  if (!isNativeWakeAlarmAvailable() || !nativeModule) return true;
  try {
    return await nativeModule.canUseFullScreenIntent();
  } catch {
    return false;
  }
}

export async function openFullScreenAlarmSettings(): Promise<boolean> {
  if (!isNativeWakeAlarmAvailable() || !nativeModule) return false;
  try {
    return await nativeModule.openFullScreenIntentSettings();
  } catch {
    return false;
  }
}

export async function openAlarmNotificationSettings(): Promise<boolean> {
  if (!isNativeWakeAlarmAvailable() || !nativeModule) return false;
  try {
    return await nativeModule.openNotificationSettings();
  } catch {
    return false;
  }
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

export async function alarmAccessGranted() {
  const access = await Promise.all([
    areAlarmNotificationsEnabled(), canScheduleExactAlarms(), canUseFullScreenAlarms(),
  ]);
  return access.every(Boolean);
}

async function scheduleSingleSystemAlarm(alarm: WakeAlarm): Promise<boolean> {
  if (alarm.status !== 'scheduled') return false;
  const triggerMs = computeAlarmTriggerMillis(alarm.date_str, alarm.time_hm);
  if (triggerMs <= Date.now()) return false;

  const label = `Wake Up · ${formatTimeHmLabel(alarm.time_hm)}`;

  if (isNativeWakeAlarmAvailable() && nativeModule) {
    try {
      if (!await alarmAccessGranted()) return false;
      return await nativeModule.scheduleAlarm(alarm.id, triggerMs, label);
    } catch {
      return false;
    }
  }

  try {
    if (!await alarmAccessGranted()) return false;
    await Notifications.scheduleNotificationAsync({
      identifier: alarm.id,
      content: {
        title: 'Wake Up Alarm',
        body: `${label} · Open Dayfule to turn off the alarm`,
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

export async function cancelSystemAlarm(alarmId: string): Promise<boolean> {
  let nativeCancelled = true;
  if (isNativeWakeAlarmAvailable() && nativeModule) {
    nativeCancelled = await nativeModule.cancelAlarm(alarmId).catch(() => false);
  }
  const notificationCancelled = await Notifications.cancelScheduledNotificationAsync(alarmId).then(() => true, () => false);
  return nativeCancelled && (isNativeWakeAlarmAvailable() || notificationCancelled);
}

export async function reconcileSystemAlarms(alarms: WakeAlarm[]): Promise<Set<string>> {
  const allowed = await alarmAccessGranted().catch(() => false);
  const useNative = isNativeWakeAlarmAvailable();
  const now = Date.now();
  const desired = allowed ? alarms.filter(alarm => alarm.status === 'scheduled') : [];
  const desiredIds = new Set(desired.map(alarm => alarm.id));

  if (useNative && nativeModule) {
    const registered = await nativeModule.getScheduledAlarmIds?.().catch(() => undefined);
    const idsToCheck = registered ?? alarms.map(alarm => alarm.id);
    for (const id of idsToCheck) {
      if (!desiredIds.has(id)) await cancelSystemAlarm(id);
    }
  }

  try {
    const scheduledNotifs = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduledNotifs
        .filter((req) => req.content.data?.kind === WAKE_ALARM_NOTIFICATION_KIND)
        .filter((req) => useNative || !desiredIds.has(String(req.content.data?.alarmId ?? req.identifier)))
        .map((req) => Notifications.cancelScheduledNotificationAsync(req.identifier))
    );
  } catch {
    // Ignore notification listing errors
  }

  const scheduledIds = new Set<string>();
  for (const alarm of desired) {
    if (computeAlarmTriggerMillis(alarm.date_str, alarm.time_hm) > now && await scheduleSingleSystemAlarm(alarm)) {
      scheduledIds.add(alarm.id);
    }
  }
  return scheduledIds;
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

export async function getActiveNativeRingingAlarm(): Promise<{
  alarmId: string;
  label: string;
} | null> {
  if (!isNativeWakeAlarmAvailable() || !nativeModule) return null;
  try {
    return await nativeModule.getActiveRingingAlarm();
  } catch {
    return null;
  }
}

export function listenForNativeAlarmEvents(
  onRinging: (alarmId: string) => void,
  onStopped: (alarmId: string, stoppedAtMillis: number) => void
): () => void {
  if (!isNativeWakeAlarmAvailable() || !nativeModule?.addListener) {
    return () => {};
  }
  const ringSub = nativeModule.addListener('onAlarmRinging', (payload) => {
    const alarmId = typeof payload?.alarmId === 'string' ? payload.alarmId : '';
    if (alarmId) onRinging(alarmId);
  });
  const stopSub = nativeModule.addListener('onAlarmStopped', (payload) => {
    const alarmId = typeof payload?.alarmId === 'string' ? payload.alarmId : '';
    const stoppedAt =
      typeof payload?.stoppedAtMillis === 'number' ? payload.stoppedAtMillis : Date.now();
    if (alarmId) onStopped(alarmId, stoppedAt);
  });
  return () => {
    ringSub.remove();
    stopSub.remove();
  };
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
