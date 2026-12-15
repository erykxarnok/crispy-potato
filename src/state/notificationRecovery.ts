import type { Database } from '@/lib/db/types';
import { getExactAlarmState, type ExactAlarmState } from '@/services/exactAlarms';
import { syncBlockReminders } from '@/services/notifications';

import { useTimerStore } from './timerStore';

export interface RecoveryResult {
  exactAlarms: ExactAlarmState;
  timerRescheduled: boolean;
}

let lastExactAlarms: ExactAlarmState | null = null;

/** Forgets the last seen exact-alarm state (tests, and a fresh boot after a data reset). */
export function resetNotificationRecovery(): void {
  lastExactAlarms = null;
}

/**
 * Brings scheduled notifications back in line with the stored timer and plan. Called once at
 * launch and whenever the app returns to the foreground; never throws.
 *
 * On Android a running session's alert is rescheduled:
 * - at launch, always: revoking "Alarms & reminders" stops the app and Android deletes its exact
 *   alarms, but expo-notifications still lists them, so the saved notification id can't be trusted;
 * - on resume, when the access changed while the app was away, so a newly granted access makes the
 *   alert exact at once and a lost one falls back to normal scheduling.
 * Planner reminders are re-synced every time. iOS keeps its existing behaviour.
 */
export async function recoverNotifications(db: Database, reason: 'launch' | 'resume'): Promise<RecoveryResult> {
  const exactAlarms = await getExactAlarmState();
  const changed = lastExactAlarms !== null && lastExactAlarms !== exactAlarms;
  lastExactAlarms = exactAlarms;

  let timerRescheduled = false;
  const timer = useTimerStore.getState();
  if (exactAlarms !== 'unsupported' && timer.ready && timer.state.status === 'running' && (reason === 'launch' || changed)) {
    try {
      await timer.refreshNotification();
      timerRescheduled = true;
    } catch (error) {
      console.warn('Could not reschedule the timer alert', error);
    }
  }
  await syncBlockReminders(db);
  return { exactAlarms, timerRescheduled };
}
