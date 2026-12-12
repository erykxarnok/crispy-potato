import type { FocusSession } from '@/domain/analytics';
import type { SessionRecord } from '@/domain/timer';
import { createId } from '@/lib/id';
import type { SqlExecutor } from '@/lib/db/types';

import type { FocusSessionRow } from './rows';

interface SessionWithTaskRow extends FocusSessionRow {
  task_title: string | null;
}

function mapSession(row: SessionWithTaskRow): FocusSession {
  return {
    id: row.id,
    taskId: row.task_id,
    taskTitle: row.task_title,
    phase: row.phase,
    outcome: row.outcome,
    plannedSeconds: row.planned_seconds,
    actualSeconds: row.actual_seconds,
    startedAt: row.started_at,
    endedAt: row.ended_at,
  };
}

const SELECT = `SELECT s.*, t.title AS task_title FROM focus_sessions s LEFT JOIN tasks t ON t.id = s.task_id`;

export async function recordSession(db: SqlExecutor, record: SessionRecord): Promise<string> {
  const id = createId('ses');
  await db.run(
    `INSERT INTO focus_sessions (id, task_id, phase, outcome, planned_seconds, actual_seconds, started_at, ended_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      record.taskId,
      record.phase,
      record.outcome,
      Math.max(1, Math.round(record.plannedSeconds)),
      Math.max(0, Math.round(record.actualSeconds)),
      record.startedAt,
      Math.max(record.endedAt, record.startedAt),
    ],
  );
  return id;
}

/** Sessions that ended in [from, to). */
export async function listSessionsBetween(db: SqlExecutor, from: number, to: number): Promise<FocusSession[]> {
  const rows = await db.all<SessionWithTaskRow>(
    `${SELECT} WHERE s.ended_at >= ? AND s.ended_at < ? ORDER BY s.ended_at ASC`,
    [from, to],
  );
  return rows.map(mapSession);
}

export async function listRecentFocusSessions(db: SqlExecutor, limit = 20): Promise<FocusSession[]> {
  const rows = await db.all<SessionWithTaskRow>(
    `${SELECT} WHERE s.phase = 'focus' ORDER BY s.ended_at DESC LIMIT ?`,
    [limit],
  );
  return rows.map(mapSession);
}

export async function focusSecondsForTask(db: SqlExecutor, taskId: string): Promise<number> {
  const row = await db.first<{ total: number | null }>(
    `SELECT SUM(actual_seconds) AS total FROM focus_sessions WHERE task_id = ? AND phase = 'focus'`,
    [taskId],
  );
  return row?.total ?? 0;
}

export async function earliestActivity(db: SqlExecutor): Promise<number | null> {
  const row = await db.first<{ first: number | null }>(
    `SELECT MIN(v) AS first FROM (
       SELECT MIN(ended_at) AS v FROM focus_sessions
       UNION ALL SELECT MIN(completed_at) FROM tasks
     )`,
  );
  return row?.first ?? null;
}
