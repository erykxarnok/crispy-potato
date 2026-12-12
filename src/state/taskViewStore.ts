import { create } from 'zustand';

import { DEFAULT_TASK_FILTER, type TaskFilter, type TaskSort } from '@/domain/tasks';

interface TaskViewStore {
  filter: TaskFilter;
  sort: TaskSort;
  setFilter: (patch: Partial<TaskFilter>) => void;
  resetFilters: () => void;
  setSort: (sort: TaskSort) => void;
}

/** Tasks screen view state; kept across tab switches for the session. */
export const useTaskViewStore = create<TaskViewStore>((set) => ({
  filter: { ...DEFAULT_TASK_FILTER },
  sort: 'smart',
  setFilter: (patch) => set((s) => ({ filter: { ...s.filter, ...patch } })),
  resetFilters: () =>
    set((s) => ({ filter: { ...DEFAULT_TASK_FILTER, status: s.filter.status, search: s.filter.search } })),
  setSort: (sort) => set({ sort }),
}));
