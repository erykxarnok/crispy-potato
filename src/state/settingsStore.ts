import { create } from 'zustand';

import { saveSettings } from '@/data/settingsRepo';
import { DEFAULT_SETTINGS, type Settings } from '@/domain/settings';
import type { Database } from '@/lib/db/types';

import { invalidate } from './liveQuery';

interface SettingsStore {
  settings: Settings;
  /** Replace in-memory settings (after loading from SQLite). */
  hydrate: (settings: Settings) => void;
  /** Persist a change to SQLite first, then apply it in memory. */
  update: (db: Database, patch: Partial<Settings>) => Promise<void>;
}

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  settings: { ...DEFAULT_SETTINGS },
  hydrate: (settings) => set({ settings }),
  update: async (db, patch) => {
    await saveSettings(db, patch);
    set({ settings: { ...get().settings, ...patch } });
    invalidate('settings');
  },
}));

export function useSettings(): Settings {
  return useSettingsStore((s) => s.settings);
}

/** Non-reactive read for services (notifications, haptics). */
export function getSettings(): Settings {
  return useSettingsStore.getState().settings;
}
