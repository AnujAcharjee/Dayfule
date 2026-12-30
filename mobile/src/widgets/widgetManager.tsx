import React from 'react';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { TasksRepository } from '@/database/tasksRepository';
import type { ThemeMode } from '@/types';
import { loadTodayWidgetSnapshot } from './todayWidgetSnapshot';

// Check if running in a standalone / development build on Android (not in Expo Go sandbox)
export const isWidgetSupported =
  Platform.OS === 'android' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

/**
 * Registers the Android Widget Task Handler at startup.
 * Safely bypassed in Expo Go to prevent native runtime crashes.
 */
export function registerWidgets(): void {
  if (!isWidgetSupported) {
    return;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Register synchronously only when the Android widget module is available.
    const { registerWidgetTaskHandler } = require('react-native-android-widget');
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- The handler also loads the Android widget module.
    const { widgetTaskHandler } = require('./widgetTaskHandler');
    registerWidgetTaskHandler(widgetTaskHandler);
  } catch (err) {
    console.warn('[Widgets] Registration skipped or failed:', err);
  }
}

/**
 * Synchronizes today's tasks and status to the Android Home Screen Widget.
 */
export async function syncTodayWidget(
  repo: TasksRepository,
  mode: ThemeMode
): Promise<void> {
  if (!isWidgetSupported) {
    return;
  }

  try {
    const [{ requestWidgetUpdate }, { TodayWidget }, snapshot] = await Promise.all([
      import('react-native-android-widget'),
      import('./TodayWidget'),
      loadTodayWidgetSnapshot(repo, mode),
    ]);

    await requestWidgetUpdate({
      widgetName: 'TodayWidget',
      renderWidget: () => <TodayWidget {...snapshot} />,
    });
  } catch (err) {
    console.warn('[Widgets] Failed to synchronize widget:', err);
  }
}

/**
 * Requests the Android system to pin the Today widget to the user's home screen.
 * Returns true if request was handed off to Android system, false otherwise.
 */
export async function pinTodayWidget(): Promise<boolean> {
  if (!isWidgetSupported) {
    return false;
  }

  try {
    const { requestPinWidget } = await import('react-native-android-widget');
    await requestPinWidget({
      widgetName: 'TodayWidget',
    });
    return true;
  } catch (err) {
    console.warn('[Widgets] Pin widget request failed:', err);
    return false;
  }
}
