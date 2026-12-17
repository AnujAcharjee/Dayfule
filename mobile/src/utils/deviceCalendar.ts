import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { TasksRepository } from '@/database/tasksRepository';
import { formatDateKey } from './dateUtils';

export interface DeviceCalendar {
  id: string;
  name: string;
  account: string | null;
}

interface DeviceEvent {
  key: string;
  title: string;
  start: number;
  allDay: boolean;
}

const deviceCalendar = Platform.OS === 'android' ? requireOptionalNativeModule<{
  getCalendars(): Promise<DeviceCalendar[]>;
  getEvents(ids: string[], dayStart: number, dayEnd: number, utcStart: number, utcEnd: number): Promise<DeviceEvent[]>;
}>('DayfuleDeviceCalendar') : null;

const permission = PermissionsAndroid.PERMISSIONS.READ_CALENDAR;
export const deviceCalendarAvailable = deviceCalendar !== null;

export async function calendarPermissionGranted() {
  return deviceCalendarAvailable && PermissionsAndroid.check(permission);
}

export function requestDeviceCalendarAccess() {
  return PermissionsAndroid.request(permission);
}

export async function getDeviceCalendars() {
  return deviceCalendar ? deviceCalendar.getCalendars() : [];
}

export function decodeCalendarSelection(value: string | undefined): string[] {
  try {
    const ids: unknown = JSON.parse(value ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export async function importTodayCalendar(repo: TasksRepository): Promise<number> {
  if (!deviceCalendar) return 0;
  const selection = await repo.getSetting('calendarImport');
  const ids = decodeCalendarSelection(selection);
  if (!selection || ids.length === 0 || !await calendarPermissionGranted()) return 0;

  const today = new Date();
  const dayKey = formatDateKey(today);
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();
  const dayStart = new Date(year, month, day).getTime();
  const dayEnd = new Date(year, month, day + 1).getTime();
  const events = await deviceCalendar.getEvents(
    ids, dayStart, dayEnd, Date.UTC(year, month, day), Date.UTC(year, month, day + 1)
  );
  return repo.importCalendarTasks(dayKey, selection, events.map((event) => {
    const title = event.title.trim() || 'Calendar event';
    const time = event.allDay || event.start < dayStart ? '' : new Date(event.start).toLocaleTimeString(
      undefined, { hour: 'numeric', minute: '2-digit' }
    );
    return { key: event.key, title: (time ? `${time} · ${title}` : title).slice(0, 200) };
  }));
}
