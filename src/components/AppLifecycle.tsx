import { useEffect } from 'react';
import { AppState } from 'react-native';

import { syncBlockReminders } from '@/services/notifications';
import { useClock } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useSettingsStore } from '@/state/settingsStore';
import { useTimerStore } from '@/state/timerStore';

/**
 * App-wide lifecycle wiring:
 * - When the app returns to the foreground, settle any timer session that ended in the background,
 *   refresh the clock, and re-sync block reminders.
 * - While a session is running, check once per second whether it has ended. The check derives
 *   everything from timestamps; the interval only decides how quickly the UI notices.
 * - When timer durations change in settings, re-apply them to an idle timer.
 */
export function AppLifecycle() {
  const db = useDatabase();
  const running = useTimerStore((s) => s.state.status === 'running');

  useEffect(() => {
    void syncBlockReminders(db);
    const sub = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        useClock.getState().tick();
        void useTimerStore.getState().reconcile('resume');
        void syncBlockReminders(db);
      }
    });
    const clock = setInterval(() => useClock.getState().tick(), 30_000);
    return () => {
      sub.remove();
      clearInterval(clock);
    };
  }, [db]);

  // New durations apply to the idle timer immediately (an active session keeps its length).
  useEffect(
    () =>
      useSettingsStore.subscribe((next, prev) => {
        const a = next.settings;
        const b = prev.settings;
        if (
          a.focusMinutes !== b.focusMinutes ||
          a.shortBreakMinutes !== b.shortBreakMinutes ||
          a.longBreakMinutes !== b.longBreakMinutes ||
          a.longBreakInterval !== b.longBreakInterval
        ) {
          void useTimerStore.getState().syncConfig();
        }
      }),
    [],
  );

  useEffect(() => {
    if (!running) return;
    const check = () => {
      const { state, reconcile } = useTimerStore.getState();
      if (state.status === 'running' && state.endsAt !== null && state.endsAt <= Date.now()) {
        void reconcile(AppState.currentState === 'active' ? 'tick' : 'resume');
      }
    };
    check();
    const id = setInterval(check, 1000);
    return () => clearInterval(id);
  }, [running]);

  return null;
}
