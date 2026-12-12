import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createDatabase } from '@/lib/db/database';
import { LATEST_SCHEMA_VERSION, getSchemaVersion, migrate } from '@/lib/db/migrations';
import type { Database } from '@/lib/db/types';
import { createNodeDriver, createTestDatabase } from '@/test/nodeSqlite';

import { exportAllData, resetAllData } from '../backupRepo';
import {
  createBlock,
  deleteBlock,
  listBlocksForDate,
  listBlocksInRange,
  listScheduledTaskIds,
  listTaskIdsScheduledFrom,
  updateBlock,
} from '../blocksRepo';
import { createCategory, deleteCategory, listCategories, updateCategory } from '../categoriesRepo';
import { ValidationError } from '../errors';
import { listRecentFocusSessions, listSessionsBetween, recordSession } from '../sessionsRepo';
import { loadSettings, saveSettings } from '../settingsRepo';
import {
  createTask,
  deleteTask,
  getTask,
  listCompletionTimes,
  listTasks,
  setTaskCompleted,
  setTaskQuadrant,
  updateTask,
} from '../tasksRepo';
import { loadTimer, saveTimer } from '../timerRepo';

describe('SQLite persistence', () => {
  let db: Database;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('migrates a fresh database to the latest schema with default categories', async () => {
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    const cats = await listCategories(db);
    expect(cats.map((c) => c.name)).toEqual(['Work', 'Personal', 'Health', 'Learning']);
    // Running migrations again is a no-op.
    expect(await migrate(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(await listCategories(db)).toHaveLength(4);
  });

  it('refuses to open a database from a newer app version', async () => {
    await db.exec(`PRAGMA user_version = ${LATEST_SCHEMA_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow(/newer than this app supports/);
  });

  it('rolls back a failed migration completely', async () => {
    const fresh = createDatabase(createNodeDriver());
    await expect(
      migrate(fresh, [{ version: 1, name: 'broken', sql: 'CREATE TABLE ok (id TEXT); CREATE TABLE ok (id TEXT);' }]),
    ).rejects.toThrow();
    expect(await getSchemaVersion(fresh)).toBe(0);
    expect(await fresh.first(`SELECT name FROM sqlite_master WHERE name = 'ok'`)).toBeNull();
    await fresh.close();
  });

  it('creates, reads, updates, completes and deletes tasks', async () => {
    const created = await createTask(db, { title: 'Draft proposal', priority: 3, quadrant: 'do', categoryId: 'cat_work' }, 1000);
    expect(created).toMatchObject({ title: 'Draft proposal', priority: 3, quadrant: 'do', createdAt: 1000, completedAt: null });

    const updated = await updateTask(db, created.id, { title: 'Draft Q1 proposal', dueDate: '2026-12-14', dueTime: '10:30', estimatedMinutes: 50 }, 2000);
    expect(updated).toMatchObject({ title: 'Draft Q1 proposal', dueTime: '10:30', estimatedMinutes: 50, priority: 0, updatedAt: 2000, createdAt: 1000 });

    await setTaskCompleted(db, created.id, true, 3000);
    expect((await getTask(db, created.id))?.completedAt).toBe(3000);
    expect(await listCompletionTimes(db, 0, 5000)).toEqual([3000]);
    await setTaskCompleted(db, created.id, false, 4000);
    expect((await getTask(db, created.id))?.completedAt).toBeNull();

    await setTaskQuadrant(db, created.id, 'schedule');
    expect((await getTask(db, created.id))?.quadrant).toBe('schedule');

    await deleteTask(db, created.id);
    expect(await listTasks(db)).toHaveLength(0);
  });

  it('rejects invalid tasks before touching the database', async () => {
    await expect(createTask(db, { title: '  ' })).rejects.toBeInstanceOf(ValidationError);
    await expect(updateTask(db, 'missing', { title: 'x' })).rejects.toThrow(/not found/);
  });

  it('enforces schema constraints even if validation is bypassed', async () => {
    await expect(
      db.run(`INSERT INTO tasks (id, title, priority, created_at, updated_at) VALUES ('x', 'Bad', 9, 0, 0)`),
    ).rejects.toThrow();
    await expect(
      db.run(`INSERT INTO time_blocks (id, date, start_minute, end_minute, title, created_at, updated_at)
              VALUES ('b', '2026-12-12', 600, 540, 'Backwards', 0, 0)`),
    ).rejects.toThrow();
  });

  it('keeps tasks when their category is deleted', async () => {
    const cat = await createCategory(db, { name: 'Errands', color: '#14879a' });
    expect(cat.color).toBe('#14879A');
    await expect(createCategory(db, { name: 'errands', color: '#14879A' })).rejects.toBeInstanceOf(ValidationError);
    await updateCategory(db, cat.id, { name: 'Chores', color: '#6E6B75' });
    const task = await createTask(db, { title: 'Buy milk', categoryId: cat.id });
    await deleteCategory(db, cat.id);
    expect((await getTask(db, task.id))?.categoryId).toBeNull();
  });

  it('stores time blocks and unlinks them when their task is deleted', async () => {
    const task = await createTask(db, { title: 'Write' });
    const block = await createBlock(db, { date: '2026-12-12', startMinute: 540, endMinute: 600, taskId: task.id });
    await createBlock(db, { date: '2026-12-12', startMinute: 480, endMinute: 510, title: 'Gym' });
    await createBlock(db, { date: '2026-12-13', startMinute: 480, endMinute: 510, title: 'Tomorrow' });
    expect((await listBlocksForDate(db, '2026-12-12')).map((b) => b.title || b.taskId)).toEqual(['Gym', task.id]);
    expect(await listScheduledTaskIds(db, '2026-12-12')).toEqual(new Set([task.id]));

    const moved = await updateBlock(db, block.id, { date: '2026-12-12', startMinute: 600, endMinute: 690, taskId: task.id, title: 'Writing' });
    expect(moved).toMatchObject({ startMinute: 600, endMinute: 690, title: 'Writing' });
    await expect(createBlock(db, { date: '2026-12-12', startMinute: 600, endMinute: 590, title: 'x' })).rejects.toBeInstanceOf(ValidationError);

    await deleteTask(db, task.id);
    const after = await listBlocksForDate(db, '2026-12-12');
    expect(after.find((b) => b.id === block.id)?.taskId).toBeNull();
    await deleteBlock(db, block.id);
    expect(await listBlocksForDate(db, '2026-12-12')).toHaveLength(1);
  });

  it('finds tasks already on the calendar from a given day', async () => {
    const past = await createTask(db, { title: 'Last week' });
    const future = await createTask(db, { title: 'Next week' });
    await createBlock(db, { date: '2026-12-01', startMinute: 540, endMinute: 600, taskId: past.id });
    await createBlock(db, { date: '2026-12-20', startMinute: 540, endMinute: 600, taskId: future.id });
    expect(await listTaskIdsScheduledFrom(db, '2026-12-12')).toEqual(new Set([future.id]));
    expect((await listBlocksInRange(db, '2026-12-14', '2026-12-20')).map((b) => b.taskId)).toEqual([future.id]);
  });

  it('records focus sessions with task titles', async () => {
    const task = await createTask(db, { title: 'Deep work' });
    await recordSession(db, { phase: 'focus', outcome: 'completed', taskId: task.id, plannedSeconds: 1500, actualSeconds: 1500, startedAt: 100, endedAt: 1600 });
    await recordSession(db, { phase: 'short_break', outcome: 'completed', taskId: task.id, plannedSeconds: 300, actualSeconds: 300, startedAt: 1600, endedAt: 1900 });
    expect(await listSessionsBetween(db, 0, 10_000)).toHaveLength(2);
    const recent = await listRecentFocusSessions(db);
    expect(recent).toHaveLength(1);
    expect(recent[0]).toMatchObject({ taskTitle: 'Deep work', actualSeconds: 1500 });
  });

  it('saves settings and timer state as single sources of truth', async () => {
    await saveSettings(db, { focusMinutes: 50, themeMode: 'dark' });
    await saveSettings(db, { focusMinutes: 45 });
    expect(await loadSettings(db)).toMatchObject({ focusMinutes: 45, themeMode: 'dark', shortBreakMinutes: 5 });

    expect(await loadTimer(db)).toBeNull();
    const state = { phase: 'focus' as const, status: 'running' as const, taskId: null, durationMs: 1_500_000, endsAt: 5_000, remainingMs: null, startedAt: 1_000, completedFocusCount: 2 };
    await saveTimer(db, { state, notificationId: 'n1' });
    await saveTimer(db, { state: { ...state, status: 'paused', endsAt: null, remainingMs: 900 }, notificationId: null });
    expect(await loadTimer(db)).toEqual({ state: { ...state, status: 'paused', endsAt: null, remainingMs: 900 }, notificationId: null });
  });

  it('exports everything and resets back to defaults', async () => {
    const task = await createTask(db, { title: 'Export me' });
    await createBlock(db, { date: '2026-12-12', startMinute: 540, endMinute: 600, taskId: task.id });
    await saveSettings(db, { focusMinutes: 30 });
    const payload = await exportAllData(db, 0);
    expect(payload).toMatchObject({ app: 'doFirst', schemaVersion: LATEST_SCHEMA_VERSION, settings: { focusMinutes: 30 } });
    expect(payload.tasks).toHaveLength(1);
    expect(payload.timeBlocks).toHaveLength(1);
    expect(JSON.parse(JSON.stringify(payload))).toEqual(payload);

    await resetAllData(db);
    expect(await listTasks(db)).toHaveLength(0);
    expect(await listBlocksForDate(db, '2026-12-12')).toHaveLength(0);
    expect((await loadSettings(db)).focusMinutes).toBe(25);
    expect((await listCategories(db)).map((c) => c.id)).toEqual(['cat_work', 'cat_personal', 'cat_health', 'cat_learning']);
  });

  it('runs transactions atomically even with concurrent callers', async () => {
    const failing = db.transaction(async (tx) => {
      await tx.run(`INSERT INTO tasks (id, title, created_at, updated_at) VALUES ('a', 'A', 0, 0)`);
      throw new Error('boom');
    });
    const concurrent = createTask(db, { title: 'Outside' });
    await expect(failing).rejects.toThrow('boom');
    await concurrent;
    expect((await listTasks(db)).map((t) => t.title)).toEqual(['Outside']);
  });
});

describe('durability across restarts', () => {
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'dofirst-'));
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('keeps data after closing and reopening the database file', async () => {
    const file = join(dir, 'app.db');
    const first = await createTestDatabase(file);
    const task = await createTask(first, { title: 'Survive restart', quadrant: 'schedule' });
    await saveSettings(first, { longBreakInterval: 3 });
    await first.close();

    const second = await createTestDatabase(file);
    expect(await getTask(second, task.id)).toMatchObject({ title: 'Survive restart', quadrant: 'schedule' });
    expect((await loadSettings(second)).longBreakInterval).toBe(3);
    await second.close();
  });
});
