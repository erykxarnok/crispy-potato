import { create } from 'zustand';

import { recordSession } from '@/data/sessionsRepo';
import { getTask } from '@/data/tasksRepo';
import { loadTimer, saveTimer } from '@/data/timerRepo';
import * as engine from '@/domain/timer';
import type { Phase, SessionRecord, TimerConfig, TimerState } from '@/domain/timer';
import { SerialQueue } from '@/lib/db/database';
import type { Database } from '@/lib/db/types';
import { haptics } from '@/services/haptics';
import { cancelNotification, ensureNotificationPermission, scheduleTimerNotification } from '@/services/notifications';

import { invalidate } from './liveQuery';
import { getSettings } from './settingsStore';

export interface CompletionEvent {
  phase: Phase;
  endedAt: number;
}

interface TimerStore {
  ready: boolean;
  state: TimerState;
  notificationId: string | null;
  /** Most recent session that finished on its own (drives the in-app completion message). */
  lastCompletion: CompletionEvent | null;
  error: string | null;

  hydrate: (db: Database) => Promise<void>;
  start: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  reset: () => Promise<void>;
  skip: () => Promise<void>;
  selectTask: (taskId: string | null) => Promise<void>;
  /** Settles a session that reached zero (call on tick and when the app returns to the foreground). */
  reconcile: (source: 'tick' | 'resume') => Promise<void>;
  /** Re-applies durations after settings change. */
  syncConfig: () => Promise<void>;
  /** Re-creates the end-of-session notification (after the setting or permission changes). */
  refreshNotification: () => Promise<void>;
  /** Forgets everything after a full data reset and starts from a fresh timer. */
  resetStore: () => Promise<void>;
  dismissCompletion: () => void;
}

export function configFromSettings(): TimerConfig {
  const s = getSettings();
  return {
    focusMinutes: s.focusMinutes,
    shortBreakMinutes: s.shortBreakMinutes,
    longBreakMinutes: s.longBreakMinutes,
    longBreakInterval: s.longBreakInterval,
  };
}

let database: Database | null = null;
const queue = new SerialQueue();

function requireDb(): Database {
  if (!database) throw new Error('Timer store used before hydrate()');
  return database;
}

export const useTimerStore = create<TimerStore>((set, get) => {
  /** Persists the new state (and an optional session record) atomically. */
  async function commit(next: TimerState, notificationId: string | null, record: SessionRecord | null = null) {
    set({ state: next, notificationId, error: null });
    const db = requireDb();
    try {
      await db.transaction(async (tx) => {
        if (record) await recordSession(tx, record);
        await saveTimer(tx, { state: next, notificationId });
      });
      if (record) invalidate('sessions');
    } catch (error) {
      console.warn('Could not save timer state', error);
      set({ error: 'Your timer could not be saved. It will keep running while the app is open.' });
    }
  }

  async function scheduleFor(next: TimerState): Promise<string | null> {
    if (next.status !== 'running' || next.endsAt === null) return null;
    const task = next.taskId ? await getTask(requireDb(), next.taskId).catch(() => null) : null;
    return scheduleTimerNotification(next.phase, next.endsAt, task?.title ?? null);
  }

  const serial = (task: () => Promise<void>) => () => queue.run(task);

  return {
    ready: false,
    state: engine.createTimerState(configFromSettings()),
    notificationId: null,
    lastCompletion: null,
    error: null,

    hydrate: async (db) => {
      database = db;
      await queue.run(async () => {
        const config = configFromSettings();
        const now = Date.now();
        const persisted = await loadTimer(db);
        let state = persisted ? engine.sanitizeState(persisted.state, config, now) : engine.createTimerState(config);
        let notificationId = persisted?.notificationId ?? null;
        // A session may have finished while the app was closed: record it at its real end time.
        const settled = engine.reconcile(state, config, now);
        if (settled.record) {
          state = settled.state;
          notificationId = null;
        }
        state = engine.applyConfig(state, config);
        set({ ready: true });
        await commit(state, notificationId, settled.record);
      });
    },

    start: serial(async () => {
      const { state, notificationId } = get();
      const next = engine.start(state, Date.now());
      if (next === state) return;
      haptics.medium();
      set({ state: next, lastCompletion: null });
      await cancelNotification(notificationId);
      await ensureNotificationPermission();
      await commit(next, await scheduleFor(next));
    }),

    pause: serial(async () => {
      const { state, notificationId } = get();
      const next = engine.pause(state, Date.now());
      if (next === state) return;
      haptics.light();
      set({ state: next });
      await cancelNotification(notificationId);
      await commit(next, null);
    }),

    resume: serial(async () => {
      const { state } = get();
      const next = engine.resume(state, Date.now());
      if (next === state) return;
      haptics.light();
      set({ state: next });
      await commit(next, await scheduleFor(next));
    }),

    reset: serial(async () => {
      const { state, notificationId } = get();
      haptics.light();
      await cancelNotification(notificationId);
      await commit(engine.reset(state, configFromSettings()), null);
    }),

    skip: serial(async () => {
      const { state, notificationId } = get();
      const { state: next, record } = engine.skip(state, configFromSettings(), Date.now());
      haptics.light();
      set({ lastCompletion: null });
      await cancelNotification(notificationId);
      await commit(next, null, record);
    }),

    selectTask: async (taskId) =>
      queue.run(async () => {
        const { state, notificationId } = get();
        if (state.taskId === taskId) return;
        const next = engine.setTask(state, taskId);
        if (next.status !== 'running') {
          await commit(next, notificationId);
          return;
        }
        // Keep the end-of-session notification in sync with the task it names.
        set({ state: next });
        await cancelNotification(notificationId);
        await commit(next, await scheduleFor(next));
      }),

    reconcile: async (source) =>
      queue.run(async () => {
        const { state } = get();
        const now = Date.now();
        const { state: next, record } = engine.reconcile(state, configFromSettings(), now);
        if (!record) return;
        // Only celebrate when the user is watching it happen, not when catching up later.
        const live = source === 'tick' && now - record.endedAt < 3_000;
        if (live) haptics.success();
        set({ lastCompletion: { phase: record.phase, endedAt: record.endedAt } });
        await commit(next, null, record);
      }),

    syncConfig: async () =>
      queue.run(async () => {
        const { state, notificationId } = get();
        const next = engine.applyConfig(state, configFromSettings());
        if (next !== state) await commit(next, notificationId);
      }),

    refreshNotification: async () =>
      queue.run(async () => {
        const { state, notificationId } = get();
        await cancelNotification(notificationId);
        await commit(state, state.status === 'running' ? await scheduleFor(state) : null);
      }),

    resetStore: async () =>
      queue.run(async () => {
        await cancelNotification(get().notificationId);
        set({ lastCompletion: null });
        await commit(engine.createTimerState(configFromSettings()), null);
      }),

    dismissCompletion: () => set({ lastCompletion: null }),
  };
});
