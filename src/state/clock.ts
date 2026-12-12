import { create } from 'zustand';

import { todayKey, type DayKey } from '@/lib/dates';

interface ClockStore {
  now: number;
  today: DayKey;
  tick: () => void;
}

/**
 * Coarse app clock (refreshed every 30 s and whenever the app returns to the foreground) so
 * greetings, "today" and the planner's now-line roll over correctly without per-screen timers.
 */
export const useClock = create<ClockStore>((set, get) => ({
  now: Date.now(),
  today: todayKey(),
  tick: () => {
    const now = Date.now();
    const today = todayKey(now);
    if (today !== get().today || now - get().now >= 1000) set({ now, today });
  },
}));

export const useToday = () => useClock((s) => s.today);
export const useNow = () => useClock((s) => s.now);
