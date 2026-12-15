import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import { listBlocksInRange } from '@/data/blocksRepo';
import { getTask } from '@/data/tasksRepo';
import type { Phase } from '@/domain/timer';
import { addDays, dayMinuteToMs, formatClock, todayKey } from '@/lib/dates';
import type { Database } from '@/lib/db/types';
import { getSettings } from '@/state/settingsStore';

// Read at call time (Platform.OS never changes while the app runs; tests switch it).
const isSupported = () => Platform.OS === 'ios' || Platform.OS === 'android';
const isAndroid = () => Platform.OS === 'android';
const TIMER_CHANNEL = 'focus-timer';
const REMINDER_CHANNEL = 'block-reminders';
/** iOS keeps at most 64 pending local notifications; stay well below it. */
const MAX_BLOCK_REMINDERS = 24;

type NotificationKind = 'timer' | 'block';

let configured = false;

/** Registers the foreground handler and Android channels. Safe to call more than once. */
export async function configureNotifications(): Promise<void> {
  if (!isSupported() || configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const kind = notification.request.content.data?.kind as NotificationKind | undefined;
      // While the app is open the Focus screen already shows the result, so skip the banner.
      const inApp = kind === 'timer' && AppState.currentState === 'active';
      return {
        shouldShowBanner: !inApp,
        shouldShowList: !inApp,
        shouldPlaySound: !inApp,
        shouldSetBadge: false,
      };
    },
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(TIMER_CHANNEL, {
      name: 'Focus timer',
      description: 'When a focus session or break ends',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
    });
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
      name: 'Time block reminders',
      description: 'Shortly before a planned time block starts',
      importance: AndroidImportance.DEFAULT,
    });
  }
}

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function getPermissionState(): Promise<PermissionState> {
  if (!isSupported()) return 'unsupported';
  try {
    const p = await Notifications.getPermissionsAsync();
    if (p.granted) return 'granted';
    return p.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'unsupported';
  }
}

/** Asks for permission only when the system still allows prompting. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!isSupported()) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const next = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
    return next.granted;
  } catch {
    return false;
  }
}

async function hasPermission(): Promise<boolean> {
  return (await getPermissionState()) === 'granted';
}

const PHASE_COPY: Record<Phase, { title: string; body: string }> = {
  focus: { title: 'Focus session complete', body: 'Nice work. Take a break before the next one.' },
  short_break: { title: 'Break is over', body: 'Ready for the next focus session?' },
  long_break: { title: 'Long break is over', body: 'Recharged? Start a fresh cycle.' },
};

/** Schedules the "session finished" notification for `endsAt`. Returns its id, or null. */
export async function scheduleTimerNotification(
  phase: Phase,
  endsAt: number,
  taskTitle: string | null,
): Promise<string | null> {
  if (!isSupported() || !getSettings().timerNotifications || endsAt <= Date.now()) return null;
  if (!(await hasPermission())) return null;
  const copy = PHASE_COPY[phase];
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: copy.title,
        body: phase === 'focus' && taskTitle ? `${taskTitle} · ${copy.body}` : copy.body,
        sound: 'default',
        data: { kind: 'timer', phase },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: endsAt,
        channelId: TIMER_CHANNEL,
        // Android: setAlarmClock(), which battery saving never delays, when "Alarms & reminders" is
        // allowed. Without it expo-notifications falls back to normal (possibly late) scheduling.
        ...(isAndroid() ? { delivery: 'alarmClock' as const } : null),
      },
    });
  } catch {
    return null;
  }
}

export async function cancelNotification(id: string | null | undefined): Promise<void> {
  if (!isSupported() || !id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // Already delivered or never scheduled.
  }
}

/**
 * Re-creates reminders for upcoming time blocks (today and the next two days). Called after any
 * planner change and when the app becomes active, so reminders always match the stored plan.
 */
export async function syncBlockReminders(db: Database, now: number = Date.now()): Promise<void> {
  if (!isSupported()) return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => n.content.data?.kind === 'block')
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
    const settings = getSettings();
    if (!settings.blockReminders || !(await hasPermission())) return;

    const today = todayKey(now);
    const blocks = await listBlocksInRange(db, today, addDays(today, 2));
    const lead = settings.blockReminderLeadMinutes * 60_000;
    const upcoming = blocks
      .map((b) => ({ block: b, fireAt: dayMinuteToMs(b.date, b.startMinute) - lead }))
      .filter((x) => x.fireAt > now + 5_000)
      .slice(0, MAX_BLOCK_REMINDERS);

    for (const { block, fireAt } of upcoming) {
      const task = block.taskId ? await getTask(db, block.taskId) : null;
      const title = block.title || task?.title || 'Time block';
      const when = settings.blockReminderLeadMinutes === 0 ? 'Starting now' : `Starts in ${settings.blockReminderLeadMinutes} min`;
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body: `${when} · ${formatClock(block.startMinute)} – ${formatClock(block.endMinute)}`,
          // Android: always normal scheduling, even when exact alarms are allowed. Honoured by
          // patches/expo-notifications+58.1.11.patch; only the focus timer is exact.
          data: isAndroid() ? { kind: 'block', blockId: block.id, inexactAlarm: true } : { kind: 'block', blockId: block.id },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt, channelId: REMINDER_CHANNEL },
      });
    }
  } catch (error) {
    console.warn('Could not sync block reminders', error);
  }
}

export async function cancelAllNotifications(): Promise<void> {
  if (!isSupported()) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Nothing to cancel.
  }
}
