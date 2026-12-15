import { diffDays, isDayKey, parseTime, toDayKey, type DayKey } from '@/lib/dates';

import { isQuadrant, type Quadrant } from './quadrants';

export type Priority = 0 | 1 | 2 | 3;

export const PRIORITY_LABELS: Record<Priority, string> = {
  0: 'None',
  1: 'Low',
  2: 'Medium',
  3: 'High',
};

export interface Task {
  id: string;
  title: string;
  description: string;
  dueDate: DayKey | null;
  /** "HH:MM", only meaningful with a due date. */
  dueTime: string | null;
  priority: Priority;
  estimatedMinutes: number | null;
  categoryId: string | null;
  /** Eisenhower quadrant; null means not yet triaged. */
  quadrant: Quadrant | null;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
  /** Who the task was handed to (Delegate); null when it is yours. */
  delegatedTo: string | null;
  delegatedAt: number | null;
  /** When to check in with the delegate; only set on delegated tasks. */
  followUpDate: DayKey | null;
  /** Set when the task was let go (Eliminate). Archived tasks leave every list but can be restored. */
  archivedAt: number | null;
}

export interface TaskInput {
  title: string;
  description?: string;
  dueDate?: DayKey | null;
  dueTime?: string | null;
  priority?: number;
  estimatedMinutes?: number | null;
  categoryId?: string | null;
  quadrant?: Quadrant | null;
}

export type NormalizedTaskInput = Required<
  Pick<Task, 'title' | 'description' | 'dueDate' | 'dueTime' | 'priority' | 'estimatedMinutes' | 'categoryId' | 'quadrant'>
>;

export type TaskInputErrors = Partial<Record<keyof TaskInput, string>>;

export type ValidationResult<T, E> = { ok: true; value: T } | { ok: false; errors: E };

export const TASK_LIMITS = {
  titleMax: 200,
  descriptionMax: 2000,
  estimateMax: 1440,
} as const;

export const DELEGATE_NAME_MAX = 80;

export interface DelegationInput {
  delegatedTo: string;
  followUpDate?: DayKey | null;
}

export type DelegationErrors = Partial<Record<'delegatedTo' | 'followUpDate', string>>;

/** Validates handing a task to someone else. */
export function validateDelegation(
  input: DelegationInput,
): ValidationResult<{ delegatedTo: string; followUpDate: DayKey | null }, DelegationErrors> {
  const errors: DelegationErrors = {};
  const delegatedTo = (input.delegatedTo ?? '').trim().replace(/\s+/g, ' ');
  if (!delegatedTo) errors.delegatedTo = 'Who is taking this on?';
  else if (delegatedTo.length > DELEGATE_NAME_MAX) errors.delegatedTo = `Keep the name under ${DELEGATE_NAME_MAX} characters.`;
  const followUpDate = input.followUpDate ?? null;
  if (followUpDate !== null && !isDayKey(followUpDate)) errors.followUpDate = 'Choose a valid date.';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { delegatedTo, followUpDate } };
}

/** Handed to someone else and not finished: you are waiting on them. */
export function isWaiting(task: Pick<Task, 'delegatedTo' | 'completedAt'>): boolean {
  return task.delegatedTo !== null && task.completedAt === null;
}

/** A delegated task that needs a check-in today: its follow-up or due date has arrived. */
export function needsFollowUp(task: Pick<Task, 'delegatedTo' | 'completedAt' | 'followUpDate' | 'dueDate'>, today: DayKey): boolean {
  if (!isWaiting(task)) return false;
  return (task.followUpDate !== null && task.followUpDate <= today) || (task.dueDate !== null && task.dueDate <= today);
}

