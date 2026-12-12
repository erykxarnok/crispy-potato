export type ThemeMode = 'system' | 'light' | 'dark';
export type WeekStart = 0 | 1;

export interface Settings {
  /** Optional first name for the greeting ("Good morning, Sam"). Empty means no name. */
  userName: string;
  themeMode: ThemeMode;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  /** Number of completed focus sessions before a long break. */
  longBreakInterval: number;
  /** Hour (0-23) the user's day starts; the planner timeline starts here. */
  dayStartHour: number;
  /** Hour (1-24) the planner timeline ends. Always greater than dayStartHour. */
  dayEndHour: number;
  /** 0 = Sunday, 1 = Monday. */
  weekStartsOn: WeekStart;
  hapticsEnabled: boolean;
  /** Notify when a focus session or break ends. */
  timerNotifications: boolean;
  /** Notify shortly before a time block starts. */
  blockReminders: boolean;
  /** Minutes before a block starts to send its reminder. */
  blockReminderLeadMinutes: number;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  userName: '',
  themeMode: 'system',
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  dayStartHour: 7,
  dayEndHour: 22,
  weekStartsOn: 1,
  hapticsEnabled: true,
  timerNotifications: true,
  blockReminders: true,
  blockReminderLeadMinutes: 5,
});

export const SETTING_LIMITS = {
  focusMinutes: { min: 5, max: 120 },
  shortBreakMinutes: { min: 1, max: 30 },
  longBreakMinutes: { min: 5, max: 60 },
  longBreakInterval: { min: 2, max: 8 },
  dayStartHour: { min: 0, max: 12 },
  dayEndHour: { min: 13, max: 24 },
  blockReminderLeadMinutes: { min: 0, max: 30 },
} as const;

type NumericKey = keyof typeof SETTING_LIMITS;

export const USER_NAME_MAX_LENGTH = 30;

/**
 * Cleans a display name: strips control characters and broken emoji halves, collapses whitespace,
 * trims, and caps the length by code point (an emoji is never split). Non-strings become ''.
 */
export function normalizeUserName(value: unknown): string {
  const text = typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';
  const clean = text.replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(clean)
    .filter((ch) => !isLoneSurrogate(ch))
    .slice(0, USER_NAME_MAX_LENGTH)
    .join('')
    .trim();
}

/** Half of an emoji left behind by a cut-off paste or input limit. */
function isLoneSurrogate(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return ch.length === 1 && code >= 0xd800 && code <= 0xdfff;
}

/** Stored strings are JSON-encoded; decode only real JSON string literals (a name like "123" stays text). */
function decodeString(value: unknown): unknown {
  if (typeof value !== 'string' || !value.startsWith('"')) return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[];

function clampInt(value: unknown, key: NumericKey, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  const { min, max } = SETTING_LIMITS[key];
  return Math.min(max, Math.max(min, Math.round(n)));
}

function toBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}

/**
 * Builds a complete, valid Settings object from untrusted stored values.
 * Unknown keys are ignored, missing or invalid values fall back to defaults, and numbers are
 * clamped to their allowed range. Values may be JSON-encoded strings (as stored in SQLite).
 */
export function normalizeSettings(raw: Record<string, unknown>): Settings {
  const value = (key: keyof Settings): unknown => {
    const v = raw[key];
    if (typeof v !== 'string') return v;
    try {
      return JSON.parse(v);
    } catch {
      return v;
    }
  };

  const d = DEFAULT_SETTINGS;
  const themeRaw = value('themeMode');
  const themeMode: ThemeMode =
    themeRaw === 'light' || themeRaw === 'dark' || themeRaw === 'system' ? themeRaw : d.themeMode;
  const weekRaw = Number(value('weekStartsOn'));
  const weekStartsOn: WeekStart = weekRaw === 0 || weekRaw === 1 ? weekRaw : d.weekStartsOn;

  return {
    userName: normalizeUserName(decodeString(raw.userName)),
    themeMode,
    focusMinutes: clampInt(value('focusMinutes'), 'focusMinutes', d.focusMinutes),
    shortBreakMinutes: clampInt(value('shortBreakMinutes'), 'shortBreakMinutes', d.shortBreakMinutes),
    longBreakMinutes: clampInt(value('longBreakMinutes'), 'longBreakMinutes', d.longBreakMinutes),
    longBreakInterval: clampInt(value('longBreakInterval'), 'longBreakInterval', d.longBreakInterval),
    dayStartHour: clampInt(value('dayStartHour'), 'dayStartHour', d.dayStartHour),
    dayEndHour: clampInt(value('dayEndHour'), 'dayEndHour', d.dayEndHour),
    weekStartsOn,
    hapticsEnabled: toBool(value('hapticsEnabled'), d.hapticsEnabled),
    timerNotifications: toBool(value('timerNotifications'), d.timerNotifications),
    blockReminders: toBool(value('blockReminders'), d.blockReminders),
    blockReminderLeadMinutes: clampInt(
      value('blockReminderLeadMinutes'),
      'blockReminderLeadMinutes',
      d.blockReminderLeadMinutes,
    ),
  };
}

/** Serializes settings into key/value rows for the app_settings table. */
export function serializeSettings(settings: Partial<Settings>): [keyof Settings, string][] {
  return (Object.keys(settings) as (keyof Settings)[])
    .filter((key) => SETTING_KEYS.includes(key) && settings[key] !== undefined)
    .map((key) => [key, JSON.stringify(settings[key])]);
}
