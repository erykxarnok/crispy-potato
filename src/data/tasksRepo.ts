import type { Quadrant } from '@/domain/quadrants';
import { validateTaskInput, type Task, type TaskInput } from '@/domain/tasks';
import { createId } from '@/lib/id';
import type { SqlExecutor } from '@/lib/db/types';

import { NotFoundError, ValidationError } from './errors';
import { mapTask, type TaskRow } from './rows';

const SELECT = 'SELECT * FROM tasks';

export async function listTasks(db: SqlExecutor): Promise<Task[]> {
  const rows = await db.all<TaskRow>(`${SELECT} ORDER BY created_at ASC`);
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

export async function deleteTask(db: SqlExecutor, id: string): Promise<void> {
  await db.run('DELETE FROM tasks WHERE id = ?', [id]);
}

/** Completion timestamps in [from, to) for analytics. */
export async function listCompletionTimes(db: SqlExecutor, from: number, to: number): Promise<number[]> {
  const rows = await db.all<{ completed_at: number }>(
    'SELECT completed_at FROM tasks WHERE completed_at >= ? AND completed_at < ? ORDER BY completed_at',
    [from, to],
  );
  return rows.map((r) => r.completed_at);
}
