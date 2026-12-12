/**
 * Integration tests for the focus timer store: real SQLite persistence, mocked notifications and
 * haptics, and a controllable wall clock. "Restarting the app" means closing the database, opening
 * the same file again and loading a fresh copy of the store module.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { listSessionsBetween } from '@/data/sessionsRepo';
import { loadTimer } from '@/data/timerRepo';
import type { Database } from '@/lib/db/types';
import { createTestDatabase } from '@/test/nodeSqlite';

jest.mock('@/services/haptics', () => ({
  haptics: { selection: jest.fn(), light: jest.fn(), medium: jest.fn(), success: jest.fn(), warning: jest.fn() },
}));

const mockSchedule = jest.fn(async () => 'notification-1');
const mockCancel = jest.fn(async () => {});
jest.mock('@/services/notifications', () => ({
  scheduleTimerNotification: (...args: unknown[]) => mockSchedule(...(args as [])),
  cancelNotification: (...args: unknown[]) => mockCancel(...(args as [])),
  ensureNotificationPermission: async () => true,
}));

type StoreModule = typeof import('../timerStore');

const MIN = 60_000;
const T0 = new Date(2026, 11, 12, 9, 0, 0).getTime();
let now = T0;
let dir: string;
let file: string;
let db: Database;

function loadStore(): StoreModule['useTimerStore'] {
  let mod: StoreModule | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a fresh module copy per "app launch"
    mod = require('../timerStore') as StoreModule;
  });
  return mod!.useTimerStore;
}

async function restart() {
  await db.close();
  db = await createTestDatabase(file);
  const store = loadStore();
  await store.getState().hydrate(db);
  return store;
}

beforeEach(async () => {
  now = T0;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  mockSchedule.mockClear();
  mockCancel.mockClear();
  dir = mkdtempSync(join(tmpdir(), 'dofirst-timer-'));
  file = join(dir, 'timer.db');
  db = await createTestDatabase(file);
});

afterEach(async () => {
  await db.close();
  rmSync(dir, { recursive: true, force: true });
  jest.restoreAllMocks();
});

describe('timer store', () => {
  it('persists a running session and schedules its end notification', async () => {
    const store = loadStore();
    await store.getState().hydrate(db);
    expect(store.getState().state).toMatchObject({ phase: 'focus', status: 'idle', durationMs: 25 * MIN });

    await store.getState().start();
    const running = store.getState().state;
    expect(running).toMatchObject({ status: 'running', endsAt: T0 + 25 * MIN, startedAt: T0 });
    expect(mockSchedule).toHaveBeenCalledWith('focus', T0 + 25 * MIN, null);
    expect(store.getState().notificationId).toBe('notification-1');

    const saved = await loadTimer(db);
    expect(saved?.state).toEqual(running);
    expect(saved?.notificationId).toBe('notification-1');
  });

  it('settles a session that ended while the app was closed, at its real end time', async () => {
    const first = loadStore();
    await first.getState().hydrate(db);
    await first.getState().start();

    now = T0 + 40 * MIN; // app killed and reopened 15 minutes after the session ended
    const store = await restart();

    expect(store.getState().state).toMatchObject({ phase: 'short_break', status: 'idle', completedFocusCount: 1 });
    expect(store.getState().lastCompletion).toBeNull();
    const sessions = await listSessionsBetween(db, 0, now);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ phase: 'focus', outcome: 'completed', startedAt: T0, endedAt: T0 + 25 * MIN, actualSeconds: 1500 });
  });

  it('restores a running session after a restart without losing time', async () => {
    const first = loadStore();
    await first.getState().hydrate(db);
    await first.getState().start();

    now = T0 + 10 * MIN;
    const store = await restart();
    const { state } = store.getState();
    expect(state.status).toBe('running');
    expect(state.endsAt).toBe(T0 + 25 * MIN);
    expect(await listSessionsBetween(db, 0, now)).toHaveLength(0);
  });

  it('keeps paused time across restarts and resumes from it', async () => {
    const first = loadStore();
    await first.getState().hydrate(db);
    await first.getState().start();
    now = T0 + 5 * MIN;
    await first.getState().pause();
    expect(mockCancel).toHaveBeenCalledWith('notification-1');

    now = T0 + 3 * 60 * MIN; // hours later
    const store = await restart();
    expect(store.getState().state).toMatchObject({ status: 'paused', remainingMs: 20 * MIN, endsAt: null });

    await store.getState().resume();
    expect(store.getState().state).toMatchObject({ status: 'running', endsAt: now + 20 * MIN });
  });

  it('records a completion on tick and offers the next phase', async () => {
    const store = loadStore();
    await store.getState().hydrate(db);
    await store.getState().start();
    now = T0 + 25 * MIN + 500;
    await store.getState().reconcile('tick');

    expect(store.getState().state).toMatchObject({ phase: 'short_break', status: 'idle' });
    expect(store.getState().lastCompletion).toEqual({ phase: 'focus', endedAt: T0 + 25 * MIN });
    expect(await loadTimer(db)).toMatchObject({ notificationId: null });
  });

  it('does not record focus skipped within the first minute', async () => {
    const store = loadStore();
    await store.getState().hydrate(db);
    await store.getState().start();
    now = T0 + 30_000;
    await store.getState().skip();
    expect(store.getState().state).toMatchObject({ phase: 'short_break', status: 'idle', completedFocusCount: 0 });
    expect(await listSessionsBetween(db, 0, now)).toHaveLength(0);
  });
});
