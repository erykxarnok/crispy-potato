/**
 * Android "Alarms & reminders" access: every permission state maps to a safe app state, and
 * opening the settings never throws or waits on the user.
 */
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { getExactAlarmState, openExactAlarmSettings } from '../exactAlarms';

jest.mock('expo-notifications', () => ({
  getExactAlarmPermissionsAsync: jest.fn(),
  requestExactAlarmPermissionsAsync: jest.fn(),
}));

const getExact = Notifications.getExactAlarmPermissionsAsync as jest.Mock;
const requestExact = Notifications.requestExactAlarmPermissionsAsync as jest.Mock;
const response = (granted: boolean, canAskAgain: boolean) => ({
  granted,
  canAskAgain,
  status: granted ? 'granted' : 'denied',
  expires: 'never',
});

let openSettings: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  jest.replaceProperty(Platform, 'OS', 'android');
  getExact.mockReset();
  requestExact.mockReset();
  openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  openSettings.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('getExactAlarmState', () => {
  it('maps the permission response on Android', async () => {
    getExact.mockResolvedValueOnce(response(true, true));
    expect(await getExactAlarmState()).toBe('granted');
    getExact.mockResolvedValueOnce(response(false, true));
    expect(await getExactAlarmState()).toBe('denied');
    // expo-notifications: denied and not declared (for example Expo Go) means it can't be asked.
    getExact.mockResolvedValueOnce(response(false, false));
    expect(await getExactAlarmState()).toBe('unavailable');
  });

  it('treats a failed check as unavailable', async () => {
    getExact.mockRejectedValueOnce(new Error('native module missing'));
    expect(await getExactAlarmState()).toBe('unavailable');
  });

  it('does not apply on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    expect(await getExactAlarmState()).toBe('unsupported');
    expect(getExact).not.toHaveBeenCalled();
  });
});

describe('openExactAlarmSettings', () => {
  it('opens Alarms & reminders without waiting for the user', async () => {
    getExact.mockResolvedValue(response(false, true));
    // Revoking on that screen restarts the app, so the request may never settle.
    requestExact.mockReturnValue(new Promise(() => {}));
    await expect(openExactAlarmSettings()).resolves.toBe(true);
    expect(requestExact).toHaveBeenCalledTimes(1);
  });

  it('swallows a rejected request (permission not declared)', async () => {
    getExact.mockResolvedValue(response(false, true));
    requestExact.mockRejectedValue(new Error('ExactAlarmPermissionNotDeclaredException'));
    await expect(openExactAlarmSettings()).resolves.toBe(true);
    await new Promise((resolve) => setImmediate(resolve));
  });

  it('opens the app settings when access is already allowed, so it can be turned off', async () => {
    getExact.mockResolvedValue(response(true, true));
    await expect(openExactAlarmSettings()).resolves.toBe(true);
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(requestExact).not.toHaveBeenCalled();
  });

  it('reports false when the access cannot be requested', async () => {
    getExact.mockResolvedValue(response(false, false));
    await expect(openExactAlarmSettings()).resolves.toBe(false);
    openSettings.mockRejectedValueOnce(new Error('no activity'));
    getExact.mockResolvedValue(response(true, true));
    await expect(openExactAlarmSettings()).resolves.toBe(false);
    expect(requestExact).not.toHaveBeenCalled();
  });

  it('does nothing on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await expect(openExactAlarmSettings()).resolves.toBe(false);
    expect(getExact).not.toHaveBeenCalled();
    expect(openSettings).not.toHaveBeenCalled();
  });
});
