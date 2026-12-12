import { MINUTES_PER_DAY, isDayKey, type DayKey } from '@/lib/dates';

import type { ValidationResult } from './tasks';

export interface TimeBlock {
  id: string;
  date: DayKey;
  startMinute: number;
  endMinute: number;
  title: string;
  taskId: string | null;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface TimeBlockInput {
  date: DayKey;
  startMinute: number;
  endMinute: number;
  title?: string;
  taskId?: string | null;
  notes?: string;
}

export type NormalizedBlockInput = Required<TimeBlockInput>;
export type TimeBlockErrors = Partial<Record<'date' | 'time' | 'title' | 'notes', string>>;

export const MIN_BLOCK_MINUTES = 5;
export const SNAP_MINUTES = 15;

type Span = Pick<TimeBlock, 'startMinute' | 'endMinute'>;

export function validateBlockInput(input: TimeBlockInput): ValidationResult<NormalizedBlockInput, TimeBlockErrors> {
  const errors: TimeBlockErrors = {};
  const title = (input.title ?? '').trim();
  const notes = (input.notes ?? '').trim();
  const taskId = input.taskId ?? null;

  if (!isDayKey(input.date)) errors.date = 'Choose a valid date.';
  const { startMinute: start, endMinute: end } = input;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > MINUTES_PER_DAY) {
    errors.time = 'Times must be within the day.';
  } else if (end <= start) {
    errors.time = 'End time must be after the start time.';
  } else if (end - start < MIN_BLOCK_MINUTES) {
    errors.time = `Blocks must be at least ${MIN_BLOCK_MINUTES} minutes.`;
  }
  if (!title && !taskId) errors.title = 'Name the block or link a task.';
  if (title.length > 120) errors.title = 'Keep the title under 120 characters.';
  if (notes.length > 1000) errors.notes = 'Keep notes under 1000 characters.';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { date: input.date, startMinute: start, endMinute: end, title, taskId, notes } };
}

export function blocksOverlap(a: Span, b: Span): boolean {
  return a.startMinute < b.endMinute && b.startMinute < a.endMinute;
}

/** Ids of blocks that overlap at least one other block. */
export function findOverlappingIds<T extends Span & { id: string }>(blocks: readonly T[]): Set<string> {
  const sorted = [...blocks].sort((a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute);
  const ids = new Set<string>();
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length && sorted[j].startMinute < sorted[i].endMinute; j++) {
      ids.add(sorted[i].id);
      ids.add(sorted[j].id);
    }
  }
  return ids;
}

/** Blocks (excluding `ignoreId`) that would conflict with the given span. */
export function conflictsWith<T extends Span & { id: string }>(
  span: Span,
  blocks: readonly T[],
  ignoreId?: string,
): T[] {
  return blocks.filter((b) => b.id !== ignoreId && blocksOverlap(span, b));
}

export interface BlockLayout {
  id: string;
  /** Zero-based column within its overlap cluster. */
  column: number;
  /** Total columns in the cluster. */
  columns: number;
}

/**
 * Calendar-style side-by-side layout for overlapping blocks. Blocks that transitively overlap form
 * a cluster; each block takes the first free column in its cluster.
 */
export function layoutBlocks<T extends Span & { id: string }>(blocks: readonly T[]): Map<string, BlockLayout> {
  const sorted = [...blocks].sort((a, b) => a.startMinute - b.startMinute || b.endMinute - a.endMinute);
  const result = new Map<string, BlockLayout>();
  let cluster: { id: string; column: number }[] = [];
  let columnEnds: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    const columns = columnEnds.length;
    for (const entry of cluster) result.set(entry.id, { id: entry.id, column: entry.column, columns });
    cluster = [];
    columnEnds = [];
  };

  for (const block of sorted) {
    if (block.startMinute >= clusterEnd) flush();
    let column = columnEnds.findIndex((end) => end <= block.startMinute);
    if (column === -1) {
      column = columnEnds.length;
      columnEnds.push(block.endMinute);
    } else {
      columnEnds[column] = block.endMinute;
    }
    cluster.push({ id: block.id, column });
    clusterEnd = Math.max(clusterEnd, block.endMinute);
  }
  flush();
  return result;
}

