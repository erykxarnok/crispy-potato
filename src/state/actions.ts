import { createBlock, deleteBlock, updateBlock } from '@/data/blocksRepo';
import { createCategory, deleteCategory, updateCategory } from '@/data/categoriesRepo';
import { saveCheckin, saveReflection } from '@/data/dailyRepo';
import {
  clearDelegation,
  createTask,
  delegateTask,
  deleteArchivedTasks,
  deleteTask,
  setTaskArchived,
  setTaskCompleted,
  setTaskDueDate,
  setTaskQuadrant,
  updateTask,
} from '@/data/tasksRepo';
import type { CategoryInput } from '@/domain/categories';
import type { CheckinInput, ReflectionInput } from '@/domain/daily';
import type { TimeBlockInput } from '@/domain/planner';
import type { Quadrant } from '@/domain/quadrants';
import type { DelegationInput, Task, TaskInput } from '@/domain/tasks';
import { addDays } from '@/lib/dates';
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

/**
 * Lets go of tasks (Eliminate): they leave every list but stay in the archive, where they can be
 * restored. A timer pointed at one of them lets go of it too.
 */
export async function archiveTasks(db: Database, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  await db.transaction(async (tx) => {
    for (const id of ids) await setTaskArchived(tx, id, true);
  });
  const timerTask = useTimerStore.getState().state.taskId;
  if (timerTask && ids.includes(timerTask)) await useTimerStore.getState().selectTask(null);
  invalidate('tasks', 'blocks');
  void syncBlockReminders(db);
}

/** Empties the archive for good (their blocks stay on the planner under the task's name). */
export async function clearArchive(db: Database): Promise<number> {
  const count = await deleteArchivedTasks(db);
  invalidate('tasks', 'blocks', 'sessions');
  void syncBlockReminders(db);
  return count;
}

export async function restoreTask(db: Database, id: string): Promise<void> {
  await setTaskArchived(db, id, false);
  invalidate('tasks', 'blocks');
  void syncBlockReminders(db);
}

/** Hands a task to someone; an unsorted task moves to the Delegate quadrant in the same step. */
export async function delegate(db: Database, task: Pick<Task, 'id' | 'quadrant'>, input: DelegationInput): Promise<Task> {
  const updated = await db.transaction(async (tx) => {
    if (task.quadrant === null) await setTaskQuadrant(tx, task.id, 'delegate');
    return delegateTask(tx, task.id, input);
  });
  invalidate('tasks');
  return updated;
}

/** The task is yours again. */
export async function takeBack(db: Database, id: string): Promise<void> {
  await clearDelegation(db, id);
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

export async function checkIn(db: Database, input: CheckinInput) {
  const saved = await saveCheckin(db, input);
  invalidate('daily');
  return saved;
}

/** The evening reflection's decisions for tasks left open today. */
export interface CarryOverPlan {
  /** Due the day after the reflection. */
  tomorrow?: readonly string[];
  /** Archived (Eliminate). */
  letGo?: readonly string[];
}

/** Saves the reflection and carries out its task decisions, all or nothing. */
export async function reflect(db: Database, input: ReflectionInput, plan: CarryOverPlan = {}) {
  const tomorrow = plan.tomorrow ?? [];
  const letGo = plan.letGo ?? [];
  const saved = await db.transaction(async (tx) => {
    const reflection = await saveReflection(tx, input);
    const next = addDays(reflection.date, 1);
    for (const id of tomorrow) await setTaskDueDate(tx, id, next);
    for (const id of letGo) await setTaskArchived(tx, id, true);
    return reflection;
  });
  if (letGo.length > 0) {
    const timerTask = useTimerStore.getState().state.taskId;
    if (timerTask && letGo.includes(timerTask)) await useTimerStore.getState().selectTask(null);
    invalidate('daily', 'tasks', 'blocks');
    void syncBlockReminders(db);
  } else if (tomorrow.length > 0) {
    invalidate('daily', 'tasks');
  } else {
    invalidate('daily');
  }
  return saved;
}
