/**
 * The daily rhythm around the work itself: a morning check-in (energy, intention, top three picks)
 * and an evening reflection (how the day went, what to keep, what to change).
 */
import { formatDuration, isDayKey, type DayKey } from '@/lib/dates';

import { focusMinutesOf, pomodorosOf, type FocusSession } from './analytics';
import { selectTodayTasks, type Task, type ValidationResult } from './tasks';

export type Energy = 1 | 2 | 3;
export type DayRating = 1 | 2 | 3 | 4 | 5;

export const ENERGY_LEVELS: readonly Energy[] = [1, 2, 3];
export const DAY_RATINGS: readonly DayRating[] = [1, 2, 3, 4, 5];

export const ENERGY_INFO: Record<Energy, { label: string; advice: string; mood: 'neutral' | 'calm' | 'happy' }> = {
  1: { label: 'Low', advice: 'Go gentle today: start with one small win and keep sessions short.', mood: 'neutral' },
  2: { label: 'Steady', advice: 'A good day for steady progress. Protect one block for your top task.', mood: 'calm' },
  3: { label: 'High', advice: 'Plenty of energy: take on the hardest task first, while it lasts.', mood: 'happy' },
};

export const RATING_LABELS: Record<DayRating, string> = {
  1: 'Rough',
  2: 'Hard',
  3: 'Okay',
  4: 'Good',
  5: 'Great',
};

export const CHECKIN_LIMITS = { intentionMax: 140, picksMax: 3 } as const;
export const REFLECTION_LIMITS = { noteMax: 500 } as const;
/** From this hour on, Today invites you to wrap up the day. */
export const REFLECTION_HOUR = 17;