/** Total minutes covered by blocks, counting overlapping time once. */
export function scheduledMinutes(blocks: readonly Span[]): number {
  const sorted = [...blocks].sort((a, b) => a.startMinute - b.startMinute);
  let total = 0;
  let curStart = -1;
  let curEnd = -1;
  for (const b of sorted) {
    if (b.startMinute > curEnd) {
      total += curEnd - curStart;
      curStart = b.startMinute;
      curEnd = b.endMinute;
    } else {
      curEnd = Math.max(curEnd, b.endMinute);
    }
  }
  total += curEnd - curStart;
  return total;
}

export function snapMinute(minute: number, step: number = SNAP_MINUTES): number {
  return Math.round(minute / step) * step;
}

export function ceilToStep(minute: number, step: number = SNAP_MINUTES): number {
  return Math.ceil(minute / step) * step;
}

/**
 * First gap of at least `duration` minutes at or after `from`, within [dayStart, dayEnd].
 * Returns the start minute or null when the day has no room.
 */
export function findFreeSlot(
  blocks: readonly Span[],
  duration: number,
  options: { from: number; dayStart: number; dayEnd: number; step?: number },
): number | null {
  const step = options.step ?? SNAP_MINUTES;
  let candidate = ceilToStep(Math.max(options.from, options.dayStart), step);
  const sorted = [...blocks].sort((a, b) => a.startMinute - b.startMinute);
  for (const b of sorted) {
    if (b.endMinute <= candidate) continue;
    if (b.startMinute >= candidate + duration) break;
    candidate = ceilToStep(b.endMinute, step);
  }
  return candidate + duration <= options.dayEnd ? candidate : null;
}

/** The block in progress at `minute`, preferring the one that started most recently. */
export function activeBlockAt<T extends Span>(blocks: readonly T[], minute: number): T | null {
  let best: T | null = null;
  for (const b of blocks) {
    if (b.startMinute <= minute && minute < b.endMinute && (!best || b.startMinute > best.startMinute)) best = b;
  }
  return best;
}

/** Blocks that have not ended yet, in start order. */
export function upcomingBlocks<T extends Span>(blocks: readonly T[], minute: number): T[] {
  return blocks.filter((b) => b.endMinute > minute).sort((a, b) => a.startMinute - b.startMinute);
}

/** Visible timeline range: the user's day, widened to include any block outside it. */
/**
 * Visible hours of the timeline: the user's day, stretched to fit every block and, when viewing
 * today, the current time (so late-night or early-morning planning still shows "now").
 */
export function timelineRange(
  blocks: readonly Span[],
  dayStartHour: number,
  dayEndHour: number,
  nowMinute: number | null = null,
) {
  let start = dayStartHour * 60;
  let end = dayEndHour * 60;
  for (const b of blocks) {
    start = Math.min(start, Math.floor(b.startMinute / 60) * 60);
    end = Math.max(end, Math.ceil(b.endMinute / 60) * 60);
  }
  if (nowMinute !== null) {
    start = Math.min(start, Math.floor(nowMinute / 60) * 60);
    end = Math.max(end, Math.ceil((nowMinute + 1) / 60) * 60 + 60);
  }
  return { startMinute: Math.max(0, start), endMinute: Math.min(end, MINUTES_PER_DAY) };
}

/**
 * Start minute for a new block of `duration` minutes on `date`: the first free slot from now
 * (today) or from the start of the user's day, falling back to the earliest valid start.
 */
export function suggestBlockStart(
  blocks: readonly Span[],
  duration: number,
  options: { isToday: boolean; nowMinute: number; dayStartHour: number; dayEndHour: number },
): number {
  const dayStart = options.dayStartHour * 60;
  const dayEnd = options.dayEndHour * 60;
  const from = options.isToday ? Math.max(options.nowMinute, dayStart) : dayStart;
  const free =
    findFreeSlot(blocks, duration, { from, dayStart, dayEnd }) ??
    findFreeSlot(blocks, duration, { from, dayStart, dayEnd: MINUTES_PER_DAY });
  if (free !== null) return free;
  return Math.max(0, Math.min(ceilToStep(from), MINUTES_PER_DAY - duration));
}
