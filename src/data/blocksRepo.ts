import { validateBlockInput, type TimeBlock, type TimeBlockInput } from '@/domain/planner';
import type { DayKey } from '@/lib/dates';
import { createId } from '@/lib/id';
import type { SqlExecutor } from '@/lib/db/types';

import { NotFoundError, ValidationError } from './errors';
import { mapBlock, type TimeBlockRow } from './rows';

export async function listBlocksForDate(db: SqlExecutor, date: DayKey): Promise<TimeBlock[]> {
  const rows = await db.all<TimeBlockRow>(
    'SELECT * FROM time_blocks WHERE date = ? ORDER BY start_minute ASC, end_minute ASC',
    [date],
  );
  return rows.map(mapBlock);
}

/** Blocks with from <= date <= to. */
export async function listBlocksInRange(db: SqlExecutor, from: DayKey, to: DayKey): Promise<TimeBlock[]> {
  const rows = await db.all<TimeBlockRow>(
    'SELECT * FROM time_blocks WHERE date >= ? AND date <= ? ORDER BY date ASC, start_minute ASC',
    [from, to],
  );
  return rows.map(mapBlock);
}

export async function getBlock(db: SqlExecutor, id: string): Promise<TimeBlock | null> {
  const row = await db.first<TimeBlockRow>('SELECT * FROM time_blocks WHERE id = ?', [id]);
  return row ? mapBlock(row) : null;
}

export async function createBlock(db: SqlExecutor, input: TimeBlockInput, now: number = Date.now()): Promise<TimeBlock> {
  const result = validateBlockInput(input);
  if (!result.ok) throw new ValidationError(result.errors);
  const v = result.value;
  const id = createId('blk');
  await db.run(
    `INSERT INTO time_blocks (id, date, start_minute, end_minute, title, task_id, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, v.date, v.startMinute, v.endMinute, v.title, v.taskId, v.notes, now, now],
  );
  const block = await getBlock(db, id);
  if (!block) throw new NotFoundError('Time block', id);
  return block;
}

export async function updateBlock(
  db: SqlExecutor,
  id: string,
  input: TimeBlockInput,
  now: number = Date.now(),
): Promise<TimeBlock> {
  const result = validateBlockInput(input);
  if (!result.ok) throw new ValidationError(result.errors);
  const v = result.value;
  const { changes } = await db.run(
    `UPDATE time_blocks SET date = ?, start_minute = ?, end_minute = ?, title = ?, task_id = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [v.date, v.startMinute, v.endMinute, v.title, v.taskId, v.notes, now, id],
  );
  if (changes === 0) throw new NotFoundError('Time block', id);
  const block = await getBlock(db, id);
  if (!block) throw new NotFoundError('Time block', id);
  return block;
}

export async function deleteBlock(db: SqlExecutor, id: string): Promise<void> {
  await db.run('DELETE FROM time_blocks WHERE id = ?', [id]);
}

/** Ids of tasks that have at least one block on the given day. */
export async function listScheduledTaskIds(db: SqlExecutor, date: DayKey): Promise<Set<string>> {
  const rows = await db.all<{ task_id: string }>(
    'SELECT DISTINCT task_id FROM time_blocks WHERE date = ? AND task_id IS NOT NULL',
    [date],
  );
  return new Set(rows.map((r) => r.task_id));
}

/** Ids of tasks that have a block on `from` or any later day ("already on the calendar"). */
export async function listTaskIdsScheduledFrom(db: SqlExecutor, from: DayKey): Promise<Set<string>> {
  const rows = await db.all<{ task_id: string }>(
    'SELECT DISTINCT task_id FROM time_blocks WHERE date >= ? AND task_id IS NOT NULL',
    [from],
  );
  return new Set(rows.map((r) => r.task_id));
}
