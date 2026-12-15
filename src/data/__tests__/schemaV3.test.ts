/**
 * Schema v3: delegation, archive, daily check-in and reflection, against real SQLite.
 */
import { createDatabase } from '@/lib/db/database';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, getSchemaVersion, migrate } from '@/lib/db/migrations';
import type { Database } from '@/lib/db/types';
import { createNodeDriver, createTestDatabase } from '@/test/nodeSqlite';

import { resetAllData } from '../backupRepo';
import { createBlock, getBlock } from '../blocksRepo';
import { getCheckin, getReflection, listReflections, saveCheckin, saveReflection } from '../dailyRepo';
import { NotFoundError, ValidationError } from '../errors';
import {
  clearDelegation,
  createTask,
  delegateTask,
  deleteTask,
  getTask,
  listArchivedTasks,
  listTasks,
  setTaskArchived,
  setTaskDueDate,
  updateTask,
} from '../tasksRepo';

describe('migration v3', () => {
  it('upgrades a v2 database in place and keeps existing tasks', async () => {
    const db = createDatabase(createNodeDriver());
    await migrate(db, MIGRATIONS.filter((m) => m.version <= 2));
    const task = await createTask(db, { title: 'Before upgrade', dueDate: '2026-12-15' }, 1000);
    expect(await migrate(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(LATEST_SCHEMA_VERSION).toBeGreaterThanOrEqual(3);
    expect(await getTask(db, task.id)).toMatchObject({
      title: 'Before upgrade',
      dueDate: '2026-12-15',
      delegatedTo: null,
      delegatedAt: null,
      followUpDate: null,
      archivedAt: null,
    });
    await db.close();
  });
});

describe('schema v3 repositories', () => {
  let db: Database;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('runs every migration on a fresh database', async () => {
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
  });

  describe('delegation', () => {
    it('hands a task to someone, updates the follow-up and takes it back', async () => {
      const task = await createTask(db, { title: 'Book venue', quadrant: 'delegate' });
      const delegated = await delegateTask(db, task.id, { delegatedTo: '  Sam   Lee ', followUpDate: '2026-12-18' }, 5000);
      expect(delegated).toMatchObject({ delegatedTo: 'Sam Lee', followUpDate: '2026-12-18', delegatedAt: 5000 });

      // Changing the follow-up keeps the original hand-off time.
      const moved = await delegateTask(db, task.id, { delegatedTo: 'Sam Lee', followUpDate: null }, 9000);
      expect(moved).toMatchObject({ followUpDate: null, delegatedAt: 5000, updatedAt: 9000 });

      // Editing the task's details never drops the delegation.
      await updateTask(db, task.id, { title: 'Book the venue', quadrant: 'delegate' });
      expect(await getTask(db, task.id)).toMatchObject({ title: 'Book the venue', delegatedTo: 'Sam Lee' });

      await clearDelegation(db, task.id);
      expect(await getTask(db, task.id)).toMatchObject({ delegatedTo: null, delegatedAt: null, followUpDate: null });
    });

    it('rejects invalid delegation input and unknown tasks', async () => {
      const task = await createTask(db, { title: 'X' });
      await expect(delegateTask(db, task.id, { delegatedTo: '   ' })).rejects.toBeInstanceOf(ValidationError);
      await expect(delegateTask(db, task.id, { delegatedTo: 'a'.repeat(81) })).rejects.toBeInstanceOf(ValidationError);
      await expect(delegateTask(db, task.id, { delegatedTo: 'Sam', followUpDate: '18/12/2026' })).rejects.toBeInstanceOf(ValidationError);
      await expect(delegateTask(db, 'tsk_missing', { delegatedTo: 'Sam' })).rejects.toBeInstanceOf(NotFoundError);
      await expect(clearDelegation(db, 'tsk_missing')).rejects.toBeInstanceOf(NotFoundError);
    });

    it('enforces the delegation constraints in the schema itself', async () => {
      const task = await createTask(db, { title: 'X' });
      await expect(db.run('UPDATE tasks SET delegated_to = ? WHERE id = ?', ['  ', task.id])).rejects.toThrow(/CHECK/);
      await expect(db.run('UPDATE tasks SET follow_up_date = ? WHERE id = ?', ['soon', task.id])).rejects.toThrow(/CHECK/);
    });
  });

  describe('archive', () => {
    it('removes a task from every list, keeps it in the archive and restores it', async () => {
      const keep = await createTask(db, { title: 'Keep' });
      const drop = await createTask(db, { title: 'Reorganise old files', quadrant: 'eliminate' });
      await setTaskArchived(db, drop.id, true, 7000);

      expect((await listTasks(db)).map((t) => t.id)).toEqual([keep.id]);
      expect(await listArchivedTasks(db)).toEqual([expect.objectContaining({ id: drop.id, archivedAt: 7000 })]);
      // Still readable directly (the editor can open it).
      expect(await getTask(db, drop.id)).toMatchObject({ archivedAt: 7000 });

      await setTaskArchived(db, drop.id, false);
      expect((await listTasks(db)).map((t) => t.id)).toEqual([keep.id, drop.id]);
      expect(await listArchivedTasks(db)).toEqual([]);
    });

    it('names untitled blocks after the archived task and still allows deleting it', async () => {
      const task = await createTask(db, { title: 'Sort photos' });
      const block = await createBlock(db, { date: '2026-12-15', startMinute: 600, endMinute: 630, taskId: task.id });
      const titled = await createBlock(db, { date: '2026-12-15', startMinute: 700, endMinute: 730, taskId: task.id, title: 'Own name' });
      await setTaskArchived(db, task.id, true);
      expect(await getBlock(db, block.id)).toMatchObject({ title: 'Sort photos', taskId: task.id });
      expect(await getBlock(db, titled.id)).toMatchObject({ title: 'Own name' });
      await deleteTask(db, task.id);
      expect(await getBlock(db, block.id)).toMatchObject({ title: 'Sort photos', taskId: null });
    });

    it('rejects archiving an unknown task', async () => {
      await expect(setTaskArchived(db, 'tsk_missing', true)).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  it('moves a due date and clears the time when the date is cleared', async () => {
    const task = await createTask(db, { title: 'Call', dueDate: '2026-12-15', dueTime: '09:30' });
    await setTaskDueDate(db, task.id, '2026-12-16');
    expect(await getTask(db, task.id)).toMatchObject({ dueDate: '2026-12-16', dueTime: '09:30' });
    await setTaskDueDate(db, task.id, null);
    expect(await getTask(db, task.id)).toMatchObject({ dueDate: null, dueTime: null });
    await expect(setTaskDueDate(db, task.id, 'tomorrow')).rejects.toBeInstanceOf(ValidationError);
    await expect(setTaskDueDate(db, 'tsk_missing', null)).rejects.toBeInstanceOf(NotFoundError);
  });

  describe('daily check-in', () => {
    it('saves energy, intention and ordered picks, and replaces them on a second save', async () => {
      const a = await createTask(db, { title: 'A' });
      const b = await createTask(db, { title: 'B' });
      const c = await createTask(db, { title: 'C' });
      const saved = await saveCheckin(db, { date: '2026-12-15', energy: 3, intention: '  Ship the   draft ', taskIds: [c.id, a.id] }, 100);
      expect(saved).toEqual({ date: '2026-12-15', energy: 3, intention: 'Ship the draft', taskIds: [c.id, a.id], createdAt: 100, updatedAt: 100 });

      const again = await saveCheckin(db, { date: '2026-12-15', energy: 1, taskIds: [b.id] }, 200);
      expect(again).toMatchObject({ energy: 1, intention: '', taskIds: [b.id], createdAt: 100, updatedAt: 200 });
      expect(await getCheckin(db, '2026-12-16')).toBeNull();
    });

    it('drops picks for missing tasks and forgets picks of deleted tasks', async () => {
      const a = await createTask(db, { title: 'A' });
      const b = await createTask(db, { title: 'B' });
      const saved = await saveCheckin(db, { date: '2026-12-15', energy: 2, taskIds: ['tsk_gone', a.id, b.id] });
      expect(saved.taskIds).toEqual([a.id, b.id]);
      await deleteTask(db, a.id);
      expect((await getCheckin(db, '2026-12-15'))?.taskIds).toEqual([b.id]);
    });

    it('validates input and leaves nothing behind on failure', async () => {
      const ids = await Promise.all(['1', '2', '3', '4'].map(async (t) => (await createTask(db, { title: t })).id));
      await expect(saveCheckin(db, { date: '2026-12-15', energy: 2, taskIds: ids })).rejects.toBeInstanceOf(ValidationError);
      await expect(saveCheckin(db, { date: '2026-12-15', energy: 0 })).rejects.toBeInstanceOf(ValidationError);
      await expect(saveCheckin(db, { date: '2026-12-15', energy: 2, intention: 'x'.repeat(141) })).rejects.toBeInstanceOf(ValidationError);
      await expect(saveCheckin(db, { date: 'today', energy: 2 })).rejects.toBeInstanceOf(ValidationError);
      expect(await getCheckin(db, '2026-12-15')).toBeNull();
    });
  });

  describe('reflection', () => {
    it('saves, updates and lists reflections by day', async () => {
      await saveReflection(db, { date: '2026-12-14', rating: 2, toImprove: 'Start earlier' }, 10);
      const saved = await saveReflection(db, { date: '2026-12-15', rating: 4, wentWell: ' Finished the draft ' }, 20);
      expect(saved).toEqual({ date: '2026-12-15', rating: 4, wentWell: 'Finished the draft', toImprove: '', createdAt: 20, updatedAt: 20 });
      await saveReflection(db, { date: '2026-12-15', rating: 5, wentWell: 'Shipped it' }, 30);
      expect(await getReflection(db, '2026-12-15')).toMatchObject({ rating: 5, wentWell: 'Shipped it', createdAt: 20, updatedAt: 30 });
      expect((await listReflections(db, '2026-12-01', '2026-12-31')).map((r) => [r.date, r.rating])).toEqual([
        ['2026-12-14', 2],
        ['2026-12-15', 5],
      ]);
    });

    it('rejects invalid ratings and notes', async () => {
      await expect(saveReflection(db, { date: '2026-12-15', rating: 6 })).rejects.toBeInstanceOf(ValidationError);
      await expect(saveReflection(db, { date: '2026-12-15', rating: 3, wentWell: 'x'.repeat(501) })).rejects.toBeInstanceOf(ValidationError);
      await expect(db.run("INSERT INTO daily_reflections (date, rating, created_at, updated_at) VALUES ('2026-12-15', 0, 0, 0)")).rejects.toThrow(/CHECK/);
    });
  });

  it('reset clears check-ins and reflections too', async () => {
    const t = await createTask(db, { title: 'A' });
    await saveCheckin(db, { date: '2026-12-15', energy: 2, taskIds: [t.id] });
    await saveReflection(db, { date: '2026-12-15', rating: 3 });
    await resetAllData(db);
    expect(await getCheckin(db, '2026-12-15')).toBeNull();
    expect(await getReflection(db, '2026-12-15')).toBeNull();
    expect(await listTasks(db)).toEqual([]);
  });
});
