/**
 * Backup import: an export restores exactly, older backups still restore, bad files are refused
 * with a clear message, and a failed restore leaves the current data untouched.
 */
import { LATEST_SCHEMA_VERSION } from '@/lib/db/migrations';
import type { Database } from '@/lib/db/types';
import { createTestDatabase } from '@/test/nodeSqlite';

import { BackupError, describeBackup, NEWER_BACKUP, NOT_A_BACKUP, parseBackup } from '../backupFormat';
import { exportAllData, restoreAllData } from '../backupRepo';
import { createBlock, listBlocksForDate } from '../blocksRepo';
import { createCategory, listCategories } from '../categoriesRepo';
import { getCheckin, getReflection, saveCheckin, saveReflection } from '../dailyRepo';
import { recordSession } from '../sessionsRepo';
import { loadSettings, saveSettings } from '../settingsRepo';
import { createTask, delegateTask, getTask, listArchivedTasks, listTasks, setTaskArchived } from '../tasksRepo';

let db: Database;

beforeEach(async () => {
  db = await createTestDatabase();
});

afterEach(async () => {
  await db.close();
});

/** A device with something in every table. */
async function fillDatabase(target: Database) {
  const errands = await createCategory(target, { name: 'Errands', color: '#C2457A' });
  const report = await createTask(target, { title: 'Write report', dueDate: '2026-12-15', categoryId: errands.id, quadrant: 'do', priority: 2 });
  const hire = await createTask(target, { title: 'Hire designer', quadrant: 'delegate' });
  await delegateTask(target, hire.id, { delegatedTo: 'Sam', followUpDate: '2026-12-18' });
  const old = await createTask(target, { title: 'Old idea' });
  await setTaskArchived(target, old.id, true);
  await createBlock(target, { date: '2026-12-15', startMinute: 540, endMinute: 600, taskId: report.id });
  await recordSession(target, { phase: 'focus', outcome: 'completed', taskId: report.id, plannedSeconds: 1500, actualSeconds: 1500, startedAt: 1000, endedAt: 1_501_000 });
  await saveCheckin(target, { date: '2026-12-15', energy: 3, intention: 'Ship the report', taskIds: [report.id] });
  await saveReflection(target, { date: '2026-12-15', rating: 4, wentWell: 'Deep work', toImprove: 'Start earlier' });
  await saveSettings(target, { focusMinutes: 30, userName: 'Sam', themeMode: 'dark' });
  return { report, hire, old, errands };
}

const strip = ({ exportedAt: _ignored, ...rest }: Awaited<ReturnType<typeof exportAllData>>) => rest;

describe('backup round trip', () => {
  it('restores an export exactly, replacing what was on the device', async () => {
    await fillDatabase(db);
    const exported = await exportAllData(db);
    const file = JSON.stringify(exported, null, 2);

    const other = await createTestDatabase();
    await createTask(other, { title: 'Something else' });
    await saveSettings(other, { focusMinutes: 50 });

    const backup = parseBackup(file, LATEST_SCHEMA_VERSION);
    await restoreAllData(other, backup);

    expect(strip(await exportAllData(other))).toEqual(strip(exported));
    expect((await listTasks(other)).map((t) => t.title).sort()).toEqual(['Hire designer', 'Write report']);
    expect((await listArchivedTasks(other)).map((t) => t.title)).toEqual(['Old idea']);
    expect(await getCheckin(other, '2026-12-15')).toMatchObject({ energy: 3, intention: 'Ship the report' });
    expect(await getReflection(other, '2026-12-15')).toMatchObject({ rating: 4, wentWell: 'Deep work' });
    expect(await loadSettings(other)).toMatchObject({ focusMinutes: 30, userName: 'Sam', themeMode: 'dark' });
    await other.close();
  });

  it('describes what a backup holds', async () => {
    await fillDatabase(db);
    const backup = parseBackup(JSON.stringify(await exportAllData(db)), LATEST_SCHEMA_VERSION);
    expect(describeBackup(backup)).toBe('3 tasks, 1 time block, 1 focus session and 1 day of check-ins and reflections');
  });
});

