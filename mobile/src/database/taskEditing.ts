import type { TaskPriority } from '@/types';
import { addDaysToDateKey, getDateRangeWithWeekdays } from '@/utils/dateUtils';
import type { TasksRepository } from './tasksRepository';

export type TaskRepeatOption = 'single' | 'week' | 'weekdays';

export interface TaskEdit {
  title: string;
  notes?: string;
  priority: TaskPriority;
  repeat?: TaskRepeatOption;
}

export function eligiblePlanDates(
  dates: readonly string[],
  today: string,
  archivedYears: ReadonlySet<number>,
  breakDays?: ReadonlySet<string>,
): string[] {
  return dates.filter(date => date >= today && !archivedYears.has(Number(date.slice(0, 4))) && !breakDays?.has(date));
}

export async function saveTaskEdit(repo: TasksRepository, date: string, edit: TaskEdit, taskId?: string): Promise<void> {
  const { repeat, title, notes, priority } = edit;
  if (taskId !== undefined) {
    await repo.updateTask(taskId, { title, notes: notes?.trim() || null, priority });
    return;
  }

  if (repeat === undefined || repeat === 'single') {
    await repo.createTask({ date_str: date, title, notes, priority });
    return;
  }

  const weekdays = repeat === 'weekdays' ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  const candidates = getDateRangeWithWeekdays(date, addDaysToDateKey(date, 6), weekdays);
  await repo.createPlanWithTasks({ date_strings: candidates, title, notes, priority, weekdays });
}
