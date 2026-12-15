import type { Database } from './types';

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

const DAY_KEY_GLOB = "'[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'";

/**
 * Ordered schema migrations. Never edit a released migration: append a new one instead.
 * The applied version is tracked with SQLite's `PRAGMA user_version`.
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'initial schema',
    sql: `
      CREATE TABLE categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 40),
        color TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE tasks (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
        description TEXT NOT NULL DEFAULT '',
        due_date TEXT CHECK (due_date IS NULL OR due_date GLOB ${DAY_KEY_GLOB}),
        due_time TEXT CHECK (due_time IS NULL OR due_time GLOB '[0-2][0-9]:[0-5][0-9]'),
        priority INTEGER NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 3),
        estimated_minutes INTEGER CHECK (estimated_minutes IS NULL OR estimated_minutes BETWEEN 1 AND 1440),
        category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
        quadrant TEXT CHECK (quadrant IS NULL OR quadrant IN ('do', 'schedule', 'delegate', 'eliminate')),
        completed_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX idx_tasks_completed_at ON tasks(completed_at);
      CREATE INDEX idx_tasks_due_date ON tasks(due_date);
      CREATE INDEX idx_tasks_quadrant ON tasks(quadrant);
      CREATE INDEX idx_tasks_category ON tasks(category_id);

      CREATE TABLE time_blocks (
        id TEXT PRIMARY KEY NOT NULL,
        date TEXT NOT NULL CHECK (date GLOB ${DAY_KEY_GLOB}),
        start_minute INTEGER NOT NULL CHECK (start_minute BETWEEN 0 AND 1439),
        end_minute INTEGER NOT NULL CHECK (end_minute BETWEEN 1 AND 1440),
        title TEXT NOT NULL DEFAULT '',
        task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
        notes TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        CHECK (end_minute > start_minute),
        CHECK (length(trim(title)) > 0 OR task_id IS NOT NULL)
      );
      CREATE INDEX idx_time_blocks_date ON time_blocks(date, start_minute);
      CREATE INDEX idx_time_blocks_task ON time_blocks(task_id);

      CREATE TABLE focus_sessions (
        id TEXT PRIMARY KEY NOT NULL,
        task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
        phase TEXT NOT NULL CHECK (phase IN ('focus', 'short_break', 'long_break')),
        outcome TEXT NOT NULL CHECK (outcome IN ('completed', 'skipped')),
        planned_seconds INTEGER NOT NULL CHECK (planned_seconds > 0),
        actual_seconds INTEGER NOT NULL CHECK (actual_seconds >= 0),
        started_at INTEGER NOT NULL,
        ended_at INTEGER NOT NULL CHECK (ended_at >= started_at)
      );
      CREATE INDEX idx_focus_sessions_ended_at ON focus_sessions(ended_at);
      CREATE INDEX idx_focus_sessions_task ON focus_sessions(task_id);

      CREATE TABLE app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE timer_state (
        id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
        phase TEXT NOT NULL CHECK (phase IN ('focus', 'short_break', 'long_break')),
        status TEXT NOT NULL CHECK (status IN ('idle', 'running', 'paused')),
        task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
        duration_ms INTEGER NOT NULL CHECK (duration_ms > 0),
        ends_at INTEGER,
        remaining_ms INTEGER,
        started_at INTEGER,
        completed_focus_count INTEGER NOT NULL DEFAULT 0 CHECK (completed_focus_count >= 0),
        notification_id TEXT,
        updated_at INTEGER NOT NULL
      );

      INSERT INTO categories (id, name, color, position, created_at) VALUES
        ('cat_work', 'Work', '#3460C4', 0, 0),
        ('cat_personal', 'Personal', '#23855A', 1, 0),
        ('cat_health', 'Health', '#C2457A', 2, 0),
        ('cat_learning', 'Learning', '#7A55D6', 3, 0);
    `,
  },
  {
    version: 2,
    name: 'keep untitled time blocks when their task is deleted',
    // A block linked to a task may have no title of its own (it shows the task's title). Deleting
    // the task sets the block's task_id to NULL, which v1's "title or task" CHECK rejected, so the
    // whole delete failed. Before a task is deleted, copy its title into those blocks so they keep
    // their name, time and notes. 120 characters is the block title limit in validateBlockInput.
    sql: `
      CREATE TRIGGER tasks_before_delete_keep_block_titles
      BEFORE DELETE ON tasks
      BEGIN
        UPDATE time_blocks
        SET title = trim(substr(trim(OLD.title), 1, 120)),
            updated_at = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)
        WHERE task_id = OLD.id AND length(trim(title)) = 0;
      END;
    `,
  },
  {
    version: 3,
    name: 'delegation, archive, daily check-in and reflection',
    sql: `
      ALTER TABLE tasks ADD COLUMN delegated_to TEXT
        CHECK (delegated_to IS NULL OR length(trim(delegated_to)) BETWEEN 1 AND 80);
      ALTER TABLE tasks ADD COLUMN delegated_at INTEGER;
      ALTER TABLE tasks ADD COLUMN follow_up_date TEXT
        CHECK (follow_up_date IS NULL OR follow_up_date GLOB ${DAY_KEY_GLOB});
      ALTER TABLE tasks ADD COLUMN archived_at INTEGER;
      CREATE INDEX idx_tasks_archived_at ON tasks(archived_at);

      CREATE TABLE daily_checkins (
        date TEXT PRIMARY KEY NOT NULL CHECK (date GLOB ${DAY_KEY_GLOB}),
        energy INTEGER NOT NULL CHECK (energy BETWEEN 1 AND 3),
        intention TEXT NOT NULL DEFAULT '' CHECK (length(intention) <= 140),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE daily_focus_tasks (
        date TEXT NOT NULL REFERENCES daily_checkins(date) ON DELETE CASCADE,
        task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 2),
        PRIMARY KEY (date, task_id),
        UNIQUE (date, position)
      );
      CREATE INDEX idx_daily_focus_tasks_task ON daily_focus_tasks(task_id);

      CREATE TABLE daily_reflections (
        date TEXT PRIMARY KEY NOT NULL CHECK (date GLOB ${DAY_KEY_GLOB}),
        rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
        went_well TEXT NOT NULL DEFAULT '' CHECK (length(went_well) <= 500),
        to_improve TEXT NOT NULL DEFAULT '' CHECK (length(to_improve) <= 500),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `,
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function getSchemaVersion(db: Database): Promise<number> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/**
 * Applies pending migrations, each in its own transaction, so a failure leaves the database at
 * the last fully applied version. Refuses to run against a database from a newer app version.
 */
export async function migrate(db: Database, migrations: readonly Migration[] = MIGRATIONS): Promise<number> {
  const current = await getSchemaVersion(db);
  const latest = migrations.length ? migrations[migrations.length - 1].version : 0;
  if (current > latest) {
    throw new Error(
      `Database schema v${current} is newer than this app supports (v${latest}). Please update doFirst.`,
    );
  }
  for (const migration of migrations) {
    if (migration.version <= current) continue;
    await db.transaction(async (tx) => {
      await tx.exec(migration.sql);
      await tx.exec(`PRAGMA user_version = ${migration.version}`);
    });
  }
  return getSchemaVersion(db);
}
