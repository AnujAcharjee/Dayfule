import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { formatDateKey } from './dateUtils';

const channelId = 'daily-review';
const kind = 'daily-review';

export const reminderSupported = Platform.OS === 'android' || Platform.OS === 'ios';

if (reminderSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
  });
}

const content = {
  title: 'Dayfule', body: 'Review today’s tasks.', sound: 'default',
  data: { kind },
};

export async function prepareReminder() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Daily reminder', importance: AndroidImportance.HIGH,
      enableVibrate: true, vibrationPattern: [0, 250, 150, 250],
    });
  }
  const permission = await Notifications.getPermissionsAsync();
  return permission.granted || (await Notifications.requestPermissionsAsync()).granted;
}

export async function scheduledReminders() {
  return (await Notifications.getAllScheduledNotificationsAsync())
    .filter((request) => request.content.data?.kind === kind && !request.content.data.test);
}

export async function reminderDeliveryStatus() {
  if (!(await Notifications.getPermissionsAsync()).granted) return 'Notifications are blocked in system settings.';
  if (Platform.OS === 'android') {
    const channel = await Notifications.getNotificationChannelAsync(channelId);
    if (channel?.importance === AndroidImportance.NONE) return 'The Daily reminder notification channel is blocked.';
    if (channel && !channel.enableVibrate) return 'Vibration is disabled for the Daily reminder channel.';
  }
  return '';
}

export async function reconcileReminder(enabled: boolean) {
  const [pending, permission] = await Promise.all([
    scheduledReminders(), Notifications.getPermissionsAsync(),
  ]);
  if (!enabled || !permission.granted) {
    await Promise.all(pending.map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)));
    return;
  }
  await Promise.all(pending.slice(1).map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)));
  if (pending.length === 0) {
    await Notifications.scheduleNotificationAsync({
      content,
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 23, minute: 0, channelId },
    });
  }
}

export async function sendTestReminder() {
  await Notifications.scheduleNotificationAsync({
    content: { ...content, body: 'This is your daily reminder test.', data: { kind, test: true } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId },
  });
}

export function listenForDailyReview(open: (date: string) => void) {
  const handle = (response: Notifications.NotificationResponse | null) => {
    const notification = response?.notification;
    if (notification?.request.content.data?.kind !== kind) return;
    const due = new Date(notification.date);
    // A delivery shortly after midnight belongs to the prior evening.
    if (!notification.request.content.data.test && due.getHours() < 4) due.setDate(due.getDate() - 1);
    if (Number.isFinite(due.getTime())) open(formatDateKey(due));
    Notifications.clearLastNotificationResponse();
  };
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  handle(Notifications.getLastNotificationResponse());
  return () => subscription.remove();
}
