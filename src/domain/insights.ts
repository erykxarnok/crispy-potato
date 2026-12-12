import { addDays, startOfWeek, weekdayShort, type DayKey } from '@/lib/dates';

import type { DayStats, DueCompletion, FocusSession } from './analytics';

export type VerdictLevel = 'excellent' | 'good' | 'steady' | 'building' | 'starting';

export interface MonthlyVerdict {
  level: VerdictLevel;
  label: string;
  /** Expression for the result doodle. */
  mood: 'happy' | 'calm' | 'neutral';
  /** Share of due tasks that were completed, or null when nothing was due. */
  rate: number | null;
  due: number;
  done: number;
  message: string;
}

/**
 * A plain-language summary of the month, based only on real data: of the tasks that were due this
 * month (up to today), how many got done.
 */
export function monthlyVerdict(rows: readonly DueCompletion[]): MonthlyVerdict {
  const due = rows.reduce((n, r) => n + r.due, 0);
  const done = rows.reduce((n, r) => n + r.done, 0);
  if (due === 0) {
    return {
      level: 'starting',
      label: 'Getting started',
      mood: 'calm',
      rate: null,
      due,
      done,
      message: 'Give tasks a due date and your monthly result will appear here.',
    };
  }
  const rate = done / due;
  const pct = Math.round(rate * 100);
  const [level, label, mood]: [VerdictLevel, string, MonthlyVerdict['mood']] =
    rate >= 0.85
      ? ['excellent', 'Excellent', 'happy']
      : rate >= 0.65
        ? ['good', 'Good', 'happy']
        : rate >= 0.4
          ? ['steady', 'Steady', 'calm']
          : ['building', 'Building', 'neutral'];
  return {
    level,
    label,
    mood,
    rate,
    due,
    done,
    message: `You finished ${pct}% of the ${due} ${due === 1 ? 'task' : 'tasks'} due this month.`,
  };
}

export interface FocusedTask {
  taskId: string;
  title: string;
  minutes: number;
  sessions: number;
}

/** Tasks with the most focus time (focus sessions linked to a task), most first. */
export function mostFocusedTasks(sessions: readonly FocusSession[], limit = 3): FocusedTask[] {
  const byTask = new Map<string, { title: string | null; seconds: number; sessions: number; lastAt: number }>();
  for (const s of sessions) {
    if (s.phase !== 'focus' || !s.taskId || s.actualSeconds <= 0) continue;
    const entry = byTask.get(s.taskId) ?? { title: null, seconds: 0, sessions: 0, lastAt: -Infinity };
    entry.seconds += s.actualSeconds;
    entry.sessions += 1;
    // The most recent session carries the freshest title snapshot.
    if (s.startedAt >= entry.lastAt) {
      entry.lastAt = s.startedAt;
      entry.title = s.taskTitle ?? entry.title;
    }
    byTask.set(s.taskId, entry);
  }
  return [...byTask.entries()]
    .map(([taskId, e]) => ({ taskId, title: e.title ?? 'Untitled task', seconds: e.seconds, sessions: e.sessions }))
    .sort((a, b) => b.seconds - a.seconds || a.title.localeCompare(b.title))
    .slice(0, limit)
    .map(({ taskId, title, seconds, sessions: count }) => ({ taskId, title, minutes: Math.round(seconds / 60), sessions: count }));
}

export interface WeekDot {
  day: DayKey;
  /** One-letter weekday label. */
  label: string;
  active: boolean;
  isToday: boolean;
  isFuture: boolean;
}

/** The current week as seven dots: which days had any activity (a finished task or focus time). */
export function weekActivity(stats: readonly DayStats[], today: DayKey, weekStartsOn: 0 | 1): WeekDot[] {
  const active = new Set(stats.filter((d) => d.tasksCompleted > 0 || d.focusMinutes > 0).map((d) => d.day));
  const start = startOfWeek(today, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    return {
      day,
      label: weekdayShort(day).charAt(0).toLowerCase(),
      active: active.has(day),
      isToday: day === today,
      isFuture: day > today,
    };
  });
}
