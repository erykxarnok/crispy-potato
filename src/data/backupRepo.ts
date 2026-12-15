import { normalizeSettings, serializeSettings } from '@/domain/settings';
import type { Database, SqlExecutor } from '@/lib/db/types';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from '@/lib/db/migrations';

import { BACKUP_TABLES, type BackupContents } from './backupFormat';
import type {
  CategoryRow,
  DailyCheckinRow,
  DailyFocusTaskRow,
  DailyReflectionRow,
  FocusSessionRow,
  TaskRow,
  TimeBlockRow,
} from './rows';

export interface ExportPayload {
  app: 'doFirst';
  schemaVersion: number;
  exportedAt: string;
  tasks: TaskRow[];
  categories: CategoryRow[];
  timeBlocks: TimeBlockRow[];
  focusSessions: FocusSessionRow[];
  dailyCheckins: DailyCheckinRow[];
  dailyFocusTasks: DailyFocusTaskRow[];
  dailyReflections: DailyReflectionRow[];
  settings: Record<string, unknown>;
}

export async function exportAllData(db: SqlExecutor, now: number = Date.now()): Promise<ExportPayload> {
  const tasks = await db.all<TaskRow>('SELECT * FROM tasks ORDER BY created_at');
  const categories = await db.all<CategoryRow>('SELECT * FROM categories ORDER BY position');
  const timeBlocks = await db.all<TimeBlockRow>('SELECT * FROM time_blocks ORDER BY date, start_minute');
  const focusSessions = await db.all<FocusSessionRow>('SELECT * FROM focus_sessions ORDER BY ended_at');
  const dailyCheckins = await db.all<DailyCheckinRow>('SELECT * FROM daily_checkins ORDER BY date');
  const dailyFocusTasks = await db.all<DailyFocusTaskRow>('SELECT * FROM daily_focus_tasks ORDER BY date, position');
  const dailyReflections = await db.all<DailyReflectionRow>('SELECT * FROM daily_reflections ORDER BY date');
  const settingsRows = await db.all<{ key: string; value: string }>('SELECT key, value FROM app_settings ORDER BY key');
  const settings: Record<string, unknown> = {};
  for (const row of settingsRows) {
    try {
      settings[row.key] = JSON.parse(row.value);
    } catch {
      settings[row.key] = row.value;
    }
  }
  return {
    app: 'doFirst',
    schemaVersion: LATEST_SCHEMA_VERSION,
    exportedAt: new Date(now).toISOString(),
    tasks,
    categories,
    timeBlocks,
    focusSessions,
    dailyCheckins,
    dailyFocusTasks,
    dailyReflections,
    settings,
  };
}

/** Default categories, extracted from the initial migration so a reset restores them exactly. */
function defaultCategoryInsert(): string {
  const sql = MIGRATIONS[0].sql;
  const start = sql.indexOf('INSERT INTO categories');
  return sql.slice(start).trim();
}

/** Children before parents, so no delete waits on a foreign key or fires the block-title trigger. */
const DELETE_ALL = `
  DELETE FROM daily_focus_tasks;
  DELETE FROM daily_checkins;
  DELETE FROM daily_reflections;
  DELETE FROM focus_sessions;
  DELETE FROM time_blocks;
  DELETE FROM timer_state;
  DELETE FROM tasks;
  DELETE FROM categories;
  DELETE FROM app_settings;
`;

/** Deletes every user record and restores the default categories, atomically. */
export async function resetAllData(db: Database): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.exec(DELETE_ALL);
    await tx.exec(defaultCategoryInsert());
  });
}

/**
 * Replaces everything on this device with a checked backup (see parseBackup), atomically: if any
 * row breaks a database rule the whole restore rolls back and the current data stays as it was.
 * The focus timer starts fresh; settings are normalized like any stored settings.
 */
export async function restoreAllData(db: Database, backup: BackupContents, now: number = Date.now()): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.exec(DELETE_ALL);
    for (const { key, table, columns } of BACKUP_TABLES) {
      const names = columns.map(([name]) => name);
      const sql = `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`;
      for (const row of backup[key] as unknown as Record<string, string | number | null>[]) {
        await tx.run(sql, names.map((name) => row[name]));
      }
    }
    // Only the settings the backup has, each made valid; the rest keep their defaults.
    const settings = normalizeSettings(backup.settings);
    const present = Object.fromEntries(Object.entries(settings).filter(([key]) => key in backup.settings));
    for (const [key, value] of serializeSettings(present)) {
      await tx.run('INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)', [key, value, now]);
    }
  });
}