export interface DailyCheckin {
  date: DayKey;
  energy: Energy;
  intention: string;
  /** Up to three task ids, in the order picked. */
  taskIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface CheckinInput {
  date: DayKey;
  energy: number;
  intention?: string;
  taskIds?: readonly string[];
}

export type CheckinErrors = Partial<Record<'date' | 'energy' | 'intention' | 'taskIds', string>>;

export interface NormalizedCheckin {
  date: DayKey;
  energy: Energy;
  intention: string;
  taskIds: string[];
}

export function isEnergy(value: unknown): value is Energy {
  return value === 1 || value === 2 || value === 3;
}

export function isDayRating(value: unknown): value is DayRating {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function validateCheckin(input: CheckinInput): ValidationResult<NormalizedCheckin, CheckinErrors> {
  const errors: CheckinErrors = {};
  if (!isDayKey(input.date)) errors.date = 'Choose a valid day.';
  if (!isEnergy(input.energy)) errors.energy = 'How is your energy?';
  const intention = (input.intention ?? '').trim().replace(/\s+/g, ' ');
  if (intention.length > CHECKIN_LIMITS.intentionMax) {
    errors.intention = `Keep it under ${CHECKIN_LIMITS.intentionMax} characters.`;
  }
  const taskIds = [...new Set(input.taskIds ?? [])];
  if (taskIds.length > CHECKIN_LIMITS.picksMax) errors.taskIds = `Pick up to ${CHECKIN_LIMITS.picksMax} tasks.`;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { date: input.date, energy: input.energy as Energy, intention, taskIds } };
}

export interface DailyReflection {
  date: DayKey;
  rating: DayRating;
  wentWell: string;
  toImprove: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReflectionInput {
  date: DayKey;
  rating: number;
  wentWell?: string;
  toImprove?: string;
}

export type ReflectionErrors = Partial<Record<'date' | 'rating' | 'wentWell' | 'toImprove', string>>;

export function validateReflection(
  input: ReflectionInput,
): ValidationResult<Pick<DailyReflection, 'date' | 'rating' | 'wentWell' | 'toImprove'>, ReflectionErrors> {
  const errors: ReflectionErrors = {};
  if (!isDayKey(input.date)) errors.date = 'Choose a valid day.';
  if (!isDayRating(input.rating)) errors.rating = 'How did today go?';
  const wentWell = (input.wentWell ?? '').trim();
  const toImprove = (input.toImprove ?? '').trim();
  const max = REFLECTION_LIMITS.noteMax;
  if (wentWell.length > max) errors.wentWell = `Keep it under ${max} characters.`;
  if (toImprove.length > max) errors.toImprove = `Keep it under ${max} characters.`;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { date: input.date, rating: input.rating as DayRating, wentWell, toImprove } };
}

/** What Today shows about the daily rhythm. */
export type RhythmPrompt = 'checkin' | 'reflect' | 'none';

/**
 * Morning: invite a check-in until one is saved. Evening (from REFLECTION_HOUR): invite the
 * reflection until one is saved. A day without a check-in still gets the evening reflection.
 */
export function rhythmPrompt(hour: number, checkedIn: boolean, reflected: boolean): RhythmPrompt {
  if (hour >= REFLECTION_HOUR) return reflected ? 'none' : 'reflect';
  return checkedIn ? 'none' : 'checkin';
}

export interface DaySummaryInput {
  /** Tasks completed today. */
  doneCount: number;
  /** Your open tasks for today (due, overdue, scheduled or picked). */
  openCount: number;
  focusMinutes: number;
  pomodoros: number;
  picks: number;
  picksDone: number;
}

/** One warm, factual sentence about the day, built only from what was recorded. */
export function daySummaryLine(s: DaySummaryInput): string {
  if (s.doneCount === 0 && s.focusMinutes === 0) {
    return s.openCount > 0 ? 'A quiet day. Tomorrow is a fresh start.' : 'Nothing recorded today, and that’s okay.';
  }
  const parts: string[] = [];
  if (s.doneCount > 0) parts.push(`finished ${s.doneCount} ${s.doneCount === 1 ? 'task' : 'tasks'}`);
  if (s.focusMinutes > 0) parts.push(`focused for ${formatDuration(s.focusMinutes)}`);
  let line = `You ${parts.join(' and ')}.`;
  if (s.picks > 0) line += ` ${s.picksDone} of your ${s.picks} ${s.picks === 1 ? 'pick' : 'picks'} done.`;
  return line;
}


/** What the evening reflection decides for a task left open today. */
export type CarryOver = 'keep' | 'tomorrow' | 'letGo';

export const CARRY_OVER_LABELS: Record<CarryOver, string> = { keep: 'Keep', tomorrow: 'Tomorrow', letGo: 'Let go' };

export interface DayReviewInput {
  tasks: readonly Task[];
  today: DayKey;
  /** Ids of tasks with a block on today's plan. */
  scheduledToday: ReadonlySet<string>;
  /** Today's check-in picks. */
  pinned: readonly string[];
  /** Focus sessions recorded today. */
  sessions: readonly FocusSession[];
}

export interface DayReview {
  summary: DaySummaryInput;
  /** Your open tasks that were meant for today, best first. Tasks already due later are left out. */
  unfinished: Task[];
}

/** Everything the evening reflection shows, computed from what was recorded today. */
export function reviewDay({ tasks, today, scheduledToday, pinned, sessions }: DayReviewInput): DayReview {
  const selection = selectTodayTasks(tasks, today, scheduledToday, pinned);
  const unfinished = selection.open.filter((t) => t.dueDate === null || t.dueDate <= today);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const picks = [...new Set(pinned)].map((id) => byId.get(id)).filter((t): t is Task => t !== undefined && t.delegatedTo === null);
  return {
    unfinished,
    summary: {
      doneCount: selection.done.length,
      openCount: unfinished.length,
      focusMinutes: focusMinutesOf(sessions),
      pomodoros: pomodorosOf(sessions),
      picks: picks.length,
      picksDone: picks.filter((t) => t.completedAt !== null).length,
    },
  };
}
