/**
 * An in-memory stand-in for expo-notifications' native side, for tests that need a real list of
 * scheduled notifications. Use it from a jest.mock factory (see notificationRecovery.test.ts).
 */
export interface ScheduledRequest {
  content: { title?: string; body?: string; data?: Record<string, unknown> };
  trigger: { type: string; date: number; channelId?: string; delivery?: 'bestEffort' | 'alarmClock' };
}

export type AndroidAlarmCall = 'setAlarmClock' | 'setExactAndAllowWhileIdle' | 'setAndAllowWhileIdle';

/**
 * The AlarmManager call Android makes for a request, mirroring ExpoSchedulingDelegate.setupAlarm()
 * in expo-notifications 58.1.11 with patches/expo-notifications+58.1.11.patch applied.
 */
export function androidAlarmFor(request: ScheduledRequest, canScheduleExact: boolean): AndroidAlarmCall {
  const inexactOnly = request.content.data?.inexactAlarm === true;
  if (inexactOnly || !canScheduleExact) return 'setAndAllowWhileIdle';
  return request.trigger.delivery === 'alarmClock' ? 'setAlarmClock' : 'setExactAndAllowWhileIdle';
}

export function createFakeNotifications() {
  const state = {
    scheduled: new Map<string, ScheduledRequest>(),
    seq: 0,
    notificationsGranted: true,
    exact: { granted: false, canAskAgain: true } as { granted: boolean; canAskAgain: boolean } | Error,
    failScheduling: false,
  };
  const module = {
    SchedulableTriggerInputTypes: { DATE: 'date' },
    AndroidImportance: { HIGH: 4, DEFAULT: 3 },
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => ({
      granted: state.notificationsGranted,
      canAskAgain: true,
      status: state.notificationsGranted ? 'granted' : 'denied',
    })),
    requestPermissionsAsync: jest.fn(async () => ({ granted: state.notificationsGranted, canAskAgain: true })),
    getExactAlarmPermissionsAsync: jest.fn(async () => {
      if (state.exact instanceof Error) throw state.exact;
      return { ...state.exact, status: state.exact.granted ? 'granted' : 'denied', expires: 'never' };
    }),
    requestExactAlarmPermissionsAsync: jest.fn(() => new Promise(() => {})),
    scheduleNotificationAsync: jest.fn(async (request: ScheduledRequest) => {
      if (state.failScheduling) throw new Error('scheduling failed');
      const id = `n${++state.seq}`;
      state.scheduled.set(id, request);
      return id;
    }),
    cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
      state.scheduled.delete(id);
    }),
    getAllScheduledNotificationsAsync: jest.fn(async () =>
      [...state.scheduled].map(([identifier, request]) => ({ identifier, ...request })),
    ),
    cancelAllScheduledNotificationsAsync: jest.fn(async () => {
      state.scheduled.clear();
    }),
  };
  const byKind = (kind: string) => [...state.scheduled].filter(([, r]) => r.content.data?.kind === kind);
  const reset = () => {
    state.scheduled.clear();
    state.seq = 0;
    state.notificationsGranted = true;
    state.exact = { granted: false, canAskAgain: true };
    state.failScheduling = false;
    Object.values(module).forEach((fn) => typeof fn === 'function' && 'mockClear' in fn && (fn as jest.Mock).mockClear());
  };
  return { state, module, byKind, reset };
}

/** One shared fake per test file: load it in the jest.mock factory and import it in the test. */
export const fakeNotifications = createFakeNotifications();