export function isPriority(value: unknown): value is Priority {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

/** Validates and normalizes user input for creating or updating a task. */
export function validateTaskInput(input: TaskInput): ValidationResult<NormalizedTaskInput, TaskInputErrors> {
  const errors: TaskInputErrors = {};
  const title = (input.title ?? '').trim().replace(/\s+/g, ' ');
  const description = (input.description ?? '').trim();

  if (!title) errors.title = 'Give your task a title.';
  else if (title.length > TASK_LIMITS.titleMax) errors.title = `Keep the title under ${TASK_LIMITS.titleMax} characters.`;

  if (description.length > TASK_LIMITS.descriptionMax) {
    errors.description = `Keep notes under ${TASK_LIMITS.descriptionMax} characters.`;
  }

  const dueDate = input.dueDate ?? null;
  if (dueDate !== null && !isDayKey(dueDate)) errors.dueDate = 'Choose a valid date.';

  const dueTime = input.dueTime ?? null;
  if (dueTime !== null) {
    if (parseTime(dueTime) === null) errors.dueTime = 'Choose a valid time.';
    else if (dueDate === null) errors.dueTime = 'Pick a due date before adding a time.';
  }

  const priority = input.priority ?? 0;
  if (!isPriority(priority)) errors.priority = 'Choose a priority.';

  const estimate = input.estimatedMinutes ?? null;
  if (estimate !== null && (!Number.isInteger(estimate) || estimate < 1 || estimate > TASK_LIMITS.estimateMax)) {
    errors.estimatedMinutes = 'Estimate between 1 minute and 24 hours.';
  }

  const quadrant = input.quadrant ?? null;
  if (quadrant !== null && !isQuadrant(quadrant)) errors.quadrant = 'Choose a quadrant.';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title,
      description,
      dueDate,
      dueTime,
      priority: priority as Priority,
      estimatedMinutes: estimate,
      categoryId: input.categoryId ?? null,
      quadrant,
    },
  };
}

export function isCompleted(task: Pick<Task, 'completedAt'>): boolean {
  return task.completedAt !== null;
}

export function isOverdue(task: Pick<Task, 'dueDate' | 'completedAt'>, today: DayKey): boolean {
  return task.completedAt === null && task.dueDate !== null && task.dueDate < today;
}

export function isDueToday(task: Pick<Task, 'dueDate'>, today: DayKey): boolean {
  return task.dueDate === today;
}

export interface RankContext {
  today: DayKey;
  /** Task ids with a time block scheduled today. */
  scheduledToday?: ReadonlySet<string>;
  /** Today's check-in picks, in the order chosen; they lead "My priorities". */
  pinned?: readonly string[];
}

const QUADRANT_WEIGHT: Record<Quadrant | 'none', number> = {
  do: 400,
  schedule: 250,
  delegate: 150,
  none: 100,
  eliminate: 0,
};

const PRIORITY_WEIGHT: Record<Priority, number> = { 0: 0, 1: 20, 2: 50, 3: 90 };

/**
 * Priority score used to answer "what should I do first?".
 * Quadrant dominates, then explicit priority, then deadline pressure. Overdue work is treated as
 * urgent; items scheduled for today get a boost so the plan and the list agree.
 */
export function taskScore(task: Task, ctx: RankContext): number {
  if (task.completedAt !== null) return -Infinity;
  let score = QUADRANT_WEIGHT[task.quadrant ?? 'none'] + PRIORITY_WEIGHT[task.priority];

  if (task.dueDate) {
    const days = diffDays(ctx.today, task.dueDate);
    if (days < 0) score += 220 + Math.min(60, -days * 10);
    else if (days === 0) score += 160;
    else if (days === 1) score += 80;
    else if (days < 7) score += 40 - days * 4;
  }
  if (ctx.scheduledToday?.has(task.id)) score += 60;
  return score;
}

function compareDue(a: Task, b: Task): number {
  if (a.dueDate === b.dueDate) {
    const ta = parseTime(a.dueTime) ?? Number.MAX_SAFE_INTEGER;
    const tb = parseTime(b.dueTime) ?? Number.MAX_SAFE_INTEGER;
    return ta - tb;
  }
  if (a.dueDate === null) return 1;
  if (b.dueDate === null) return -1;
  return a.dueDate < b.dueDate ? -1 : 1;
}

/**
 * Your incomplete tasks ordered by score (highest first), with stable, meaningful tie-breakers.
 * Tasks you delegated are left out: they are someone else's to do (see needsFollowUp).
 */
export function rankTasks(tasks: readonly Task[], ctx: RankContext): Task[] {
  return tasks
    .filter((t) => t.completedAt === null && t.delegatedTo === null)
    .map((task) => ({ task, score: taskScore(task, ctx) }))
    .sort((a, b) => b.score - a.score || compareDue(a.task, b.task) || a.task.createdAt - b.task.createdAt)
    .map((entry) => entry.task);
}

/** The check-in picks that are still open and yours, in the order chosen. */
export function pinnedTasks(tasks: readonly Task[], pinned: readonly string[] = []): Task[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const out: Task[] = [];
  for (const id of pinned) {
    const t = byId.get(id);
    if (t && t.completedAt === null && t.delegatedTo === null && !out.includes(t)) out.push(t);
  }
  return out;
}

