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

export async function getAppBlockSchedules(db: SQLiteDatabase): Promise<AppBlockSchedule[]> {
  const rows = await db.getAllAsync<Omit<AppBlockSchedule, 'packages'> & { packages_json: string }>(
    'SELECT id, starts_at, ends_at, packages_json FROM app_block_schedules WHERE ends_at > ? ORDER BY starts_at, id',
    Date.now()
  );
  return rows.map(({ packages_json, ...row }) => ({ ...row, packages: JSON.parse(packages_json) as string[] }));
}

export async function saveAppBlockSchedules(
  db: SQLiteDatabase,
  windows: { start: number; end: number }[],
  packages: string[]
): Promise<void> {
  const now = Date.now();
  if (!windows.length || windows.some(({ start, end }) => start <= now || end <= start)) {
    throw new RangeError('Choose a future start time and a different end time.');
  }
  if (!packages.length) throw new RangeError('Choose at least one app.');
  const apps = JSON.stringify(packages);
  await db.withExclusiveTransactionAsync(async (transaction) => {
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
