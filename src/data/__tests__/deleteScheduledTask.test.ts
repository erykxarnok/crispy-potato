/**
 * Regression tests for deleting a task that has been scheduled on the planner.
 *
 * The planner's "Add to the next free slot" creates a block linked to the task with no title of its
 * own. On the v1 schema, deleting that task set the block's task_id to NULL, which broke the block's
 * "title or task" CHECK, so SQLite rejected the whole delete ("CHECK constraint failed"). Migration
 * v2 copies the task's title into such blocks before the task is deleted.
 */
import { validateBlockInput } from '@/domain/planner';
import { createDatabase } from '@/lib/db/database';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, getSchemaVersion, migrate } from '@/lib/db/migrations';
import type { Database } from '@/lib/db/types';
import { createNodeDriver, createTestDatabase } from '@/test/nodeSqlite';

import { createBlock, getBlock, listBlocksForDate, updateBlock } from '../blocksRepo';
import { listSessionsBetween, recordSession } from '../sessionsRepo';
import { createTask, deleteTask, getTask, listTasks } from '../tasksRepo';
import { loadTimer, saveTimer } from '../timerRepo';

const V1_ONLY = MIGRATIONS.filter((m) => m.version === 1);
const DAY = '2026-12-15';

async function openV1Database(): Promise<Database> {
  const db = createDatabase(createNodeDriver());
  expect(await migrate(db, V1_ONLY)).toBe(1);
  return db;
}

/** The exact shape the planner's "next free slot" action creates: linked task, no title. */
async function scheduleLikePlanner(db: Database, taskId: string, startMinute = 540) {
  return createBlock(db, { date: DAY, startMinute, endMinute: startMinute + 30, taskId });
}

describe('deleting a scheduled task', () => {
  it('reproduces the original failure on the v1 schema', async () => {
    const db = await openV1Database();
    const task = await createTask(db, { title: 'Write report' });
    await scheduleLikePlanner(db, task.id);

    await expect(deleteTask(db, task.id)).rejects.toThrow(/CHECK constraint failed/);
    // Nothing was deleted.
    expect(await getTask(db, task.id)).not.toBeNull();
    expect(await listBlocksForDate(db, DAY)).toHaveLength(1);
    await db.close();
  });

  it('upgrades an existing v1 database and then deletes the task, keeping its blocks', async () => {
    const db = await openV1Database();
    const task = await createTask(db, { title: 'Write report' });
    const untitled = await createBlock(db, { date: DAY, startMinute: 540, endMinute: 600, taskId: task.id, notes: 'Draft the intro' });
    const titled = await createBlock(db, { date: DAY, startMinute: 660, endMinute: 690, taskId: task.id, title: 'Review with Sam' });
    const other = await createTask(db, { title: 'Gym' });
    const otherBlock = await scheduleLikePlanner(db, other.id, 1080);

    expect(await migrate(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(LATEST_SCHEMA_VERSION).toBeGreaterThanOrEqual(2);

    await expect(deleteTask(db, task.id)).resolves.toBeUndefined();
    expect(await getTask(db, task.id)).toBeNull();

    // The untitled block keeps its time and notes and now carries the task's name.
    expect(await getBlock(db, untitled.id)).toMatchObject({
      date: DAY,
      startMinute: 540,
      endMinute: 600,
      title: 'Write report',
      taskId: null,
      notes: 'Draft the intro',
    });
    // A block with its own title keeps that title.
    expect(await getBlock(db, titled.id)).toMatchObject({ title: 'Review with Sam', taskId: null });
    // Blocks of other tasks are untouched.
    expect(await getBlock(db, otherBlock.id)).toMatchObject({ title: '', taskId: other.id });
    await db.close();
  });

  describe('on the latest schema', () => {
    let db: Database;
    beforeEach(async () => {
      db = await createTestDatabase();
    });
    afterEach(async () => {
      await db.close();
    });

    it('includes migration v2 on a fresh database', async () => {
      expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
      const trigger = await db.first<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'trigger' AND name = 'tasks_before_delete_keep_block_titles'",
      );
      expect(trigger?.name).toBe('tasks_before_delete_keep_block_titles');
    });

    it('deletes a task scheduled on several days and keeps every block', async () => {
      const task = await createTask(db, { title: 'Study for exam' });
      const a = await scheduleLikePlanner(db, task.id, 540);
      const b = await createBlock(db, { date: '2026-12-16', startMinute: 600, endMinute: 660, taskId: task.id });

      await deleteTask(db, task.id);

      expect(await listTasks(db)).toHaveLength(0);
      for (const id of [a.id, b.id]) {
        expect(await getBlock(db, id)).toMatchObject({ title: 'Study for exam', taskId: null });
      }
    });

    it('fits a long task title into the block title limit so the block stays editable', async () => {
      const title = 'x'.repeat(150) + ' tail';
      const task = await createTask(db, { title });
      const block = await scheduleLikePlanner(db, task.id);

      await deleteTask(db, task.id);

      const kept = await getBlock(db, block.id);
      expect(kept?.title).toBe('x'.repeat(120));
      const input = { date: kept!.date, startMinute: kept!.startMinute, endMinute: kept!.endMinute, title: kept!.title, taskId: null };
      expect(validateBlockInput(input).ok).toBe(true);
      await expect(updateBlock(db, block.id, { ...input, endMinute: kept!.endMinute + 15 })).resolves.toMatchObject({ title: 'x'.repeat(120) });
    });

    it('also clears the task from the timer and focus history', async () => {
      const task = await createTask(db, { title: 'Client project' });
      await scheduleLikePlanner(db, task.id);
      await recordSession(db, { phase: 'focus', outcome: 'completed', taskId: task.id, plannedSeconds: 1500, actualSeconds: 1500, startedAt: 100, endedAt: 1600 });
      const state = { phase: 'focus' as const, status: 'idle' as const, taskId: task.id, durationMs: 1_500_000, endsAt: null, remainingMs: null, startedAt: null, completedFocusCount: 0 };
      await saveTimer(db, { state, notificationId: null });

      await deleteTask(db, task.id);

      expect((await loadTimer(db))?.state.taskId).toBeNull();
      const sessions = await listSessionsBetween(db, 0, 10_000);
      expect(sessions).toHaveLength(1);
      expect(sessions[0].taskId).toBeNull();
    });
  });
});
