import { DEFAULT_SETTINGS, normalizeSettings, normalizeUserName, serializeSettings } from '../settings';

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

  it('cleans the optional display name', () => {
    expect(normalizeUserName('  Sam   Lee \n')).toBe('Sam Lee');
    expect(normalizeUserName(42)).toBe('42');
    expect(normalizeUserName(null)).toBe('');
    expect(normalizeUserName('a'.repeat(50))).toHaveLength(30);
    expect(normalizeUserName('😀'.repeat(40))).toBe('😀'.repeat(30));
    expect(normalizeUserName('Ann \uD83D')).toBe('Ann');
    // Stored as JSON; a numeric-looking name stays text.
    expect(normalizeSettings({ userName: JSON.stringify('123') }).userName).toBe('123');
    expect(normalizeSettings({ userName: JSON.stringify('  Ada ') }).userName).toBe('Ada');
    const roundTrip = normalizeSettings(Object.fromEntries(serializeSettings({ ...DEFAULT_SETTINGS, userName: 'Zoë' })));
    expect(roundTrip.userName).toBe('Zoë');
  });
});
