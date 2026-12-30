import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';
import { eligiblePlanDates } from './taskEditing';
import { Task, YearArchive, TaskPriority, TaskPlan, PlanSummary, WakeAlarm } from '@/types';
import { addDaysToDateKey, computeAlarmTriggerMillis, formatDateKey, getTodayKey, parseDateKey } from '@/utils/dateUtils';

function validateTaskFields(title: string, notes: string | null, priority: TaskPriority) {
  if (!title.trim() || title.trim().length > 200) throw new Error('Enter a title of 1–200 characters.');
  if ((notes?.length ?? 0) > 10000) throw new Error('Notes must be at most 10,000 characters.');
  if (!['high', 'normal', 'low'].includes(priority)) throw new Error('Invalid priority.');
}

function validateDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || formatDateKey(parseDateKey(date)) !== date) throw new Error('Invalid task date.');
}

function validateTimeHm(timeHm: string): { hour: number; minute: number } {
  const match = /^(\d{2}):(\d{2})$/.exec(timeHm);
  if (!match) throw new Error('Invalid alarm time format (HH:MM).');
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error('Alarm time out of range.');
  }
  return { hour, minute };
}

export function formatTimeHmLabel(timeHm: string): string {
  const { hour, minute } = validateTimeHm(timeHm);
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${period}`;
}

const LEGACY_WAKE_TASK_NOTE = 'Solve 5-digit math within 10 min after stopping alarm';
const CALENDAR_TASK_PREFIX = 'calendar-';

function makeWakeTaskTitle(timeHm: string): string {
  return `Wake Up · ${formatTimeHmLabel(timeHm)}`;
}

export interface TaskAggregationRow {
  date_str: string;
  total: number;
  completed: number;
  weighted_total: number;
  weighted_completed: number;
}

export class TasksRepository {
  constructor(private db: SQLiteDatabase) {}

  getTasksForPeriod(start: string, end: string) {
    return this.db.getAllAsync<Task>(
      `SELECT *, id GLOB '${CALENDAR_TASK_PREFIX}*' AS is_calendar_import
       FROM tasks WHERE date_str BETWEEN ? AND ? ORDER BY date_str, created_at`,
      [start, end]
    );
  }

  async getSetting(key: string) {
    return (await this.db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', [key]))?.value;
  }

  async setSetting(key: string, value: string) {
    await this.db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', [key, value]);
  }

  /**
   * Fetches aggregated task counts and priority-weighted totals (low=0.5, normal=1, high=1.5)
   * for every day of the given year.
   */
  async getYearAggregations(
    year: number
  ): Promise<
    Record<
      string,
      { total: number; completed: number; weightedTotal: number; weightedCompleted: number }
    >
  > {
    const yearPattern = `${year}-%`;
    const rows = await this.db.getAllAsync<TaskAggregationRow>(
      `SELECT date_str,
              COUNT(*) as total,
              SUM(completed) as completed,
              SUM(CASE priority WHEN 'low' THEN 0.5 WHEN 'high' THEN 1.5 ELSE 1.0 END) as weighted_total,
              SUM(CASE WHEN completed = 1 THEN (CASE priority WHEN 'low' THEN 0.5 WHEN 'high' THEN 1.5 ELSE 1.0 END) ELSE 0 END) as weighted_completed
       FROM tasks 
       WHERE date_str LIKE ? 
       GROUP BY date_str`,
      [yearPattern]
    );

    const result: Record<
      string,
      { total: number; completed: number; weightedTotal: number; weightedCompleted: number }
    > = {};
    for (const row of rows) {
      result[row.date_str] = {
        total: Number(row.total || 0),
        completed: Number(row.completed || 0),
        weightedTotal: Number(row.weighted_total || 0),
        weightedCompleted: Number(row.weighted_completed || 0),
      };
    }
    return result;
  }

  /**
   * Fetches all tasks for a specific date (YYYY-MM-DD).
   */
  async getTasksByDate(dateStr: string): Promise<Task[]> {
    const rows = await this.db.getAllAsync<Task>(
      `SELECT *, id GLOB '${CALENDAR_TASK_PREFIX}*' AS is_calendar_import
       FROM tasks WHERE date_str = ?
       ORDER BY completed ASC,
         CASE priority WHEN 'high' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END,
         created_at ASC`,
      [dateStr]
    );
    return rows.map((task) =>
      task.title.startsWith('Wake Up · ') && task.notes === LEGACY_WAKE_TASK_NOTE
        ? { ...task, notes: null }
        : task
    );
  }

  async getTodayList(day: string) {
    const [tasks, focusId, alarms] = await Promise.all([
      this.getTasksByDate(day),
      this.getSetting('todayFocus'),
      this.getWakeAlarmsByDate(day),
    ]);
    const pending = tasks.filter(task => !task.completed);
    const focus = pending.find(task => task.id === focusId)
      ?? pending[0];
    return {
      tasks: tasks.map(task => ({ ...task, is_alarm_task: Number(alarms.some(alarm => alarm.task_id === task.id)) })),
      focusId: focus?.id,
      pinned: !!focus && focus.id === focusId,
      alarms,
    };
  }

  async carryTask(task: Task) {
    const today = getTodayKey();
    const copy = task.date_str === addDaysToDateKey(today, -1);
    if (!copy && task.date_str !== today) throw new Error('Refresh Today and try again.');
    const destination = copy ? today : addDaysToDateKey(today, 1);
    const now = new Date().toISOString();
    const eligible = `id = ? AND date_str = ? AND completed = 0 AND plan_id IS NULL
      AND id NOT GLOB 'calendar-*' AND title <> 'Exam'
      AND NOT EXISTS (SELECT 1 FROM wake_alarms WHERE task_id = tasks.id)
      AND NOT EXISTS (SELECT 1 FROM break_days WHERE date_str = ?)
      AND NOT EXISTS (SELECT 1 FROM year_archives WHERE year IN (
        CAST(substr(tasks.date_str, 1, 4) AS INTEGER), CAST(substr(?, 1, 4) AS INTEGER)
      ))`;
    const params = [task.id, task.date_str, destination, destination];
    const result = copy
      ? await this.db.runAsync(
          `INSERT OR IGNORE INTO tasks (id, date_str, title, priority, notes, created_at, updated_at)
           SELECT ?, ?, title, priority, notes, ?, ? FROM tasks WHERE ${eligible}`,
          ['carry-' + task.id, destination, now, now, ...params]
        )
      : await this.db.runAsync(
          `UPDATE tasks SET date_str = ?, updated_at = ? WHERE ${eligible}`,
          [destination, now, ...params]
        );
    if (!result.changes) throw new Error('Check that the task is unfinished and the destination is editable.');
  }

  async importCalendarTasks(
    day: string,
    calendarSelection: string,
    events: { key: string; title: string }[]
  ): Promise<number> {
    if (day !== getTodayKey() || events.length === 0) return 0;
    let added = 0;
    await this.db.withExclusiveTransactionAsync(async (txn) => {
      const [setting, blocked] = await Promise.all([
        txn.getFirstAsync<{ value: string }>("SELECT value FROM app_settings WHERE key = 'calendarImport'"),
        txn.getFirstAsync(
          `SELECT 1 FROM break_days WHERE date_str = ?
           UNION ALL SELECT 1 FROM year_archives WHERE year = CAST(substr(?, 1, 4) AS INTEGER)`,
          [day, day]
        ),
      ]);
      if (setting?.value !== calendarSelection || blocked || day !== getTodayKey()) return;

      const now = new Date().toISOString();
      for (const event of events) {
        // Keep the import record after task deletion so a removed event stays removed.
        const result = await txn.runAsync(
          `INSERT INTO calendar_imports (date_str, occurrence_key) VALUES (?, ?)
           ON CONFLICT (date_str, occurrence_key) DO NOTHING`,
          [day, event.key]
        );
        if (result.changes === 0) continue;
        const id = `${CALENDAR_TASK_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2)}`;
        await txn.runAsync(
          `INSERT INTO tasks (id, date_str, title, completed, priority, created_at, updated_at)
           VALUES (?, ?, ?, 0, 'normal', ?, ?)`,
          [id, day, event.title, now, now]
        );
        added++;
      }
    });
    return added;
  }

  /**
   * Inserts a new task
   */
  async createTask(params: {
    date_str: string;
    title: string;
    priority?: TaskPriority;
    notes?: string | null;
    plan_id?: string | null;
  }): Promise<Task> {
    const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const now = new Date().toISOString();
    const priority: TaskPriority = params.priority || 'normal';
    const notes = params.notes || null;
    const planId = params.plan_id ?? null;
    validateDate(params.date_str);
    validateTaskFields(params.title, notes, priority);
    if (await this.isBreakDay(params.date_str)) {
      throw new Error('Break days cannot have tasks. Turn off Break Day first.');
    }

    await this.db.runAsync(
      `INSERT INTO tasks (id, date_str, title, completed, completed_at, priority, notes, plan_id, created_at, updated_at)
       VALUES (?, ?, ?, 0, NULL, ?, ?, ?, ?, ?)`,
      [id, params.date_str, params.title.trim(), priority, notes, planId, now, now]
    );

    return {
      id,
      date_str: params.date_str,
      title: params.title.trim(),
      completed: 0,
      completed_at: null,
      priority,
      notes,
      plan_id: planId,
      created_at: now,
      updated_at: now,
    };
  }

  /**
   * Updates a task's title, notes, or priority
   */
  async updateTask(
    id: string,
    updates: { title?: string; notes?: string | null; priority?: TaskPriority }
  ): Promise<void> {
    const now = new Date().toISOString();
    const current = await this.db.getFirstAsync<Task>(`SELECT * FROM tasks WHERE id = ?`, [id]);
    if (!current) return;

    const newTitle = updates.title !== undefined ? updates.title.trim() : current.title;
    const newNotes = updates.notes !== undefined ? (updates.notes || null) : (current.notes || null);
    const newPriority: TaskPriority =
      updates.priority !== undefined ? updates.priority : current.priority;
    validateTaskFields(newTitle, newNotes, newPriority);

    await this.db.runAsync(
      `UPDATE tasks SET title = ?, notes = ?, priority = ?, updated_at = ? WHERE id = ?`,
      [newTitle, newNotes, newPriority, now, id]
    );
  }

  /**
   * Toggles task completion state.
   * Returns the new completed value (0 or 1).
   */
  async setTaskCompleted(id: string, completed: boolean): Promise<number> {
    const newCompleted = Number(completed);
    const now = new Date().toISOString();
    const completedAt = newCompleted === 1 ? now : null;

    await this.db.runAsync(
      `UPDATE tasks SET completed = ?, completed_at = ?, updated_at = ? WHERE id = ? AND completed <> ?`,
      [newCompleted, completedAt, now, id, newCompleted]
    );

    return newCompleted;
  }

  /**
   * Deletes a task by ID
   */
  async deleteTask(id: string): Promise<void> {
    await this.db.runAsync(`DELETE FROM tasks WHERE id = ?`, [id]);
  }

  async restoreTask(task: Task): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO tasks
      (id, date_str, title, completed, completed_at, priority, notes, plan_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        task.id,
        task.date_str,
        task.title,
        task.completed,
        task.completed_at ?? null,
        task.priority,
        task.notes ?? null,
        task.plan_id ?? null,
        task.created_at,
        task.updated_at,
      ]
    );
  }

  /**
   * Checks if a year is archived
   */
  async isYearArchived(year: number): Promise<boolean> {
    const row = await this.db.getFirstAsync<{ year: number }>(
      `SELECT year FROM year_archives WHERE year = ?`,
      [year]
    );
    return !!row;
  }

  /**
   * Archives a year
   */
  async archiveYear(year: number, note?: string): Promise<void> {
    await this.db.runAsync(
      `INSERT OR IGNORE INTO year_archives (year, archived_at, note, total_tasks, completed_tasks)
       SELECT ?, ?, ?, COUNT(*), COALESCE(SUM(completed), 0) FROM tasks WHERE date_str LIKE ?`,
      [year, new Date().toISOString(), note || null, `${year}-%`]
    );
  }

  /**
   * Unarchives a year
   */
  async unarchiveYear(year: number): Promise<void> {
    await this.db.runAsync(`DELETE FROM year_archives WHERE year = ?`, [year]);
  }

  /**
   * Gets all archived years
   */
  async getArchivedYears(): Promise<YearArchive[]> {
    return await this.db.getAllAsync<YearArchive>(
      `SELECT * FROM year_archives ORDER BY year DESC`
    );
  }

  /**
   * Gets distinct years that have tasks recorded
   */
  async getYearsWithData(): Promise<number[]> {
    const rows = await this.db.getAllAsync<{ year_part: string }>(
      `SELECT DISTINCT substr(date_str, 1, 4) as year_part FROM tasks ORDER BY year_part ASC`
    );
    const years = rows.map((r) => Number(r.year_part)).filter((y) => !isNaN(y));
    const currentYear = new Date().getFullYear();
    if (!years.includes(currentYear)) {
      years.push(currentYear);
    }
    return years.sort((a, b) => a - b);
  }

  /**
   * Fetches all break day date strings for a given year
   */
  async getYearBreakDays(year: number): Promise<Set<string>> {
    const yearPattern = `${year}-%`;
    const rows = await this.db.getAllAsync<{ date_str: string }>(
      `SELECT date_str FROM break_days WHERE date_str LIKE ?`,
      [yearPattern]
    );
    return new Set(rows.map((r) => r.date_str));
  }

  /**
   * Checks if a date is marked as a break day
   */
  async isBreakDay(dateStr: string): Promise<boolean> {
    const row = await this.db.getFirstAsync<{ date_str: string }>(
      `SELECT date_str FROM break_days WHERE date_str = ?`,
      [dateStr]
    );
    return !!row;
  }

  /**
   * Toggles break day status for a date.
   * When enabling Break Day, clears any existing tasks on that day inside a transaction.
   * Returns true if now a break day, false if unmarked.
   */
  async toggleBreakDay(dateStr: string): Promise<boolean> {
    const exists = await this.isBreakDay(dateStr);
    if (exists) {
      await this.db.runAsync(`DELETE FROM break_days WHERE date_str = ?`, [dateStr]);
      return false;
    } else {
      const now = new Date().toISOString();
      await this.db.withTransactionAsync(async () => {
        await this.db.runAsync(`DELETE FROM tasks WHERE date_str = ?`, [dateStr]);
        await this.db.runAsync(`DELETE FROM wake_alarms WHERE date_str = ?`, [dateStr]);
        await this.db.runAsync(
          `INSERT INTO break_days (date_str, created_at) VALUES (?, ?)`,
          [dateStr, now]
        );
      });
      return true;
    }
  }

  /**
   * Fetches all exam day date strings for a given year
   */
  async getYearExamDays(year: number): Promise<Set<string>> {
    const yearPattern = `${year}-%`;
    const rows = await this.db.getAllAsync<{ date_str: string }>(
      `SELECT date_str FROM exam_days WHERE date_str LIKE ?`,
      [yearPattern]
    );
    return new Set(rows.map((r) => r.date_str));
  }

  /**
   * Checks if a date is marked as an exam day
   */
  async isExamDay(dateStr: string): Promise<boolean> {
    const row = await this.db.getFirstAsync<{ date_str: string }>(
      `SELECT date_str FROM exam_days WHERE date_str = ?`,
      [dateStr]
    );
    return !!row;
  }

  /**
   * Toggles exam day status for a date.
   * Enabling Exam Day automatically adds an "Exam" task if not already present.
   * Disabling Exam Day removes the auto-created "Exam" task while keeping other tasks.
   * Returns true if now an exam day, false if unmarked.
   */
  async toggleExamDay(dateStr: string): Promise<boolean> {
    const exists = await this.isExamDay(dateStr);
    if (exists) {
      await this.db.withTransactionAsync(async () => {
        await this.db.runAsync(`DELETE FROM exam_days WHERE date_str = ?`, [dateStr]);
        await this.db.runAsync(
          `DELETE FROM tasks WHERE date_str = ? AND LOWER(TRIM(title)) = 'exam'`,
          [dateStr]
        );
      });
      return false;
    } else {
      const now = new Date().toISOString();
      await this.db.withTransactionAsync(async () => {
        await this.db.runAsync(
          `INSERT INTO exam_days (date_str, created_at) VALUES (?, ?)`,
          [dateStr, now]
        );
        const existingExamTask = await this.db.getFirstAsync<{ id: string }>(
          `SELECT id FROM tasks WHERE date_str = ? AND LOWER(TRIM(title)) = 'exam'`,
          [dateStr]
        );
        if (!existingExamTask) {
          const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
          await this.db.runAsync(
            `INSERT INTO tasks (id, date_str, title, completed, completed_at, priority, notes, plan_id, created_at, updated_at)
             VALUES (?, ?, 'Exam', 0, NULL, 'high', NULL, NULL, ?, ?)`,
            [id, dateStr, now, now]
          );
        } else {
          await this.db.runAsync(
            `UPDATE tasks SET priority = 'high', updated_at = ? WHERE id = ? AND priority <> 'high'`,
            [now, existingExamTask.id]
          );
        }
      });
      return true;
    }
  }

  /**
   * Batch creates a structured multi-day task plan and links all generated tasks via plan_id.
   * Runs atomically inside an SQLite transaction.
   */
  async createPlanWithTasks(params: {
    date_strings: string[];
    title: string;
    priority?: TaskPriority;
    notes?: string | null;
    weekdays?: number[];
  }): Promise<{ planId: string; count: number }> {
    const title = params.title.trim();
    const priority: TaskPriority = params.priority || 'normal';
    const notes = params.notes && params.notes.trim() ? params.notes.trim() : null;
    validateTaskFields(title, notes, priority);

    const candidateDates = [...new Set(params.date_strings)].sort();
    candidateDates.forEach(validateDate);

    const weekdays = (params.weekdays && params.weekdays.length > 0
      ? [...new Set(params.weekdays)]
      : [0, 1, 2, 3, 4, 5, 6]
    ).sort((a, b) => a - b);

    const planId = `plan-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const now = new Date().toISOString();
    const weekdaysMask = weekdays.join(',');
    let count = 0;
    const writePlan = async (db: SQLiteDatabase) => {
      const [breakRows, archiveRows] = await Promise.all([
        db.getAllAsync<{ date_str: string }>('SELECT date_str FROM break_days'),
        db.getAllAsync<{ year: number }>('SELECT year FROM year_archives'),
      ]);
      const dates = eligiblePlanDates(
        candidateDates,
        getTodayKey(),
        new Set(archiveRows.map(row => row.year)),
        new Set(breakRows.map(row => row.date_str)),
      );
      if (!dates.length) throw new Error('Select at least 1 upcoming editable day.');
      const startDate = dates[0];
      const endDate = dates[dates.length - 1];
      await db.runAsync(
        `INSERT INTO task_plans (id, title, notes, priority, start_date, end_date, weekdays_mask, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [planId, title, notes, priority, startDate, endDate, weekdaysMask, now]
      );

      for (const dateStr of dates) {
        const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        await db.runAsync(
          `INSERT INTO tasks (id, date_str, title, completed, completed_at, priority, notes, plan_id, created_at, updated_at)
           VALUES (?, ?, ?, 0, NULL, ?, ?, ?, ?, ?)`,
          [id, dateStr, title, priority, notes, planId, now, now]
        );
        count++;
      }
    };

    if (Platform.OS === 'web') {
      await this.db.withTransactionAsync(() => writePlan(this.db));
    } else {
      await this.db.withExclusiveTransactionAsync(writePlan);
    }

    return { planId, count };
  }

  /**
   * Batch creates the same task for an array of date strings as a tracked plan.
   */
  async createTasksForDateRange(params: {
    date_strings: string[];
    title: string;
    priority?: TaskPriority;
    notes?: string | null;
    weekdays?: number[];
  }): Promise<number> {
    const { count } = await this.createPlanWithTasks(params);
    return count;
  }

  /**
   * Lists structured task plans plus any pre-migration repeated upcoming tasks
   * (without modifying existing rows) so users can manage and remove them cleanly.
   */
  async getPlansWithProgress(): Promise<PlanSummary[]> {
    const todayKey = getTodayKey();
    const archivedYears = new Set((await this.getArchivedYears()).map((a) => a.year));

    const [plans, plannedTasks, unlinkedUpcoming] = await Promise.all([
      this.db.getAllAsync<TaskPlan>(`SELECT * FROM task_plans ORDER BY created_at DESC`),
      this.db.getAllAsync<Pick<Task, 'plan_id' | 'date_str' | 'completed'>>(
        `SELECT plan_id, date_str, completed FROM tasks WHERE plan_id IS NOT NULL ORDER BY date_str ASC`
      ),
      this.db.getAllAsync<Pick<Task, 'id' | 'date_str' | 'title' | 'priority' | 'notes' | 'completed'>>(
        `SELECT id, date_str, title, priority, notes, completed FROM tasks
         WHERE plan_id IS NULL AND date_str >= ? ORDER BY date_str ASC`,
        [todayKey]
      ),
    ]);

    const tasksByPlan = new Map<string, Pick<Task, 'plan_id' | 'date_str' | 'completed'>[]>();
    for (const row of plannedTasks) {
      if (!row.plan_id) continue;
      const list = tasksByPlan.get(row.plan_id) ?? [];
      list.push(row);
      tasksByPlan.set(row.plan_id, list);
    }

    const summaries: PlanSummary[] = [];

    for (const plan of plans) {
      const linked = tasksByPlan.get(plan.id) ?? [];
      if (linked.length === 0) continue;

      const completedCount = linked.filter((t) => t.completed === 1).length;
      const upcomingEditableCount = linked.filter(
        (t) => t.date_str >= todayKey && !archivedYears.has(Number(t.date_str.slice(0, 4)))
      ).length;

      const weekdays = plan.weekdays_mask
        .split(',')
        .map(Number)
        .filter((d) => !isNaN(d) && d >= 0 && d <= 6);

      summaries.push({
        id: plan.id,
        title: plan.title,
        notes: plan.notes,
        priority: plan.priority,
        startDate: linked[0].date_str,
        endDate: linked[linked.length - 1].date_str,
        weekdays: weekdays.length > 0 ? weekdays : [0, 1, 2, 3, 4, 5, 6],
        totalCount: linked.length,
        completedCount,
        upcomingEditableCount,
        isLegacyGroup: false,
      });
    }

    // Group pre-migration unlinked repeated tasks across 2+ upcoming editable days
    const legacyGroups = new Map<string, Pick<Task, 'id' | 'date_str' | 'title' | 'priority' | 'notes' | 'completed'>[]>();
    for (const task of unlinkedUpcoming) {
      if (archivedYears.has(Number(task.date_str.slice(0, 4)))) continue;
      const key = `${task.title.trim()}||${task.priority}`;
      const arr = legacyGroups.get(key) ?? [];
      arr.push(task);
      legacyGroups.set(key, arr);
    }

    for (const [key, items] of legacyGroups.entries()) {
      const distinctDates = [...new Set(items.map((i) => i.date_str))].sort();
      if (distinctDates.length < 2) continue;
      const completedCount = items.filter((i) => i.completed === 1).length;
      summaries.push({
        id: `legacy:${key}`,
        title: items[0].title,
        notes: items[0].notes,
        priority: items[0].priority,
        startDate: distinctDates[0],
        endDate: distinctDates[distinctDates.length - 1],
        weekdays: [...new Set(distinctDates.map((d) => parseDateKey(d).getDay()))].sort((a, b) => a - b),
        totalCount: items.length,
        completedCount,
        upcomingEditableCount: items.length,
        isLegacyGroup: true,
        legacyDateStrings: distinctDates,
      });
    }

    return summaries;
  }

  /**
   * Removes upcoming editable tasks (from `fromDateStr` onward in unarchived years) for a plan.
   * Past completed/elapsed tasks stay safely frozen in history.
   */
  async removePlanUpcoming(planId: string, fromDateStr: string = getTodayKey()): Promise<number> {
    const todayKey = getTodayKey();
    const effectiveFrom = fromDateStr < todayKey ? todayKey : fromDateStr;
    let deletedCount = 0;

    await this.db.withTransactionAsync(async () => {
      const result = await this.db.runAsync(
        `DELETE FROM tasks
         WHERE plan_id = ?
           AND date_str >= ?
           AND NOT EXISTS (
             SELECT 1 FROM year_archives WHERE year = CAST(substr(date_str, 1, 4) AS INTEGER)
           )`,
        [planId, effectiveFrom]
      );
      deletedCount = result.changes;

      const remaining = await this.db.getFirstAsync<{ cnt: number }>(
        `SELECT COUNT(*) as cnt FROM tasks WHERE plan_id = ?`,
        [planId]
      );
      if ((remaining?.cnt ?? 0) === 0) {
        await this.db.runAsync(`DELETE FROM task_plans WHERE id = ?`, [planId]);
      }
    });

    return deletedCount;
  }

  /**
   * Removes upcoming editable occurrences of a pre-migration repeated task group.
   */
  async removeLegacyRepeatedTasks(title: string, priority: TaskPriority): Promise<number> {
    const todayKey = getTodayKey();
    const result = await this.db.runAsync(
      `DELETE FROM tasks
       WHERE plan_id IS NULL
         AND title = ?
         AND priority = ?
         AND date_str >= ?
         AND NOT EXISTS (
           SELECT 1 FROM year_archives WHERE year = CAST(substr(date_str, 1, 4) AS INTEGER)
         )`,
      [title, priority, todayKey]
    );
    return result.changes;
  }

  /**
   * Schedules wake alarms across one or more dates (one alarm per time slot).
   * Automatically creates a linked task with the selected priority on each date.
   */
  async scheduleWakeAlarms(
    dateStrings: string[],
    timeHm: string,
    priority: TaskPriority = 'high'
  ): Promise<{
    alarms: WakeAlarm[];
    skippedBreakDays: string[];
    skippedReadOnly: string[];
  }> {
    validateTimeHm(timeHm);
    const uniqueDates = [...new Set(dateStrings)].sort();
    uniqueDates.forEach(validateDate);

    const archivedYears = new Set((await this.getArchivedYears()).map((y) => y.year));
    const skippedBreakDays: string[] = [];
    const skippedReadOnly: string[] = [];
    const savedAlarms: WakeAlarm[] = [];

    const taskTitle = makeWakeTaskTitle(timeHm);
    validateTaskFields(taskTitle, null, priority);
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();

    await this.db.withExclusiveTransactionAsync(async txn => {
      for (const dateStr of uniqueDates) {
        const yearNum = Number(dateStr.slice(0, 4));
        if (computeAlarmTriggerMillis(dateStr, timeHm) <= nowMs || archivedYears.has(yearNum)) {
          skippedReadOnly.push(dateStr);
          continue;
        }
        if (await txn.getFirstAsync('SELECT 1 FROM break_days WHERE date_str = ?', [dateStr])) {
          skippedBreakDays.push(dateStr);
          continue;
        }

        const existingAlarm = await txn.getFirstAsync<WakeAlarm>(
          `SELECT * FROM wake_alarms WHERE date_str = ? AND time_hm = ?`,
          [dateStr, timeHm]
        );

        if (existingAlarm) {
          throw new RangeError(`An alarm already exists on ${dateStr} at ${formatTimeHmLabel(timeHm)}. Choose another time or remove that alarm first. No alarms were added.`);
        }
        const alarmId = `alarm-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        const taskId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        await txn.runAsync(
          `INSERT INTO tasks (id, date_str, title, completed, priority, created_at, updated_at)
           VALUES (?, ?, ?, 0, ?, ?, ?)`,
          [taskId, dateStr, taskTitle, priority, now, now]
        );
        await txn.runAsync(
          `INSERT INTO wake_alarms (id, date_str, time_hm, task_id, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'scheduled', ?, ?)`,
          [alarmId, dateStr, timeHm, taskId, now, now]
        );
        savedAlarms.push({ id: alarmId, date_str: dateStr, time_hm: timeHm, task_id: taskId,
          status: 'scheduled', priority, created_at: now, updated_at: now });
      }
    });

    return { alarms: savedAlarms, skippedBreakDays, skippedReadOnly };
  }

  async getWakeAlarms(fromDateStr: string = getTodayKey()): Promise<WakeAlarm[]> {
    return this.db.getAllAsync<WakeAlarm>(
      `SELECT a.*, COALESCE(t.priority, 'high') AS priority FROM wake_alarms a
       LEFT JOIN tasks t ON t.id = a.task_id
       WHERE a.date_str >= ? AND a.status = 'scheduled' ORDER BY a.date_str, a.time_hm`,
      [fromDateStr]
    );
  }

  async getWakeAlarmsByDate(dateStr: string): Promise<WakeAlarm[]> {
    return this.db.getAllAsync<WakeAlarm>(
      'SELECT * FROM wake_alarms WHERE date_str = ? ORDER BY time_hm',
      [dateStr]
    );
  }

  async getWakeAlarmById(alarmId: string): Promise<WakeAlarm | null> {
    return (
      (await this.db.getFirstAsync<WakeAlarm>(`SELECT * FROM wake_alarms WHERE id = ?`, [alarmId])) ?? null
    );
  }

  async dismissWakeAlarm(alarmId: string): Promise<void> {
    const now = new Date().toISOString();
    await this.db.runAsync(
      `UPDATE wake_alarms SET status = 'dismissed', stopped_at = ?, updated_at = ?
       WHERE id = ? AND status IN ('scheduled', 'ringing')`,
      [now, now, alarmId]
    );
  }

  async cancelWakeAlarm(alarmId: string): Promise<WakeAlarm | null> {
    const existing = await this.getWakeAlarmById(alarmId);
    if (!existing) return null;

    const todayKey = getTodayKey();
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(`DELETE FROM wake_alarms WHERE id = ?`, [alarmId]);
      if (existing.task_id && existing.date_str >= todayKey) {
        await this.db.runAsync(
          `DELETE FROM tasks
           WHERE id = ?
             AND completed = 0
             AND date_str >= ?
             AND NOT EXISTS (
               SELECT 1 FROM year_archives WHERE year = CAST(substr(date_str, 1, 4) AS INTEGER)
             )`,
          [existing.task_id, todayKey]
        );
      }
    });

    return existing;
  }
}
