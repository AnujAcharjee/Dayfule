import React from 'react';
import { Appearance } from 'react-native';
import { resolveThemeMode } from '@/utils/colors';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { TodayWidget } from './TodayWidget';
import { openDatabaseAsync } from 'expo-sqlite';
import { TasksRepository } from '@/database/tasksRepository';
import { loadTodayWidgetSnapshot } from './todayWidgetSnapshot';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const { widgetAction, renderWidget } = props;

  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      try {
        const db = await openDatabaseAsync('dayfule.db', { useNewConnection: true });
        try {
          const snapshot = await loadTodayWidgetSnapshot(new TasksRepository(db));
          renderWidget(<TodayWidget {...snapshot} />);
        } finally {
          await db.closeAsync();
        }
      } catch {
        renderWidget(<TodayWidget mode={resolveThemeMode(undefined, Appearance.getColorScheme())} tasks={[]} />);
      }
      break;

    case 'WIDGET_CLICK':
      // App launch via OPEN_APP is handled natively
      break;

    case 'WIDGET_DELETED':
      break;
  }
}
