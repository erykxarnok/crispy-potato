import { createBlock, deleteBlock, updateBlock } from '@/data/blocksRepo';
import { createCategory, deleteCategory, updateCategory } from '@/data/categoriesRepo';
import { createTask, deleteTask, setTaskCompleted, setTaskQuadrant, updateTask } from '@/data/tasksRepo';
import type { CategoryInput } from '@/domain/categories';
import type { TimeBlockInput } from '@/domain/planner';
import type { Quadrant } from '@/domain/quadrants';
import type { Task, TaskInput } from '@/domain/tasks';
import type { Database } from '@/lib/db/types';
import { syncBlockReminders } from '@/services/notifications';

import { invalidate } from './liveQuery';
import { useTimerStore } from './timerStore';

/**
 * Mutations used by screens. Each one writes to SQLite first, then invalidates the affected live
 * queries and refreshes side effects (block reminders, the focus timer's task).
 */

export async function addTask(db: Database, input: TaskInput): Promise<Task> {
  const task = await createTask(db, input);
  invalidate('tasks');
  return task;
}

export async function editTask(db: Database, id: string, input: TaskInput): Promise<Task> {
  const task = await updateTask(db, id, input);
  invalidate('tasks');
  void syncBlockReminders(db);
  return task;
}

export async function toggleTask(db: Database, task: Pick<Task, 'id' | 'completedAt'>): Promise<void> {
  await setTaskCompleted(db, task.id, task.completedAt === null);
  invalidate('tasks');
}

export async function moveTask(db: Database, id: string, quadrant: Quadrant | null): Promise<void> {
  await setTaskQuadrant(db, id, quadrant);
  invalidate('tasks');
}

export async function removeTask(db: Database, id: string): Promise<void> {
  await deleteTask(db, id);
  if (useTimerStore.getState().state.taskId === id) await useTimerStore.getState().selectTask(null);
  invalidate('tasks', 'blocks', 'sessions');
  void syncBlockReminders(db);
}

export async function addBlock(db: Database, input: TimeBlockInput) {
  const block = await createBlock(db, input);
  invalidate('blocks');
  void syncBlockReminders(db);
  return block;
}

export async function editBlock(db: Database, id: string, input: TimeBlockInput) {
  const block = await updateBlock(db, id, input);
  invalidate('blocks');
  void syncBlockReminders(db);
  return block;
}

export async function removeBlock(db: Database, id: string): Promise<void> {
  await deleteBlock(db, id);
  invalidate('blocks');
  void syncBlockReminders(db);
}

export async function addCategory(db: Database, input: CategoryInput) {
  const category = await createCategory(db, input);
  invalidate('categories');
  return category;
}

export async function editCategory(db: Database, id: string, input: CategoryInput) {
  await updateCategory(db, id, input);
  invalidate('categories');
}

export async function removeCategory(db: Database, id: string) {
  await deleteCategory(db, id);
  invalidate('categories', 'tasks');
}
