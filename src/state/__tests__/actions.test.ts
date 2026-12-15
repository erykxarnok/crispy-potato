/**
 * Screen-level mutations against real SQLite: deleting a scheduled task end to end, and the
 * feedback a user gets when a database action fails.
 */
import { Alert } from 'react-native';

import { createBlock, getBlock } from '@/data/blocksRepo';
import { NotFoundError, ValidationError } from '@/data/errors';
import { createTask, getTask } from '@/data/tasksRepo';
import { createDatabase } from '@/lib/db/database';
import { MIGRATIONS, migrate } from '@/lib/db/migrations';
import type { Database } from '@/lib/db/types';
import { createNodeDriver, createTestDatabase } from '@/test/nodeSqlite';

import { actionErrorMessage, attempt } from '../actionErrors';
import { removeTask, toggleTask } from '../actions';
import { useTimerStore } from '../timerStore';

jest.mock('@/services/haptics', () => ({
  haptics: { selection: jest.fn(), light: jest.fn(), medium: jest.fn(), success: jest.fn(), warning: jest.fn() },
}));

const mockSyncReminders = jest.fn(async () => {});
jest.mock('@/services/notifications', () => ({
  scheduleTimerNotification: async () => 'notification-1',
  cancelNotification: async () => {},
  ensureNotificationPermission: async () => true,
  syncBlockReminders: (...args: unknown[]) => mockSyncReminders(...(args as [])),
}));

let db: Database;
let alert: jest.SpyInstance;

beforeEach(async () => {
  db = await createTestDatabase();
  await useTimerStore.getState().hydrate(db);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockSyncReminders.mockClear();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await db.close();
});

describe('removeTask', () => {
  it('deletes a task the planner scheduled, keeps its block and clears it from the timer', async () => {
    const task = await createTask(db, { title: 'Write report' });
    const block = await createBlock(db, { date: '2026-12-15', startMinute: 540, endMinute: 570, taskId: task.id });
    await useTimerStore.getState().selectTask(task.id);

    const ok = await attempt('Could not delete task', () => removeTask(db, task.id));

    expect(ok).toBe(true);
    expect(alert).not.toHaveBeenCalled();
    expect(await getTask(db, task.id)).toBeNull();
    expect(await getBlock(db, block.id)).toMatchObject({ title: 'Write report', taskId: null });
    expect(useTimerStore.getState().state.taskId).toBeNull();
    expect(mockSyncReminders).toHaveBeenCalled();
  });

  it('tells the user and changes nothing when the database rejects the delete', async () => {
    // The original bug: a v1 database refuses to delete a scheduled task.
    const legacy = createDatabase(createNodeDriver());
    await migrate(legacy, MIGRATIONS.filter((m) => m.version === 1));
    const task = await createTask(legacy, { title: 'Write report' });
    await createBlock(legacy, { date: '2026-12-15', startMinute: 540, endMinute: 570, taskId: task.id });
    await useTimerStore.getState().hydrate(legacy);
    await useTimerStore.getState().selectTask(task.id);

    const ok = await attempt('Could not delete task', () => removeTask(legacy, task.id));

    expect(ok).toBe(false);
    expect(alert).toHaveBeenCalledWith('Could not delete task', 'Your change was not saved. Please try again.');
    expect(await getTask(legacy, task.id)).not.toBeNull();
    expect(useTimerStore.getState().state.taskId).toBe(task.id);
    await legacy.close();
  });
});

describe('action feedback', () => {
  it('reports a task that no longer exists', async () => {
    const ok = await attempt('Could not update task', () => toggleTask(db, { id: 'tsk_missing', completedAt: null }));
    expect(ok).toBe(false);
    expect(alert).toHaveBeenCalledWith('Could not update task', 'It may have been deleted already. Nothing was changed.');
  });

  it('explains each kind of failure in plain words', () => {
    expect(actionErrorMessage(new ValidationError({ title: 'Give the task a title.' }))).toBe('Give the task a title.');
    expect(actionErrorMessage(new NotFoundError('Task', 'x'))).toBe('It may have been deleted already. Nothing was changed.');
    expect(actionErrorMessage(new Error('SQLITE_BUSY'))).toBe('Your change was not saved. Please try again.');
    expect(actionErrorMessage('boom')).toBe('Your change was not saved. Please try again.');
  });

  it('resolves to true and shows nothing when the action succeeds', async () => {
    await expect(attempt('Could not add task', async () => {})).resolves.toBe(true);
    expect(alert).not.toHaveBeenCalled();
  });
});
