import { Appearance } from 'react-native';
import type { TasksRepository } from '@/database/tasksRepository';
import type { ThemeMode } from '@/types';
import { resolveThemeMode } from '@/utils/colors';
import { getTodayKey } from '@/utils/dateUtils';
import type { TodayWidgetProps } from './TodayWidget';

export async function loadTodayWidgetSnapshot(repo: TasksRepository, mode?: ThemeMode): Promise<TodayWidgetProps> {
  const today = getTodayKey();
  const [tasks, isBreak, isExam, privacy, savedMode] = await Promise.all([
    repo.getTasksByDate(today),
    repo.isBreakDay(today),
    repo.isExamDay(today),
    repo.getSetting('privateWidget'),
    mode === undefined ? repo.getSetting('themeMode') : undefined,
  ]);

  return {
    mode: mode ?? resolveThemeMode(savedMode, Appearance.getColorScheme()),
    isBreak,
    isExam,
    tasks: tasks.map(({ id, title, completed, is_calendar_import }) => ({
      id,
      title: privacy === 'on' ? 'Task' : is_calendar_import ? 'Calendar event' : title,
      completed,
    })),
  };
}
