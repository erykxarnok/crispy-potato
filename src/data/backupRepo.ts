import type { Database, SqlExecutor } from '@/lib/db/types';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from '@/lib/db/migrations';

import type { CategoryRow, FocusSessionRow, TaskRow, TimeBlockRow } from './rows';

export interface ExportPayload {
  app: 'doFirst';
  schemaVersion: number;
  exportedAt: string;
  tasks: TaskRow[];
  categories: CategoryRow[];
  timeBlocks: TimeBlockRow[];
  focusSessions: FocusSessionRow[];
  settings: Record<string, unknown>;
}

export async function exportAllData(db: SqlExecutor, now: number = Date.now()): Promise<ExportPayload> {
  const [tasks, categories, timeBlocks, focusSessions, settingsRows] = [
    await db.all<TaskRow>('SELECT * FROM tasks ORDER BY created_at'),
    await db.all<CategoryRow>('SELECT * FROM categories ORDER BY position'),
    await db.all<TimeBlockRow>('SELECT * FROM time_blocks ORDER BY date, start_minute'),
    await db.all<FocusSessionRow>('SELECT * FROM focus_sessions ORDER BY ended_at'),
    await db.all<{ key: string; value: string }>('SELECT key, value FROM app_settings ORDER BY key'),
  ];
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
    settings,
  };
}

/** Default categories, extracted from the initial migration so a reset restores them exactly. */
function defaultCategoryInsert(): string {
  const sql = MIGRATIONS[0].sql;
  const start = sql.indexOf('INSERT INTO categories');
  return sql.slice(start).trim();
}

/** Deletes every user record and restores the default categories, atomically. */
export async function resetAllData(db: Database): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.exec(`
      DELETE FROM daily_focus_tasks;
      DELETE FROM daily_checkins;
      DELETE FROM daily_reflections;
      DELETE FROM focus_sessions;
      DELETE FROM time_blocks;
      DELETE FROM timer_state;
      DELETE FROM tasks;
      DELETE FROM categories;
      DELETE FROM app_settings;
    `);
    await tx.exec(defaultCategoryInsert());
  });
}
