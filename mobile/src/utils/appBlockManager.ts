import { requireOptionalNativeModule } from 'expo-modules-core';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

export interface BlockableApp {
  packageName: string;
  label: string;
}

export interface AppBlockSchedule {
  id: number;
  starts_at: number;
  ends_at: number;
  packages: string[];
}

interface AppBlockNativeModule {
  isEnabled(): Promise<boolean>;
  openSettings(): Promise<void>;
  listApps(): Promise<BlockableApp[]>;
  refreshSchedules(): Promise<void>;
}

export const appBlockNative = Platform.OS === 'android'
  ? requireOptionalNativeModule<AppBlockNativeModule>('DayfuleAppBlock')
  : null;

export async function getAppBlockSchedules(db: SQLiteDatabase, after = Date.now()): Promise<AppBlockSchedule[]> {
  const rows = await db.getAllAsync<Omit<AppBlockSchedule, 'packages'> & { packages_json: string }>(
    'SELECT id, starts_at, ends_at, packages_json FROM app_block_schedules WHERE ends_at > ? ORDER BY starts_at, id',
    after
  );
  return rows.map(({ packages_json, ...row }) => ({ ...row, packages: JSON.parse(packages_json) as string[] }));
}

export function checkBlockConflicts(
  windows: { start: number; end: number }[],
  packages: string[],
  schedules: AppBlockSchedule[],
  labels?: Map<string, string>
) {
  for (const { start, end } of windows) {
    for (const block of schedules) {
      if (start >= block.ends_at || end <= block.starts_at) continue;
      const shared = block.packages.filter(name => packages.includes(name));
      if (!shared.length) continue;
      const names = shared.map(name => labels?.get(name) ?? name).join(', ');
      const from = new Date(block.starts_at).toLocaleString();
      const until = new Date(block.ends_at).toLocaleString();
      throw new RangeError(`${names} already blocked from ${from} to ${until}. Choose another time or remove the existing block first. No blocks were added.`);
    }
  }
}

export async function saveAppBlockSchedules(
  db: SQLiteDatabase,
  windows: { start: number; end: number }[],
  packages: string[],
  labels?: Map<string, string>
): Promise<void> {
  if (!appBlockNative || !await appBlockNative.isEnabled()) {
    throw new RangeError('Enable Dayfule App Block in Android Accessibility settings first.');
  }
  const now = Date.now();
  if (!windows.length || windows.some(({ start, end }) => start <= now || end <= start)) {
    throw new RangeError('Choose a future start time and a different end time.');
  }
  if (!packages.length) throw new RangeError('Choose at least one app.');
  const apps = JSON.stringify(packages);
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const rows = await transaction.getAllAsync<Omit<AppBlockSchedule, 'packages'> & { packages_json: string }>(
      'SELECT id, starts_at, ends_at, packages_json FROM app_block_schedules WHERE ends_at > ?', now
    );
    checkBlockConflicts(windows, packages, rows.map(row => ({
      ...row, packages: JSON.parse(row.packages_json) as string[],
    })), labels);
    await transaction.runAsync('DELETE FROM app_block_schedules WHERE ends_at <= ?', now);
    for (const { start, end } of windows) {
      await transaction.runAsync(
        'INSERT INTO app_block_schedules (starts_at, ends_at, packages_json) VALUES (?, ?, ?)',
        start, end, apps
      );
    }
  });
  await appBlockNative?.refreshSchedules();
}

export async function revokeAppBlockSchedule(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM app_block_schedules WHERE id = ?', id);
  await appBlockNative?.refreshSchedules();
}
