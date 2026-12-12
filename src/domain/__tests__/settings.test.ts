import { DEFAULT_SETTINGS, normalizeSettings, serializeSettings } from '../settings';

describe('settings', () => {
  it('falls back to defaults for missing or invalid values', () => {
    expect(normalizeSettings({})).toEqual(DEFAULT_SETTINGS);
    const s = normalizeSettings({ themeMode: '"neon"', focusMinutes: 'abc', weekStartsOn: '5', hapticsEnabled: '"yes"' });
    expect(s.themeMode).toBe('system');
    expect(s.focusMinutes).toBe(25);
    expect(s.weekStartsOn).toBe(1);
    expect(s.hapticsEnabled).toBe(true);
  });

  it('clamps numbers to their allowed range and round-trips through serialization', () => {
    const s = normalizeSettings({ focusMinutes: '500', shortBreakMinutes: '0', longBreakInterval: '3.6' });
    expect(s.focusMinutes).toBe(120);
    expect(s.shortBreakMinutes).toBe(1);
    expect(s.longBreakInterval).toBe(4);
    const custom = { ...DEFAULT_SETTINGS, themeMode: 'dark' as const, focusMinutes: 50, hapticsEnabled: false, weekStartsOn: 0 as const };
    const roundTrip = normalizeSettings(Object.fromEntries(serializeSettings(custom)));
    expect(roundTrip).toEqual(custom);
  });
});
