import type { TasksRepository } from '@/database/tasksRepository';
import type { TaskPriority } from '@/types';
import {
  alarmAccessGranted,
  cancelSystemAlarm,
  consumePendingNativeStop,
  getActiveNativeRingingAlarm,
  reconcileSystemAlarms,
  startAlarmSoundAndVibration,
  stopAlarmSoundAndVibration,
} from './wakeAlarmManager';

// All screens operate on the same local alarm schedule. Serialize its changes with reconciliation.
let pendingWork = Promise.resolve();
let foregroundRingingId: string | undefined;

function runInOrder<T>(operation: () => Promise<T>): Promise<T> {
  const result = pendingWork.then(operation);
  pendingWork = result.then(() => undefined, () => undefined);
  return result;
}

export function saveWakeAlarmBatch(repo: TasksRepository, dates: string[], time: string, priority: TaskPriority) {
  return runInOrder(async () => {
    if (!await alarmAccessGranted().catch(() => false)) return null;
    const result = await repo.scheduleWakeAlarms(dates, time, priority);
    const upcoming = await repo.getWakeAlarms();
    const scheduledIds = await reconcileSystemAlarms(upcoming);
    return { ...result, upcoming, scheduledCount: result.alarms.filter(alarm => scheduledIds.has(alarm.id)).length };
  });
}

export function removeWakeAlarm(repo: TasksRepository, alarmId: string) {
  return runInOrder(async () => {
    if (!await cancelSystemAlarm(alarmId)) throw new Error('Could not cancel the alarm on this phone. Try again.');
    await repo.cancelWakeAlarm(alarmId);
    return repo.getWakeAlarms();
  });
}

export function changeBreakDay(repo: TasksRepository, date: string) {
  return runInOrder(async () => {
    if (await repo.isBreakDay(date)) return repo.toggleBreakDay(date);

    const alarms = await repo.getWakeAlarmsByDate(date);
    try {
      for (const alarm of alarms) {
        if (!await cancelSystemAlarm(alarm.id)) throw new Error('Could not cancel the existing alarm. Try again.');
      }
      return await repo.toggleBreakDay(date);
    } catch (error) {
      // Restore platform schedules from SQLite if the change could not finish.
      await reconcileSystemAlarms(await repo.getWakeAlarms()).catch(() => {});
      throw error;
    }
  });
}

export function refreshWakeAlarmState(repo: TasksRepository) {
  return runInOrder(async () => {
    const pending = await consumePendingNativeStop();
    if (pending) await repo.dismissWakeAlarm(pending.alarmId);
    const active = await getActiveNativeRingingAlarm();
    const ringing = active ? await repo.getWakeAlarmById(active.alarmId) : null;
    await reconcileSystemAlarms(await repo.getWakeAlarms());
    return { activeAlarm: ringing, stoppedId: pending?.alarmId };
  });
}

export function startScheduledWakeAlarm(repo: TasksRepository, alarmId: string) {
  return runInOrder(async () => {
    const alarm = await repo.getWakeAlarmById(alarmId);
    if (alarm?.status !== 'scheduled' || foregroundRingingId === alarmId || !await alarmAccessGranted().catch(() => false)) return null;
    await startAlarmSoundAndVibration(alarm.id, `Wake Up · ${alarm.time_hm}`);
    foregroundRingingId = alarm.id;
    return alarm;
  });
}

export function finishWakeAlarm(repo: TasksRepository, alarmId: string, source: 'app' | 'native') {
  return runInOrder(async () => {
    if (source === 'app') {
      await stopAlarmSoundAndVibration();
      await cancelSystemAlarm(alarmId);
    } else {
      const pending = await consumePendingNativeStop();
      if (pending && pending.alarmId !== alarmId) await repo.dismissWakeAlarm(pending.alarmId);
    }
    await repo.dismissWakeAlarm(alarmId);
    if (foregroundRingingId === alarmId) foregroundRingingId = undefined;
  });
}
