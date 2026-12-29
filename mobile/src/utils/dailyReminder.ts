import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { formatDateKey } from './dateUtils';

const channelId = 'daily-review';
const reviewKind = 'daily-review';
const morningKind = 'daily-plan';

export type ReminderSlot = 'morning' | 'evening';

const SLOT_CONFIG: Record<
  ReminderSlot,
  { kind: string; hour: number; minute: number; body: string }
> = {
  morning: {
    kind: morningKind,
    hour: 8,
    minute: 0,
    body: 'Plan today’s tasks.',
  },
  evening: {
    kind: reviewKind,
    hour: 23,
    minute: 0,
    body: 'Review today’s tasks.',
  },
};

export const reminderSupported = Platform.OS === 'android' || Platform.OS === 'ios';

if (reminderSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function prepareReminder() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Daily reminder',
      importance: AndroidImportance.HIGH,
      enableVibrate: true,
      vibrationPattern: [0, 250, 150, 250],
    });
  }
  const permission = await Notifications.getPermissionsAsync();
  const granted = permission.granted || (await Notifications.requestPermissionsAsync()).granted;
  return granted && await reminderAccessGranted();
}

export async function reminderAccessGranted() {
  if (!(await Notifications.getPermissionsAsync()).granted) return false;
  if (Platform.OS !== 'android') return true;
  const channel = await Notifications.getNotificationChannelAsync(channelId);
  return channel?.importance !== AndroidImportance.NONE;
}

export async function scheduledReminders(slot: ReminderSlot = 'evening') {
  const targetKind = SLOT_CONFIG[slot].kind;
  return (await Notifications.getAllScheduledNotificationsAsync()).filter(
    (request) => request.content.data?.kind === targetKind && !request.content.data.test
  );
}

export async function reminderDeliveryStatus() {
  if (!(await Notifications.getPermissionsAsync()).granted) {
    return 'Notifications are blocked in system settings.';
  }
  if (Platform.OS === 'android') {
    const channel = await Notifications.getNotificationChannelAsync(channelId);
    if (channel?.importance === AndroidImportance.NONE) {
      return 'The Daily reminder notification channel is blocked.';
    }
    if (channel && !channel.enableVibrate) {
      return 'Vibration is disabled for the Daily reminder channel.';
    }
  }
  return '';
}

export async function reconcileReminder(
  enabled: boolean,
  slot: ReminderSlot = 'evening'
) {
  const cfg = SLOT_CONFIG[slot];
  const [pending, permission] = await Promise.all([
    scheduledReminders(slot),
    reminderAccessGranted(),
  ]);
  if (!enabled || !permission) {
    await Promise.all(
      pending.map(({ identifier }) =>
        Notifications.cancelScheduledNotificationAsync(identifier)
      )
    );
    return;
  }
  await Promise.all(
    pending
      .slice(1)
      .map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier))
  );
  if (pending.length === 0) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Dayfule',
        body: cfg.body,
        sound: 'default',
        data: { kind: cfg.kind },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: cfg.hour,
        minute: cfg.minute,
        channelId,
      },
    });
  }
}

export async function sendTestReminder(slot: ReminderSlot = 'morning') {
  if (!await reminderAccessGranted()) throw new Error('Enable notifications first.');
  const cfg = SLOT_CONFIG[slot];
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Dayfule',
      body: `${cfg.body} (Test)`,
      sound: 'default',
      data: { kind: cfg.kind, test: true },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 3,
      channelId,
    },
  });
}

export function listenForDailyReview(open: (date: string) => void) {
  const handle = (response: Notifications.NotificationResponse | null) => {
    const notification = response?.notification;
    if (!notification) return;
    const data = notification.request.content.data;
    const msgKind = data?.kind;
    if (msgKind !== reviewKind && msgKind !== morningKind) return;

    const due = new Date(notification.date);
    // An evening reminder delivered shortly after midnight belongs to the prior evening.
    if (msgKind === reviewKind && !data?.test && due.getHours() < 4) {
      due.setDate(due.getDate() - 1);
    }
    if (Number.isFinite(due.getTime())) open(formatDateKey(due));
    Notifications.clearLastNotificationResponse();
  };
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  handle(Notifications.getLastNotificationResponse());
  return () => subscription.remove();
}