/** Today's top tasks: the check-in picks first, then the highest-ranked of the rest. */
export function topPriorities(tasks: readonly Task[], ctx: RankContext, count = 3): Task[] {
  const picks = pinnedTasks(tasks, ctx.pinned).slice(0, count);
  const picked = new Set(picks.map((t) => t.id));
  const rest = rankTasks(tasks, ctx).filter((t) => !picked.has(t.id));
  return [...picks, ...rest].slice(0, count);
}

export type StatusFilter = 'active' | 'waiting' | 'completed' | 'all';
export type DueFilter = 'any' | 'overdue' | 'today' | 'upcoming' | 'none';

export interface TaskFilter {
  status: StatusFilter;
  search: string;
  quadrant: Quadrant | 'unsorted' | 'any';
  categoryId: string | 'any';
  priority: Priority | 'any';
  due: DueFilter;
}

export const DEFAULT_TASK_FILTER: Readonly<TaskFilter> = Object.freeze({
  status: 'active',
  search: '',
  quadrant: 'any',
  categoryId: 'any',
  priority: 'any',
  due: 'any',
});

export function countActiveFilters(filter: TaskFilter): number {
  let n = 0;
  if (filter.quadrant !== 'any') n++;
  if (filter.categoryId !== 'any') n++;
  if (filter.priority !== 'any') n++;
  if (filter.due !== 'any') n++;
  return n;
}

export function matchesSearch(task: Pick<Task, 'title' | 'description'> & Partial<Pick<Task, 'delegatedTo'>>, query: string): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = `${task.title}\n${task.description}\n${task.delegatedTo ?? ''}`.toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

export function filterTasks(tasks: readonly Task[], filter: TaskFilter, today: DayKey): Task[] {
  return tasks.filter((task) => {
    if (filter.status === 'active' && task.completedAt !== null) return false;
    if (filter.status === 'waiting' && !isWaiting(task)) return false;
    if (filter.status === 'completed' && task.completedAt === null) return false;
    if (filter.quadrant === 'unsorted' && task.quadrant !== null) return false;
    if (filter.quadrant !== 'any' && filter.quadrant !== 'unsorted' && task.quadrant !== filter.quadrant) return false;
    if (filter.categoryId !== 'any' && task.categoryId !== filter.categoryId) return false;
    if (filter.priority !== 'any' && task.priority !== filter.priority) return false;
    switch (filter.due) {
      case 'overdue':
        if (!task.dueDate || task.dueDate >= today) return false;
        break;
      case 'today':
        if (task.dueDate !== today) return false;
        break;
      case 'upcoming':
        if (!task.dueDate || task.dueDate <= today) return false;
        break;
      case 'none':
        if (task.dueDate !== null) return false;
        break;
    }
    return matchesSearch(task, filter.search);
  });
}

export type TaskSort = 'smart' | 'due' | 'priority' | 'created' | 'title';

export const TASK_SORT_LABELS: Record<TaskSort, string> = {
  smart: 'Smart',
  due: 'Due date',
  priority: 'Priority',
  created: 'Newest',
  title: 'Title',
};

export function sortTasks(tasks: readonly Task[], sort: TaskSort, ctx: RankContext): Task[] {
  const list = [...tasks];
  const completedLast = (a: Task, b: Task) => Number(a.completedAt !== null) - Number(b.completedAt !== null);
  switch (sort) {
    case 'smart': {
      const scores = new Map(list.map((t) => [t.id, taskScore(t, ctx)]));
      return list.sort(
        (a, b) =>
          completedLast(a, b) ||
          (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0) ||
          (b.completedAt ?? 0) - (a.completedAt ?? 0) ||
          compareDue(a, b) ||
          a.createdAt - b.createdAt,
      );
    }
    case 'due':
      return list.sort((a, b) => completedLast(a, b) || compareDue(a, b) || b.priority - a.priority);
    case 'priority':
      return list.sort((a, b) => completedLast(a, b) || b.priority - a.priority || compareDue(a, b));
    case 'created':
      return list.sort((a, b) => b.createdAt - a.createdAt);
    case 'title':
      return list.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  }
}

export interface TodaySelection {
  /** Your incomplete tasks due today, overdue, scheduled today or picked at check-in. */
  open: Task[];
  /** Tasks completed today. */
  done: Task[];
  /** Delegated tasks whose follow-up or due date has arrived. */
  followUps: Task[];
}

