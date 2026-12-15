import type { Quadrant } from '@/domain/quadrants';
import { validateDelegation, validateTaskInput, type DelegationInput, type Task, type TaskInput } from '@/domain/tasks';
import { isDayKey, type DayKey } from '@/lib/dates';
import { createId } from '@/lib/id';
import type { SqlExecutor } from '@/lib/db/types';

import { NotFoundError, ValidationError } from './errors';
import { mapTask, type TaskRow } from './rows';

const SELECT = 'SELECT * FROM tasks';

/** Every task that has not been archived (archived tasks only appear in the archive). */
export async function listTasks(db: SqlExecutor): Promise<Task[]> {
  const rows = await db.all<TaskRow>(`${SELECT} WHERE archived_at IS NULL ORDER BY created_at ASC`);
  return rows.map(mapTask);
}

/** Tasks you let go of, most recently archived first. */
export async function listArchivedTasks(db: SqlExecutor): Promise<Task[]> {
  const rows = await db.all<TaskRow>(`${SELECT} WHERE archived_at IS NOT NULL ORDER BY archived_at DESC`);
  return rows.map(mapTask);
}

export async function getTask(db: SqlExecutor, id: string): Promise<Task | null> {
  const row = await db.first<TaskRow>(`${SELECT} WHERE id = ?`, [id]);
  return row ? mapTask(row) : null;
}

async function requireTask(db: SqlExecutor, id: string): Promise<Task> {
  const task = await getTask(db, id);
  if (!task) throw new NotFoundError('Task', id);
  return task;
}

export async function createTask(db: SqlExecutor, input: TaskInput, now: number = Date.now()): Promise<Task> {
  const result = validateTaskInput(input);
  if (!result.ok) throw new ValidationError(result.errors);
  const v = result.value;
  const id = createId('tsk');
  await db.run(
    `INSERT INTO tasks (id, title, description, due_date, due_time, priority, estimated_minutes,
       category_id, quadrant, completed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
    [id, v.title, v.description, v.dueDate, v.dueTime, v.priority, v.estimatedMinutes, v.categoryId, v.quadrant, now, now],
  );
  return requireTask(db, id);
}

export async function updateTask(
  db: SqlExecutor,
  id: string,
  input: TaskInput,
  now: number = Date.now(),
): Promise<Task> {
  const result = validateTaskInput(input);
  if (!result.ok) throw new ValidationError(result.errors);
  const v = result.value;
  const { changes } = await db.run(
    `UPDATE tasks SET title = ?, description = ?, due_date = ?, due_time = ?, priority = ?,
       estimated_minutes = ?, category_id = ?, quadrant = ?, updated_at = ?
     WHERE id = ?`,
    [v.title, v.description, v.dueDate, v.dueTime, v.priority, v.estimatedMinutes, v.categoryId, v.quadrant, now, id],
  );
  if (changes === 0) throw new NotFoundError('Task', id);
  return requireTask(db, id);
}

export async function setTaskCompleted(
  db: SqlExecutor,
  id: string,
  completed: boolean,
  now: number = Date.now(),
): Promise<void> {
  const { changes } = await db.run(
    'UPDATE tasks SET completed_at = ?, updated_at = ? WHERE id = ?',
    [completed ? now : null, now, id],
  );
  if (changes === 0) throw new NotFoundError('Task', id);
}

export async function setTaskQuadrant(
  db: SqlExecutor,
  id: string,
  quadrant: Quadrant | null,
  now: number = Date.now(),
): Promise<void> {
  const { changes } = await db.run('UPDATE tasks SET quadrant = ?, updated_at = ? WHERE id = ?', [quadrant, now, id]);
  if (changes === 0) throw new NotFoundError('Task', id);
}

/** Hands a task to someone else, optionally with a date to follow up. */
export async function delegateTask(
  db: SqlExecutor,
  id: string,
  input: DelegationInput,
  now: number = Date.now(),
): Promise<Task> {
  const result = validateDelegation(input);
  if (!result.ok) throw new ValidationError(result.errors);
  const { delegatedTo, followUpDate } = result.value;
  // Keep the original hand-off time when only the name or follow-up date changes.
  const { changes } = await db.run(
    `UPDATE tasks SET delegated_to = ?, follow_up_date = ?, delegated_at = COALESCE(delegated_at, ?), updated_at = ?
     WHERE id = ?`,
    [delegatedTo, followUpDate, now, now, id],
  );
  if (changes === 0) throw new NotFoundError('Task', id);
  return requireTask(db, id);
}

/** Takes a delegated task back: it is yours again. */
export async function clearDelegation(db: SqlExecutor, id: string, now: number = Date.now()): Promise<void> {
  const { changes } = await db.run(
    'UPDATE tasks SET delegated_to = NULL, delegated_at = NULL, follow_up_date = NULL, updated_at = ? WHERE id = ?',
    [now, id],
  );
  if (changes === 0) throw new NotFoundError('Task', id);
}

/**
 * Archives (lets go of) a task, or restores it. While archived, untitled time blocks linked to it
 * show its name, so the planner still reads correctly.
 */
export async function setTaskArchived(
  db: SqlExecutor,
  id: string,
  archived: boolean,
  now: number = Date.now(),
): Promise<void> {
  const { changes } = await db.run('UPDATE tasks SET archived_at = ?, updated_at = ? WHERE id = ?', [archived ? now : null, now, id]);
  if (changes === 0) throw new NotFoundError('Task', id);
  if (archived) {
    await db.run(
      `UPDATE time_blocks SET title = (SELECT trim(substr(trim(title), 1, 120)) FROM tasks WHERE id = ?), updated_at = ?
       WHERE task_id = ? AND length(trim(title)) = 0`,
      [id, now, id],
    );
  }
}

/** Moves a task's due date (keeping its time), e.g. "tomorrow" from the evening review. */
export async function setTaskDueDate(db: SqlExecutor, id: string, dueDate: DayKey | null, now: number = Date.now()): Promise<void> {
  if (dueDate !== null && !isDayKey(dueDate)) throw new ValidationError({ dueDate: 'Choose a valid date.' });
  const { changes } = await db.run(
    'UPDATE tasks SET due_date = ?, due_time = CASE WHEN ? IS NULL THEN NULL ELSE due_time END, updated_at = ? WHERE id = ?',
    [dueDate, dueDate, now, id],
  );
  if (changes === 0) throw new NotFoundError('Task', id);
}

export async function deleteTask(db: SqlExecutor, id: string): Promise<void> {
  await db.run('DELETE FROM tasks WHERE id = ?', [id]);
}

/** Permanently deletes every archived task. Returns how many were deleted. */
export async function deleteArchivedTasks(db: SqlExecutor): Promise<number> {
  const { changes } = await db.run('DELETE FROM tasks WHERE archived_at IS NOT NULL');
  return changes;
}

/** Completion timestamps in [from, to) for analytics. */
export async function listCompletionTimes(db: SqlExecutor, from: number, to: number): Promise<number[]> {
  const rows = await db.all<{ completed_at: number }>(
    'SELECT completed_at FROM tasks WHERE completed_at >= ? AND completed_at < ? ORDER BY completed_at',
    [from, to],
  );
  return rows.map((r) => r.completed_at);
}
