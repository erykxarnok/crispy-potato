/**
 * Screen-level mutations against real SQLite: deleting a scheduled task end to end, and the
 * feedback a user gets when a database action fails.
 */
import { Alert } from 'react-native';

import { createBlock, getBlock } from '@/data/blocksRepo';
import { NotFoundError, ValidationError } from '@/data/errors';
import { getCheckin, getReflection } from '@/data/dailyRepo';
import { createTask, getTask, listArchivedTasks, listTasks } from '@/data/tasksRepo';
import { createDatabase } from '@/lib/db/database';
import { MIGRATIONS, migrate } from '@/lib/db/migrations';
import type { Database } from '@/lib/db/types';
import { createNodeDriver, createTestDatabase } from '@/test/nodeSqlite';

import { actionErrorMessage, attempt } from '../actionErrors';
import { archiveTasks, checkIn, clearArchive, delegate, reflect, removeTask, restoreTask, takeBack, toggleTask } from '../actions';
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

describe('archive actions', () => {
  it('lets go of tasks, clears them from the timer, restores and empties the archive', async () => {
    const keep = await createTask(db, { title: 'Keep' });
    const a = await createTask(db, { title: 'Old idea', quadrant: 'eliminate' });
    const b = await createTask(db, { title: 'Busywork', quadrant: 'eliminate' });
    await useTimerStore.getState().selectTask(a.id);

    expect(await attempt('Could not archive tasks', () => archiveTasks(db, [a.id, b.id]))).toBe(true);
    expect((await listTasks(db)).map((t) => t.id)).toEqual([keep.id]);
    expect(useTimerStore.getState().state.taskId).toBeNull();

    await restoreTask(db, a.id);
    expect((await listTasks(db)).map((t) => t.id)).toEqual([keep.id, a.id]);

    expect(await clearArchive(db)).toBe(1);
    expect(await getTask(db, b.id)).toBeNull();
    expect(await listArchivedTasks(db)).toEqual([]);
  });

  it('archives all or nothing', async () => {
    const a = await createTask(db, { title: 'A' });
    const ok = await attempt('Could not archive tasks', () => archiveTasks(db, [a.id, 'tsk_missing']));
    expect(ok).toBe(false);
    expect(alert).toHaveBeenCalledWith('Could not archive tasks', 'It may have been deleted already. Nothing was changed.');
    expect((await listTasks(db)).map((t) => t.id)).toEqual([a.id]);
  });
});

describe('delegate actions', () => {
  it('moves an unsorted task to Delegate, keeps a chosen quadrant, and takes it back', async () => {
    const unsorted = await createTask(db, { title: 'Order supplies' });
    const urgent = await createTask(db, { title: 'Call the bank', quadrant: 'do' });
    await delegate(db, unsorted, { delegatedTo: 'Sam', followUpDate: '2026-12-18' });
    await delegate(db, urgent, { delegatedTo: 'Ana' });
    expect(await getTask(db, unsorted.id)).toMatchObject({ quadrant: 'delegate', delegatedTo: 'Sam' });
    expect(await getTask(db, urgent.id)).toMatchObject({ quadrant: 'do', delegatedTo: 'Ana' });
    await takeBack(db, unsorted.id);
    expect(await getTask(db, unsorted.id)).toMatchObject({ quadrant: 'delegate', delegatedTo: null });
  });

  it('changes nothing when the hand-off is invalid', async () => {
    const t = await createTask(db, { title: 'X' });
    expect(await attempt('Could not delegate task', () => delegate(db, t, { delegatedTo: ' ' }))).toBe(false);
    expect(alert).toHaveBeenCalledWith('Could not delegate task', 'Who is taking this on?');
    expect(await getTask(db, t.id)).toMatchObject({ quadrant: null, delegatedTo: null });
  });
});

describe('check-in action', () => {
  it('saves picks in order, edits them in place and drops a pick when its task is deleted', async () => {
    const a = await createTask(db, { title: 'Plan week' });
    const b = await createTask(db, { title: 'Gym' });
    await checkIn(db, { date: '2026-12-15', energy: 2, intention: ' Send the proposal ', taskIds: [b.id, a.id] });
    expect(await getCheckin(db, '2026-12-15')).toMatchObject({ energy: 2, intention: 'Send the proposal', taskIds: [b.id, a.id] });

    await checkIn(db, { date: '2026-12-15', energy: 3, taskIds: [a.id] });
    expect(await getCheckin(db, '2026-12-15')).toMatchObject({ energy: 3, intention: '', taskIds: [a.id] });

    await removeTask(db, a.id);
    expect(await getCheckin(db, '2026-12-15')).toMatchObject({ energy: 3, taskIds: [] });
  });

  it('keeps the saved check-in when the new one is invalid', async () => {
    await checkIn(db, { date: '2026-12-15', energy: 1 });
    expect(await attempt('Could not save check-in', () => checkIn(db, { date: '2026-12-15', energy: 7 }))).toBe(false);
    expect(alert).toHaveBeenCalledWith('Could not save check-in', 'How is your energy?');
    expect(await getCheckin(db, '2026-12-15')).toMatchObject({ energy: 1 });
  });
});

describe('reflect action', () => {
  it('saves the reflection and moves or lets go of unfinished tasks in one step', async () => {
    const move = await createTask(db, { title: 'Draft slides', dueDate: '2026-12-14', dueTime: '09:00' });
    const drop = await createTask(db, { title: 'Old idea', dueDate: '2026-12-15' });
    const keep = await createTask(db, { title: 'Read', dueDate: '2026-12-15' });
    await useTimerStore.getState().selectTask(drop.id);

    await reflect(db, { date: '2026-12-15', rating: 4, wentWell: 'Shipped it' }, { tomorrow: [move.id], letGo: [drop.id] });

    expect(await getReflection(db, '2026-12-15')).toMatchObject({ rating: 4, wentWell: 'Shipped it', toImprove: '' });
    expect(await getTask(db, move.id)).toMatchObject({ dueDate: '2026-12-16', dueTime: '09:00' });
    expect(await getTask(db, drop.id)).toMatchObject({ archivedAt: expect.any(Number) });
    expect(await getTask(db, keep.id)).toMatchObject({ dueDate: '2026-12-15', archivedAt: null });
    expect(useTimerStore.getState().state.taskId).toBeNull();
  });

  it('changes nothing when any part fails', async () => {
    const move = await createTask(db, { title: 'Draft slides', dueDate: '2026-12-14' });
    const ok = await attempt('Could not save reflection', () =>
      reflect(db, { date: '2026-12-15', rating: 3 }, { tomorrow: [move.id], letGo: ['missing-task'] }),
    );
    expect(ok).toBe(false);
    expect(alert).toHaveBeenCalledWith('Could not save reflection', 'It may have been deleted already. Nothing was changed.');
    expect(await getReflection(db, '2026-12-15')).toBeNull();
    expect(await getTask(db, move.id)).toMatchObject({ dueDate: '2026-12-14' });
  });
});
