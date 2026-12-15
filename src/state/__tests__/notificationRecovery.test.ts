/**
 * Precise timer alerts: what gets scheduled on Android and iOS, the fallback when exact alarms are
 * not allowed, and how the timer alert is recovered at launch and when the app returns.
 */
import { Platform } from 'react-native';

import { createBlock } from '@/data/blocksRepo';
import { createTask } from '@/data/tasksRepo';
import { todayKey } from '@/lib/dates';
import type { Database } from '@/lib/db/types';
import { scheduleTimerNotification, syncBlockReminders } from '@/services/notifications';
import { androidAlarmFor, fakeNotifications as mockFake } from '@/test/fakeNotifications';
import { createTestDatabase } from '@/test/nodeSqlite';

import { recoverNotifications, resetNotificationRecovery } from '../notificationRecovery';
import { useSettingsStore } from '../settingsStore';
import { useTimerStore } from '../timerStore';

jest.mock('expo-notifications', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories are hoisted above imports
  (require('@/test/fakeNotifications') as typeof import('@/test/fakeNotifications')).fakeNotifications.module,
);
jest.mock('@/services/haptics', () => ({
  haptics: { selection: jest.fn(), light: jest.fn(), medium: jest.fn(), success: jest.fn(), warning: jest.fn() },
}));

const NINE_AM = new Date(2026, 11, 15, 9, 0, 0);
const { state: native, byKind } = mockFake;
let db: Database;

beforeEach(async () => {
  jest.useFakeTimers({
    now: NINE_AM,
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask'],
  });
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockFake.reset();
  resetNotificationRecovery();
  db = await createTestDatabase();
  await useTimerStore.getState().hydrate(db);
});

afterEach(async () => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  await db.close();
});

/** A running 25-minute focus session with its alert scheduled. */
async function startSession() {
  const task = await createTask(db, { title: 'Write report' });
  await useTimerStore.getState().selectTask(task.id);
  await useTimerStore.getState().start();
  expect(useTimerStore.getState().state.status).toBe('running');
}

const timerAlerts = () => byKind('timer');

describe('timer alert scheduling', () => {
  it('asks Android for an alarm-clock alert, which falls back to normal scheduling without access', async () => {
    const endsAt = Date.now() + 25 * 60_000;
    const id = await scheduleTimerNotification('focus', endsAt, 'Write report');
    const request = native.scheduled.get(id!)!;
    expect(request.trigger).toEqual({ type: 'date', date: endsAt, channelId: 'focus-timer', delivery: 'alarmClock' });
    expect(androidAlarmFor(request, true)).toBe('setAlarmClock');
    // Denied, revoked or never granted: the same request is still scheduled, just not exactly.
    expect(androidAlarmFor(request, false)).toBe('setAndAllowWhileIdle');
  });

  it('keeps iOS requests exactly as before', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const endsAt = Date.now() + 25 * 60_000;
    const id = await scheduleTimerNotification('short_break', endsAt, null);
    expect(native.scheduled.get(id!)).toEqual({
      content: { title: 'Break is over', body: 'Ready for the next focus session?', sound: 'default', data: { kind: 'timer', phase: 'short_break' } },
      trigger: { type: 'date', date: endsAt, channelId: 'focus-timer' },
    });
  });

  it('schedules nothing when notifications are off, and survives a scheduling failure', async () => {
    native.notificationsGranted = false;
    expect(await scheduleTimerNotification('focus', Date.now() + 60_000, null)).toBeNull();
    native.notificationsGranted = true;
    native.failScheduling = true;
    expect(await scheduleTimerNotification('focus', Date.now() + 60_000, null)).toBeNull();
    expect(native.scheduled.size).toBe(0);
  });
});

describe('planner reminders', () => {
  beforeEach(async () => {
    await createBlock(db, { date: todayKey(), startMinute: 10 * 60, endMinute: 11 * 60, title: 'Deep work' });
  });

  it('always use normal scheduling on Android, with or without exact-alarm access', async () => {
    native.exact = { granted: true, canAskAgain: true };
    await syncBlockReminders(db);
    const [[, reminder]] = byKind('block');
    expect(reminder.content.data).toMatchObject({ kind: 'block', inexactAlarm: true });
    expect(reminder.trigger.delivery).toBeUndefined();
    expect(androidAlarmFor(reminder, true)).toBe('setAndAllowWhileIdle');
    expect(androidAlarmFor(reminder, false)).toBe('setAndAllowWhileIdle');
  });

  it('are unchanged on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await syncBlockReminders(db);
    const [[, reminder]] = byKind('block');
    expect(Object.keys(reminder.content.data!).sort()).toEqual(['blockId', 'kind']);
    expect(reminder.trigger).toEqual({ type: 'date', date: new Date(2026, 11, 15, 9, 55).getTime(), channelId: 'block-reminders' });
  });
});

