import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { TodayWidget } from './TodayWidget';
import { openDatabaseAsync } from 'expo-sqlite';
import { TasksRepository } from '@/database/tasksRepository';
import { getTodayKey } from '@/utils/dateUtils';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const { widgetAction, renderWidget } = props;

  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      try {
        const db = await openDatabaseAsync('dayfule.db', { useNewConnection: true });
        try {
          const repo = new TasksRepository(db);
          const today = getTodayKey();
          const [tasks, isBreak, isExam, privacy] = await Promise.all([
            repo.getTasksByDate(today), repo.isBreakDay(today), repo.isExamDay(today), repo.getSetting('privateWidget'),
          ]);
          renderWidget(<TodayWidget tasks={tasks.map(({ id, title, completed, is_calendar_import }) => ({
            id, title: privacy === 'on' ? 'Task' : is_calendar_import ? 'Calendar event' : title, completed,
          }))} isBreak={isBreak} isExam={isExam} />);
        } finally {
          await db.closeAsync();
        }
      } catch {
        renderWidget(<TodayWidget tasks={[]} />);
      }
      break;

    case 'WIDGET_CLICK':
      // App launch via OPEN_APP is handled natively
      break;

    case 'WIDGET_DELETED':
      break;
  }
}
