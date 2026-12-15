import {
  isDayRating,
  isEnergy,
  validateCheckin,
  validateReflection,
  type CheckinInput,
  type DailyCheckin,
  type DailyReflection,
  type ReflectionInput,
} from '@/domain/daily';
import type { DayKey } from '@/lib/dates';
import type { Database, SqlExecutor } from '@/lib/db/types';

import { ValidationError } from './errors';
import type { DailyCheckinRow, DailyFocusTaskRow, DailyReflectionRow } from './rows';

function mapCheckin(row: DailyCheckinRow, taskIds: string[]): DailyCheckin {
  return {
    date: row.date,
    energy: isEnergy(row.energy) ? row.energy : 2,
    intention: row.intention ?? '',
    taskIds,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapReflection(row: DailyReflectionRow): DailyReflection {
  return {
    date: row.date,
    rating: isDayRating(row.rating) ? row.rating : 3,
    wentWell: row.went_well ?? '',
    toImprove: row.to_improve ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getCheckin(db: SqlExecutor, date: DayKey): Promise<DailyCheckin | null> {
  const row = await db.first<DailyCheckinRow>('SELECT * FROM daily_checkins WHERE date = ?', [date]);
  if (!row) return null;
  const picks = await db.all<DailyFocusTaskRow>('SELECT * FROM daily_focus_tasks WHERE date = ? ORDER BY position', [date]);
  return mapCheckin(row, picks.map((p) => p.task_id));
}

/**
 * Saves (or replaces) the day's check-in and its picks atomically. Picks for tasks that no longer
 * exist are dropped rather than failing the whole check-in.
 */
export async function saveCheckin(db: Database, input: CheckinInput, now: number = Date.now()): Promise<DailyCheckin> {
  const result = validateCheckin(input);
  if (!result.ok) throw new ValidationError(result.errors);
  const v = result.value;
  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO daily_checkins (date, energy, intention, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET energy = excluded.energy, intention = excluded.intention, updated_at = excluded.updated_at`,
      [v.date, v.energy, v.intention, now, now],
    );
    await tx.run('DELETE FROM daily_focus_tasks WHERE date = ?', [v.date]);
    let position = 0;
    for (const taskId of v.taskIds) {
      const exists = await tx.first<{ id: string }>('SELECT id FROM tasks WHERE id = ?', [taskId]);
      if (!exists) continue;
      await tx.run('INSERT INTO daily_focus_tasks (date, task_id, position) VALUES (?, ?, ?)', [v.date, taskId, position++]);
    }
  });
  const saved = await getCheckin(db, v.date);
  if (!saved) throw new Error('Check-in was not saved');
  return saved;
}

export async function getReflection(db: SqlExecutor, date: DayKey): Promise<DailyReflection | null> {
  const row = await db.first<DailyReflectionRow>('SELECT * FROM daily_reflections WHERE date = ?', [date]);
  return row ? mapReflection(row) : null;
}

export async function saveReflection(db: SqlExecutor, input: ReflectionInput, now: number = Date.now()): Promise<DailyReflection> {
  const result = validateReflection(input);
  if (!result.ok) throw new ValidationError(result.errors);
  const v = result.value;
  await db.run(
    `INSERT INTO daily_reflections (date, rating, went_well, to_improve, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET rating = excluded.rating, went_well = excluded.went_well,
       to_improve = excluded.to_improve, updated_at = excluded.updated_at`,
    [v.date, v.rating, v.wentWell, v.toImprove, now, now],
  );
  const saved = await getReflection(db, v.date);
  if (!saved) throw new Error('Reflection was not saved');
  return saved;
}

/** Reflections for days in [from, to], oldest first. */
export async function listReflections(db: SqlExecutor, from: DayKey, to: DayKey): Promise<DailyReflection[]> {
  const rows = await db.all<DailyReflectionRow>(
    'SELECT * FROM daily_reflections WHERE date >= ? AND date <= ? ORDER BY date',
    [from, to],
  );
  return rows.map(mapReflection);
}
