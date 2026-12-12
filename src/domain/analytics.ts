import { addDays, dayRange, diffDays, startOfWeek, toDayKey, type DayKey } from '@/lib/dates';

import type { Phase, SessionOutcome } from './timer';

export interface FocusSession {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  phase: Phase;
  outcome: SessionOutcome;
  plannedSeconds: number;
  actualSeconds: number;
  startedAt: number;
  endedAt: number;
}

export interface DayStats {
  day: DayKey;
  tasksCompleted: number;
  focusMinutes: number;
  /** Completed focus sessions (pomodoros). */
  pomodoros: number;
}

/** Focus time counts every focus session (completed or partially skipped). */
export function focusMinutesOf(sessions: readonly FocusSession[]): number {
  const seconds = sessions.filter((s) => s.phase === 'focus').reduce((sum, s) => sum + s.actualSeconds, 0);
  return Math.round(seconds / 60);
}

export function pomodorosOf(sessions: readonly FocusSession[]): number {
  return sessions.filter((s) => s.phase === 'focus' && s.outcome === 'completed').length;
}

/** Per-day stats for every day in [start, end], including empty days. */
export function buildDailyStats(
  start: DayKey,
  end: DayKey,
  completionTimes: readonly number[],
  sessions: readonly FocusSession[],
): DayStats[] {
  const days = dayRange(start, end);
  const index = new Map(days.map((d, i) => [d, i]));
  const focusSeconds = days.map(() => 0);
  const stats: DayStats[] = days.map((day) => ({ day, tasksCompleted: 0, focusMinutes: 0, pomodoros: 0 }));

  for (const t of completionTimes) {
    const i = index.get(toDayKey(t));
    if (i !== undefined) stats[i].tasksCompleted++;
  }
  for (const s of sessions) {
    if (s.phase !== 'focus') continue;
    const i = index.get(toDayKey(s.endedAt));
    if (i === undefined) continue;
    focusSeconds[i] += s.actualSeconds;
    if (s.outcome === 'completed') stats[i].pomodoros++;
  }
  stats.forEach((s, i) => (s.focusMinutes = Math.round(focusSeconds[i] / 60)));
  return stats;
}

export interface PeriodSummary {
  tasksCompleted: number;
  focusMinutes: number;
  pomodoros: number;
  activeDays: number;
}

export function summarize(stats: readonly DayStats[]): PeriodSummary {
  return stats.reduce<PeriodSummary>(
    (acc, d) => ({
      tasksCompleted: acc.tasksCompleted + d.tasksCompleted,
      focusMinutes: acc.focusMinutes + d.focusMinutes,
      pomodoros: acc.pomodoros + d.pomodoros,
      activeDays: acc.activeDays + (d.tasksCompleted > 0 || d.focusMinutes > 0 ? 1 : 0),
    }),
    { tasksCompleted: 0, focusMinutes: 0, pomodoros: 0, activeDays: 0 },
  );
}

/**
 * Relative change from `previous` to `current`, or null when there is no baseline to compare
 * against (avoids misleading "+100%" claims from a zero base).
 */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Consecutive active days ending today (or yesterday, if today has no activity yet). */
export function currentStreak(stats: readonly DayStats[], today: DayKey): number {
  const active = new Set(stats.filter((d) => d.tasksCompleted > 0 || d.focusMinutes > 0).map((d) => d.day));
  let day = active.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (active.has(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

export interface WeekWindow {
  start: DayKey;
  end: DayKey;
  previousStart: DayKey;
  previousEnd: DayKey;
}

/** The current week up to today, and the same span of the previous week. */
export function weekWindow(today: DayKey, weekStartsOn: 0 | 1): WeekWindow {
  const start = startOfWeek(today, weekStartsOn);
  const span = diffDays(start, today);
  const previousStart = addDays(start, -7);
  return { start, end: today, previousStart, previousEnd: addDays(previousStart, span) };
}

/** Share of completed focus sessions among all focus sessions that were started, 0..1. */
export function focusCompletionRate(sessions: readonly FocusSession[]): number | null {
  const focus = sessions.filter((s) => s.phase === 'focus');
  if (focus.length === 0) return null;
  return focus.filter((s) => s.outcome === 'completed').length / focus.length;
}

export interface HourBucket {
  hour: number;
  minutes: number;
}

/** Focus minutes by hour of day (based on session start), for "when do I focus best". */
export function focusByHour(sessions: readonly FocusSession[]): HourBucket[] {
  const buckets = Array.from({ length: 24 }, (_, hour) => ({ hour, seconds: 0 }));
  for (const s of sessions) {
    if (s.phase !== 'focus') continue;
    buckets[new Date(s.startedAt).getHours()].seconds += s.actualSeconds;
  }
  return buckets.map((b) => ({ hour: b.hour, minutes: Math.round(b.seconds / 60) }));
}

export function peakFocusHour(sessions: readonly FocusSession[]): number | null {
  const buckets = focusByHour(sessions);
  const best = buckets.reduce((a, b) => (b.minutes > a.minutes ? b : a), buckets[0]);
  return best.minutes > 0 ? best.hour : null;
}

/** Whether there is enough history to show trends rather than an empty state. */
export function hasEnoughData(stats: readonly DayStats[]): boolean {
  return stats.some((d) => d.tasksCompleted > 0 || d.focusMinutes > 0);
}

export interface DueCompletion {
  day: DayKey;
  /** Tasks due that day. */
  due: number;
  /** Of those, how many are done. */
  done: number;
  /** done / due, or null when nothing was due. */
  rate: number | null;
}

/**
 * Daily completion rate: of the tasks due on each day, the share that is completed. Days with
 * nothing due have no rate (rather than a misleading 0% or 100%).
 */
export function dueCompletionByDay(
  tasks: readonly { dueDate: DayKey | null; completedAt: number | null }[],
  start: DayKey,
  end: DayKey,
): DueCompletion[] {
  const days = dayRange(start, end);
  const index = new Map(days.map((d, i) => [d, i]));
  const rows = days.map((day) => ({ day, due: 0, done: 0, rate: null as number | null }));
  for (const t of tasks) {
    if (!t.dueDate) continue;
    const i = index.get(t.dueDate);
    if (i === undefined) continue;
    rows[i].due++;
    if (t.completedAt !== null) rows[i].done++;
  }
  for (const r of rows) r.rate = r.due > 0 ? r.done / r.due : null;
  return rows;
}

/** Overall rate across days that had tasks due, or null. */
export function overallDueCompletion(rows: readonly DueCompletion[]): number | null {
  const due = rows.reduce((n, r) => n + r.due, 0);
  return due > 0 ? rows.reduce((n, r) => n + r.done, 0) / due : null;
}
