import type { Phase, TimerState, TimerStatus } from '@/domain/timer';
import type { SqlExecutor } from '@/lib/db/types';

export interface PersistedTimer {
  state: TimerState;
  /** Id of the scheduled "session finished" notification, if any. */
  notificationId: string | null;
}

interface TimerRow {
  phase: Phase;
  status: TimerStatus;
  task_id: string | null;
  duration_ms: number;
  ends_at: number | null;
  remaining_ms: number | null;
  started_at: number | null;
  completed_focus_count: number;
  notification_id: string | null;
}

export async function loadTimer(db: SqlExecutor): Promise<PersistedTimer | null> {
  const row = await db.first<TimerRow>('SELECT * FROM timer_state WHERE id = 1');
  if (!row) return null;
  return {
    state: {
      phase: row.phase,
      status: row.status,
      taskId: row.task_id,
      durationMs: row.duration_ms,
      endsAt: row.ends_at,
      remainingMs: row.remaining_ms,
      startedAt: row.started_at,
      completedFocusCount: row.completed_focus_count,
    },
    notificationId: row.notification_id,
  };
}

export async function saveTimer(
  db: SqlExecutor,
  { state, notificationId }: PersistedTimer,
  now: number = Date.now(),
): Promise<void> {
  await db.run(
    `INSERT INTO timer_state (id, phase, status, task_id, duration_ms, ends_at, remaining_ms, started_at,
       completed_focus_count, notification_id, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET phase = excluded.phase, status = excluded.status, task_id = excluded.task_id,
       duration_ms = excluded.duration_ms, ends_at = excluded.ends_at, remaining_ms = excluded.remaining_ms,
       started_at = excluded.started_at, completed_focus_count = excluded.completed_focus_count,
       notification_id = excluded.notification_id, updated_at = excluded.updated_at`,
    [
      state.phase,
      state.status,
      state.taskId,
      state.durationMs,
      state.endsAt,
      state.remainingMs,
      state.startedAt,
      state.completedFocusCount,
      notificationId,
      now,
    ],
  );
}
