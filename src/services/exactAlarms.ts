import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

/**
 * Android's "Alarms & reminders" special access (SCHEDULE_EXACT_ALARM), used only so the focus
 * timer's "session finished" alert arrives on time.
 *
 * - `granted`: the timer alert is scheduled with `setAlarmClock()` (delivery `'alarmClock'`).
 * - `denied`: the user has not allowed it, or revoked it (Android 14+ denies it by default for
 *   new installs). Alerts still arrive, but Android may delay them to save battery.
 * - `unavailable`: this build does not declare the permission (for example Expo Go), or the
 *   check failed. Alerts use normal scheduling.
 * - `unsupported`: not Android. iOS and web have no such setting.
 */
export type ExactAlarmState = 'granted' | 'denied' | 'unavailable' | 'unsupported';

export async function getExactAlarmState(): Promise<ExactAlarmState> {
  if (Platform.OS !== 'android') return 'unsupported';
  try {
    const response = await Notifications.getExactAlarmPermissionsAsync();
    if (response.granted) return 'granted';
    // expo-notifications reports canAskAgain = false when the app does not declare the permission.
    return response.canAskAgain ? 'denied' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/**
 * Opens Android's "Alarms & reminders" screen for this app. Returns false if it could not be
 * opened. It does not wait for the user: if they revoke the access there, Android restarts the
 * app and the request never settles, so callers re-check the state when the app is active again.
 */
export async function openExactAlarmSettings(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    const state = await getExactAlarmState();
    if (state === 'unavailable') return false;
    if (state === 'granted') {
      // The request resolves at once when access is already allowed, so open the app's
      // settings page instead, where "Alarms & reminders" can be turned off.
      await Linking.openSettings();
      return true;
    }
    Notifications.requestExactAlarmPermissionsAsync().catch(() => {
      // Settled by the app-state re-check instead.
    });
    return true;
  } catch {
    return false;
  }
}
