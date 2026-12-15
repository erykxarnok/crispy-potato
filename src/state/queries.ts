import { listBlocksForDate } from '@/data/blocksRepo';
import { listCategories } from '@/data/categoriesRepo';
import { getCheckin, getReflection } from '@/data/dailyRepo';
import { listRecentFocusSessions, listSessionsBetween } from '@/data/sessionsRepo';
import { listArchivedTasks, listTasks } from '@/data/tasksRepo';
import type { DayKey } from '@/lib/dates';

import { useLiveQuery } from './liveQuery';

export const useTasks = () => useLiveQuery(['tasks'], 'tasks', listTasks);

export const useArchivedTasks = () => useLiveQuery(['tasks'], 'tasks:archived', listArchivedTasks);

/** The day's check-in (with its picks); refetches when tasks change, since deleting one drops its pick. */
export const useCheckin = (date: DayKey) => useLiveQuery(['daily', 'tasks'], `checkin:${date}`, (db) => getCheckin(db, date));

export const useReflection = (date: DayKey) => useLiveQuery(['daily'], `reflection:${date}`, (db) => getReflection(db, date));

export const useCategories = () => useLiveQuery(['categories'], 'categories', listCategories);

/** Blocks for a day; refetches when blocks or tasks change (block titles fall back to task titles). */
export const useBlocks = (date: DayKey) =>
  useLiveQuery(['blocks', 'tasks'], `blocks:${date}`, (db) => listBlocksForDate(db, date));

export const useSessionsBetween = (from: number, to: number) =>
  useLiveQuery(['sessions', 'tasks'], `sessions:${from}:${to}`, (db) => listSessionsBetween(db, from, to));

export const useRecentFocusSessions = (limit = 10) =>
  useLiveQuery(['sessions', 'tasks'], `recent:${limit}`, (db) => listRecentFocusSessions(db, limit));
