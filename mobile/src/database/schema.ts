import { SQLiteDatabase } from 'expo-sqlite';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY NOT NULL,
      date_str TEXT NOT NULL,
      title TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      priority TEXT NOT NULL DEFAULT 'normal',
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_date ON tasks(date_str);
    CREATE INDEX IF NOT EXISTS idx_tasks_completed ON tasks(completed);

    CREATE TABLE IF NOT EXISTS year_archives (
      year INTEGER PRIMARY KEY NOT NULL,
      archived_at TEXT NOT NULL,
      note TEXT,
      total_tasks INTEGER DEFAULT 0,
      completed_tasks INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS break_days (
      date_str TEXT PRIMARY KEY NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exam_days (
      date_str TEXT PRIMARY KEY NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_block_schedules (
      id INTEGER PRIMARY KEY,
      starts_at INTEGER NOT NULL,
      ends_at INTEGER NOT NULL CHECK (ends_at > starts_at),
      packages_json TEXT NOT NULL
    );
  `);

  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((version?.user_version ?? 0) < 2) {
    const legacyPath = db.databasePath.replace(/[^/\\]+$/, 'taskfule.db');
    const hasLegacy = Platform.OS === 'web' || new File(legacyPath.startsWith('file:') ? legacyPath : `file://${legacyPath}`).exists;
    if (hasLegacy) await db.runAsync('ATTACH DATABASE ? AS legacy_db', [legacyPath]);
    try {
      await db.withTransactionAsync(async () => {
        for (const table of hasLegacy ? ['tasks', 'break_days', 'exam_days', 'year_archives', 'app_settings'] : []) {
          const exists = await db.getFirstAsync(
            "SELECT name FROM legacy_db.sqlite_master WHERE type = 'table' AND name = ?", [table]
          );
          if (exists) await db.execAsync(`INSERT OR IGNORE INTO ${table} SELECT * FROM legacy_db.${table}`);
        }
        await db.execAsync('PRAGMA user_version = 2');
      });
    } finally {
      if (hasLegacy) await db.execAsync('DETACH DATABASE legacy_db');
    }
  }

  // Non-destructive v2 -> v3 migration: add task_plans and nullable tasks.plan_id
  const currentVersion = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((currentVersion?.user_version ?? 0) < 3) {
    const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tasks)');
    const hasPlanId = columns.some((col) => col.name === 'plan_id');

    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS task_plans (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          notes TEXT,
          priority TEXT NOT NULL DEFAULT 'normal',
          start_date TEXT NOT NULL,
          end_date TEXT NOT NULL,
          weekdays_mask TEXT NOT NULL DEFAULT '0,1,2,3,4,5,6',
          created_at TEXT NOT NULL
        );
      `);
      if (!hasPlanId) {
        await db.execAsync(`ALTER TABLE tasks ADD COLUMN plan_id TEXT;`);
      }
      await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_tasks_plan ON tasks(plan_id);`);
      await db.execAsync('PRAGMA user_version = 3');
    });
  }

  // Non-destructive v3 -> v4 migration: add wake_alarms table (1 alarm per day)
  const postV3 = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((postV3?.user_version ?? 0) < 4) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS wake_alarms (
          id TEXT PRIMARY KEY NOT NULL,
          date_str TEXT NOT NULL UNIQUE,
          time_hm TEXT NOT NULL,
          task_id TEXT,
          status TEXT NOT NULL DEFAULT 'scheduled',
          challenge_num_a INTEGER,
          challenge_num_b INTEGER,
          challenge_expires_at TEXT,
          stopped_at TEXT,
          resolved_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_wake_alarms_date ON wake_alarms(date_str);
        CREATE INDEX IF NOT EXISTS idx_wake_alarms_status ON wake_alarms(status);
        PRAGMA user_version = 4;
      `);
    });
  }

  const schemaVersion = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((schemaVersion?.user_version ?? 0) < 5) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS calendar_imports (
          date_str TEXT NOT NULL,
          occurrence_key TEXT NOT NULL,
          PRIMARY KEY (date_str, occurrence_key)
        );

        PRAGMA user_version = 5;
      `);
      if ((version?.user_version ?? 0) > 0) {
        await db.runAsync("INSERT OR IGNORE INTO app_settings (key, value) VALUES ('walkthroughSeen', 'on')");
      }
    });
  }

  if ((schemaVersion?.user_version ?? 0) < 6) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        ALTER TABLE wake_alarms RENAME TO wake_alarms_v5;
        CREATE TABLE wake_alarms (
          id TEXT PRIMARY KEY NOT NULL,
          date_str TEXT NOT NULL,
          time_hm TEXT NOT NULL,
          task_id TEXT,
          status TEXT NOT NULL DEFAULT 'scheduled',
          challenge_num_a INTEGER,
          challenge_num_b INTEGER,
          challenge_expires_at TEXT,
          stopped_at TEXT,
          resolved_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (date_str, time_hm)
        );
        INSERT INTO wake_alarms SELECT * FROM wake_alarms_v5;
        DROP TABLE wake_alarms_v5;
        CREATE INDEX idx_wake_alarms_status ON wake_alarms(status);
        PRAGMA user_version = 6;
      `);
    });
  }

  for (const table of ['tasks', 'break_days', 'exam_days']) {
    for (const operation of ['INSERT', 'UPDATE', 'DELETE']) {
      const guardedRows = operation === 'UPDATE' ? ['OLD', 'NEW'] : [operation === 'INSERT' ? 'NEW' : 'OLD'];
      const conditions = guardedRows.map((row) => `(
        ${row}.date_str < date('now', 'localtime') OR
        EXISTS (SELECT 1 FROM year_archives WHERE year = CAST(substr(${row}.date_str, 1, 4) AS INTEGER))
      )`);
      await db.execAsync(`CREATE TRIGGER IF NOT EXISTS ${table}_guard_${operation}
        BEFORE ${operation} ON ${table} WHEN ${conditions.join(' OR ')}
        BEGIN SELECT RAISE(ABORT, 'This day is read-only'); END;`);
    }
  }
  await db.execAsync(`
    CREATE TRIGGER IF NOT EXISTS break_excludes_exam AFTER INSERT ON break_days
    BEGIN DELETE FROM exam_days WHERE date_str = NEW.date_str; END;
    CREATE TRIGGER IF NOT EXISTS exam_excludes_break AFTER INSERT ON exam_days
    BEGIN DELETE FROM break_days WHERE date_str = NEW.date_str; END;
  `);
}