describe('recoverNotifications', () => {
  it('reschedules a running session at launch, replacing the alert Android may have deleted', async () => {
    native.exact = { granted: true, canAskAgain: true };
    await startSession();
    const before = useTimerStore.getState().notificationId;

    // Revoking access stops the app and Android deletes its exact alarms, but the library still
    // lists them, so launch always reschedules (now with normal scheduling).
    native.exact = { granted: false, canAskAgain: true };
    const result = await recoverNotifications(db, 'launch');

    expect(result).toEqual({ exactAlarms: 'denied', timerRescheduled: true });
    const alerts = timerAlerts();
    expect(alerts).toHaveLength(1);
    expect(alerts[0][0]).not.toBe(before);
    expect(useTimerStore.getState().notificationId).toBe(alerts[0][0]);
    expect(androidAlarmFor(alerts[0][1], false)).toBe('setAndAllowWhileIdle');
  });

  it('leaves the alert alone when nothing changed while the app was away', async () => {
    await startSession();
    await recoverNotifications(db, 'launch');
    const id = useTimerStore.getState().notificationId;
    expect(await recoverNotifications(db, 'resume')).toEqual({ exactAlarms: 'denied', timerRescheduled: false });
    expect(useTimerStore.getState().notificationId).toBe(id);
  });

  it('makes the alert exact as soon as the user allows Alarms & reminders', async () => {
    await startSession();
    await recoverNotifications(db, 'launch');
    native.exact = { granted: true, canAskAgain: true };

    expect(await recoverNotifications(db, 'resume')).toEqual({ exactAlarms: 'granted', timerRescheduled: true });
    const alerts = timerAlerts();
    expect(alerts).toHaveLength(1);
    expect(androidAlarmFor(alerts[0][1], true)).toBe('setAlarmClock');
    expect(alerts[0][1].trigger.date).toBe(useTimerStore.getState().state.endsAt);
  });

  it('reschedules with normal scheduling when access is lost', async () => {
    native.exact = { granted: true, canAskAgain: true };
    await startSession();
    await recoverNotifications(db, 'launch');
    native.exact = { granted: false, canAskAgain: true };
    expect(await recoverNotifications(db, 'resume')).toMatchObject({ exactAlarms: 'denied', timerRescheduled: true });
    expect(timerAlerts()).toHaveLength(1);
  });

  it('does nothing for an idle timer but still re-syncs planner reminders', async () => {
    await createBlock(db, { date: todayKey(), startMinute: 10 * 60, endMinute: 11 * 60, title: 'Deep work' });
    expect(await recoverNotifications(db, 'launch')).toEqual({ exactAlarms: 'denied', timerRescheduled: false });
    expect(timerAlerts()).toHaveLength(0);
    expect(byKind('block')).toHaveLength(1);
  });

  it('never crashes when the permission check or scheduling fails', async () => {
    await startSession();
    native.exact = new Error('native module missing');
    native.failScheduling = true;
    await expect(recoverNotifications(db, 'launch')).resolves.toEqual({ exactAlarms: 'unavailable', timerRescheduled: true });
    // The old alert was cancelled and the new one could not be scheduled; the session keeps running.
    expect(useTimerStore.getState().state.status).toBe('running');
    expect(useTimerStore.getState().notificationId).toBeNull();
    native.failScheduling = false;
    native.exact = { granted: true, canAskAgain: true };
    await expect(recoverNotifications(db, 'resume')).resolves.toEqual({ exactAlarms: 'granted', timerRescheduled: true });
    expect(timerAlerts()).toHaveLength(1);
  });

  it('keeps iOS behaviour: no extra rescheduling', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await startSession();
    const id = useTimerStore.getState().notificationId;
    expect(await recoverNotifications(db, 'launch')).toEqual({ exactAlarms: 'unsupported', timerRescheduled: false });
    expect(useTimerStore.getState().notificationId).toBe(id);
    expect(mockFake.module.getExactAlarmPermissionsAsync).not.toHaveBeenCalled();
  });

  it('does not schedule a timer alert when timer alerts are turned off', async () => {
    useSettingsStore.getState().hydrate({ ...useSettingsStore.getState().settings, timerNotifications: false });
    try {
      await startSession();
      await recoverNotifications(db, 'launch');
      expect(timerAlerts()).toHaveLength(0);
    } finally {
      useSettingsStore.getState().hydrate({ ...useSettingsStore.getState().settings, timerNotifications: true });
    }
  });
});