export function selectTodayTasks(
  tasks: readonly Task[],
  today: DayKey,
  scheduledToday: ReadonlySet<string> = new Set(),
  pinned: readonly string[] = [],
): TodaySelection {
  const open: Task[] = [];
  const done: Task[] = [];
  const followUps: Task[] = [];
  const picked = new Set(pinned);
  for (const task of tasks) {
    if (task.completedAt !== null) {
      if (toDayKey(task.completedAt) === today) done.push(task);
    } else if (task.delegatedTo !== null) {
      if (needsFollowUp(task, today)) followUps.push(task);
    } else if ((task.dueDate !== null && task.dueDate <= today) || scheduledToday.has(task.id) || picked.has(task.id)) {
      open.push(task);
    }
  }
  followUps.sort((a, b) => (a.followUpDate ?? a.dueDate ?? '').localeCompare(b.followUpDate ?? b.dueDate ?? '') || a.createdAt - b.createdAt);
  return { open: rankTasks(open, { today, scheduledToday, pinned }), done, followUps };
}

export function completionRatio(done: number, open: number): number {
  const total = done + open;
  return total === 0 ? 0 : done / total;
}

export interface MatrixGroups {
  byQuadrant: Record<Quadrant, Task[]>;
  unsorted: Task[];
  /** Open tasks shown in the matrix (yours and delegated). */
  total: number;
}

/**
 * Open tasks by quadrant. Your tasks come first in rank order; delegated tasks follow in their
 * quadrant (usually Delegate), the soonest follow-up first, so waiting work stays visible.
 */
export function groupForMatrix(tasks: readonly Task[], ctx: RankContext): MatrixGroups {
  const byQuadrant: Record<Quadrant, Task[]> = { do: [], schedule: [], delegate: [], eliminate: [] };
  const unsorted: Task[] = [];
  const waiting = tasks
    .filter(isWaiting)
    .sort((a, b) => (a.followUpDate ?? '9999').localeCompare(b.followUpDate ?? '9999') || a.createdAt - b.createdAt);
  for (const t of [...rankTasks(tasks, ctx), ...waiting]) {
    if (t.quadrant) byQuadrant[t.quadrant].push(t);
    else unsorted.push(t);
  }
  const total = unsorted.length + QUADRANT_ORDER.reduce((n, q) => n + byQuadrant[q].length, 0);
  return { byQuadrant, unsorted, total };
}

const QUADRANT_ORDER: readonly Quadrant[] = ['do', 'schedule', 'delegate', 'eliminate'];

/** Everyone you delegated to, most recent hand-off first, without duplicates (case-insensitive). */
export function recentDelegates(tasks: readonly Pick<Task, 'delegatedTo' | 'delegatedAt'>[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const sorted = tasks.filter((t) => t.delegatedTo).sort((a, b) => (b.delegatedAt ?? 0) - (a.delegatedAt ?? 0));
  for (const t of sorted) {
    const key = t.delegatedTo!.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t.delegatedTo!);
  }
  return out;
}

/** "today", "tomorrow" or "on Fri, Dec 18": for sentences. */
export function relativeDayPhrase(day: DayKey, today: DayKey, format: (d: DayKey, t: DayKey) => string): string {
  const label = format(day, today);
  return /^(Today|Tomorrow|Yesterday)$/.test(label) ? label.toLowerCase() : `on ${label}`;
}

/**
 * The line shown under a delegated task: who has it and when to check in.
 * "Waiting on Sam · follow up Fri, Dec 18", "Follow up with Sam today", "Waiting on Sam".
 */
export function delegationLabel(
  task: Pick<Task, 'delegatedTo' | 'followUpDate' | 'completedAt' | 'dueDate'>,
  today: DayKey,
  format: (d: DayKey, t: DayKey) => string,
): string | null {
  if (!task.delegatedTo) return null;
  if (task.completedAt !== null) return `Delegated to ${task.delegatedTo}`;
  if (task.followUpDate !== null) {
    if (task.followUpDate < today) return `Follow up with ${task.delegatedTo} (since ${format(task.followUpDate, today)})`;
    if (task.followUpDate === today) return `Follow up with ${task.delegatedTo} today`;
    return `Waiting on ${task.delegatedTo} · follow up ${format(task.followUpDate, today)}`;
  }
  return `Waiting on ${task.delegatedTo}`;
}
