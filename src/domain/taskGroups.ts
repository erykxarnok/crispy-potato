import { addDays, diffDays, type DayKey } from '@/lib/dates';

import type { Task } from './tasks';

export type DueBucket = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'none' | 'done';

export const DUE_BUCKET_LABELS: Record<DueBucket, string> = {
  overdue: 'Overdue',
  today: 'Today',
  tomorrow: 'Tomorrow',
  week: 'Next 7 days',
  later: 'Later',
  none: 'No date',
  done: 'Completed',
};

const ORDER: DueBucket[] = ['overdue', 'today', 'tomorrow', 'week', 'later', 'none', 'done'];

export function dueBucket(task: Task, today: DayKey): DueBucket {
  if (task.completedAt !== null) return 'done';
  if (!task.dueDate) return 'none';
  if (task.dueDate < today) return 'overdue';
  if (task.dueDate === today) return 'today';
  if (task.dueDate === addDays(today, 1)) return 'tomorrow';
  return diffDays(today, task.dueDate) <= 7 ? 'week' : 'later';
}

/** Groups already-sorted tasks by due bucket, preserving order within each group. */
export function groupByDue(tasks: readonly Task[], today: DayKey): { bucket: DueBucket; tasks: Task[] }[] {
  const groups = new Map<DueBucket, Task[]>();
  for (const t of tasks) {
    const b = dueBucket(t, today);
    const list = groups.get(b);
    if (list) list.push(t);
    else groups.set(b, [t]);
  }
  return ORDER.filter((b) => groups.has(b)).map((bucket) => ({ bucket, tasks: groups.get(bucket)! }));
}
