import type { DayKey } from '@/lib/dates';

import { activeBlockAt, type TimeBlock } from './planner';
import { rankTasks, type Task } from './tasks';
import type { TimerState } from './timer';

export type NowSuggestion =
  | { kind: 'session'; timer: TimerState; task: Task | null }
  | { kind: 'block'; block: TimeBlock; task: Task | null; title: string }
  | { kind: 'task'; task: Task }
  | { kind: 'empty' };

export interface NowInput {
  timer: TimerState;
  blocks: readonly TimeBlock[];
  tasks: readonly Task[];
  today: DayKey;
  /** Current minute of the day. */
  minute: number;
}

/**
 * Decides what the user should work on right now, in order of commitment:
 * an active focus session, then the time block scheduled for this moment, then the highest
 * ranked open task.
 */
export function pickNow({ timer, blocks, tasks, today, minute }: NowInput): NowSuggestion {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  if (timer.status !== 'idle') {
    return { kind: 'session', timer, task: timer.taskId ? (byId.get(timer.taskId) ?? null) : null };
  }

  const openBlocks = blocks.filter((b) => {
    const task = b.taskId ? byId.get(b.taskId) : null;
    return !task || task.completedAt === null;
  });
  const block = activeBlockAt(openBlocks, minute);
  if (block) {
    const task = block.taskId ? (byId.get(block.taskId) ?? null) : null;
    return { kind: 'block', block, task, title: block.title || task?.title || 'Time block' };
  }

  const scheduledToday = new Set(blocks.map((b) => b.taskId).filter((id): id is string => id !== null));
  const [top] = rankTasks(tasks, { today, scheduledToday });
  return top ? { kind: 'task', task: top } : { kind: 'empty' };
}

/** Display title for a block: its own title, else its task's title. */
export function blockTitle(block: Pick<TimeBlock, 'title' | 'taskId'>, tasks: ReadonlyMap<string, Pick<Task, 'title'>>): string {
  return block.title || (block.taskId ? tasks.get(block.taskId)?.title : undefined) || 'Time block';
}