describe('older backups', () => {
  it('restores a version 1 backup and fills in the newer fields', async () => {
    const v1 = {
      app: 'doFirst',
      schemaVersion: 1,
      exportedAt: '2026-11-01T09:00:00.000Z',
      tasks: [
        {
          id: 'tsk_1', title: 'Old task', description: '', due_date: '2026-11-02', due_time: null, priority: 1,
          estimated_minutes: 30, category_id: 'cat_work', quadrant: 'schedule', completed_at: null, created_at: 1, updated_at: 1,
        },
      ],
      categories: [{ id: 'cat_work', name: 'Work', color: '#3460C4', position: 0, created_at: 0 }],
      timeBlocks: [
        { id: 'blk_1', date: '2026-11-02', start_minute: 600, end_minute: 660, title: '', task_id: 'tsk_1', notes: '', created_at: 1, updated_at: 1 },
      ],
      focusSessions: [],
      settings: { focusMinutes: 45 },
    };
    await restoreAllData(db, parseBackup(JSON.stringify(v1), LATEST_SCHEMA_VERSION));
    expect(await getTask(db, 'tsk_1')).toMatchObject({ title: 'Old task', quadrant: 'schedule', delegatedTo: null, archivedAt: null });
    expect(await listBlocksForDate(db, '2026-11-02')).toHaveLength(1);
    expect((await listCategories(db)).map((c) => c.name)).toEqual(['Work']);
    expect((await loadSettings(db)).focusMinutes).toBe(45);
  });

  it('repairs links to records the file does not contain', async () => {
    const backup = parseBackup(
      JSON.stringify({
        app: 'doFirst',
        schemaVersion: 3,
        tasks: [{ id: 't1', title: 'Kept', category_id: 'cat_gone', created_at: 1, updated_at: 1 }],
        categories: [],
        timeBlocks: [{ id: 'b1', date: '2026-12-01', start_minute: 60, end_minute: 120, task_id: 't_gone', created_at: 1, updated_at: 1 }],
        focusSessions: [
          { id: 's1', task_id: 't_gone', phase: 'focus', outcome: 'completed', planned_seconds: 60, actual_seconds: 60, started_at: 1, ended_at: 2 },
        ],
        dailyCheckins: [{ date: '2026-12-01', energy: 2, created_at: 1, updated_at: 1 }],
        dailyFocusTasks: [
          { date: '2026-12-01', task_id: 't1', position: 0 },
          { date: '2026-12-01', task_id: 't_gone', position: 1 },
          { date: '2026-12-02', task_id: 't1', position: 0 },
        ],
        settings: {},
      }),
      LATEST_SCHEMA_VERSION,
    );
    expect(backup.tasks[0].category_id).toBeNull();
    expect(backup.timeBlocks[0]).toMatchObject({ task_id: null, title: 'Time block' });
    expect(backup.focusSessions[0].task_id).toBeNull();
    expect(backup.dailyFocusTasks).toEqual([{ date: '2026-12-01', task_id: 't1', position: 0 }]);
    await restoreAllData(db, backup);
    expect(await getCheckin(db, '2026-12-01')).toMatchObject({ taskIds: ['t1'] });
  });
});

describe('refusing bad files', () => {
  const refuse = (text: string) => {
    try {
      parseBackup(text, LATEST_SCHEMA_VERSION);
    } catch (error) {
      expect(error).toBeInstanceOf(BackupError);
      return (error as Error).message;
    }
    throw new Error('expected the file to be refused');
  };
  const minimal = { app: 'doFirst', schemaVersion: 3, tasks: [], categories: [], timeBlocks: [], focusSessions: [], settings: {} };

  it('explains what is wrong', () => {
    expect(refuse('not json')).toBe(NOT_A_BACKUP);
    expect(refuse('[]')).toBe(NOT_A_BACKUP);
    expect(refuse(JSON.stringify({ ...minimal, app: 'other' }))).toBe(NOT_A_BACKUP);
    expect(refuse(JSON.stringify({ ...minimal, schemaVersion: 'three' }))).toBe(NOT_A_BACKUP);
    expect(refuse(JSON.stringify({ ...minimal, tasks: undefined }))).toBe(NOT_A_BACKUP);
    expect(refuse(JSON.stringify({ ...minimal, schemaVersion: LATEST_SCHEMA_VERSION + 1 }))).toBe(NEWER_BACKUP);
    expect(refuse(JSON.stringify({ ...minimal, tasks: [{ id: 't1', title: 5, created_at: 1, updated_at: 1 }] }))).toBe(
      'This backup is damaged (tasks, item 1). Nothing was changed.',
    );
  });

  it('accepts a file saved with a byte order mark', () => {
    expect(parseBackup('﻿' + JSON.stringify(minimal), LATEST_SCHEMA_VERSION).tasks).toEqual([]);
  });
});

describe('a failed restore', () => {
  it('changes nothing when a row breaks a database rule', async () => {
    const { report } = await fillDatabase(db);
    const before = strip(await exportAllData(db));
    const backup = parseBackup(
      JSON.stringify({
        app: 'doFirst',
        schemaVersion: 3,
        tasks: [{ id: 't1', title: 'Fine', created_at: 1, updated_at: 1 }, { id: 't2', title: 'Bad', priority: 9, created_at: 1, updated_at: 1 }],
        categories: [],
        timeBlocks: [],
        focusSessions: [],
        settings: {},
      }),
      LATEST_SCHEMA_VERSION,
    );
    await expect(restoreAllData(db, backup)).rejects.toThrow();
    expect(strip(await exportAllData(db))).toEqual(before);
    expect(await getTask(db, report.id)).not.toBeNull();
  });
});
