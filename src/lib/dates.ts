/**
 * Local-calendar date helpers.
 *
 * Calendar days are represented as "day keys" (YYYY-MM-DD in the device's local time zone) and
 * times of day as minutes since local midnight. Instants (created/completed timestamps) are
 * epoch milliseconds. Keeping these concepts separate avoids time-zone drift in the planner.
 */

export type DayKey = string;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const MINUTES_PER_DAY = 24 * 60;
const DAY_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayKey(input: Date | number): DayKey {
  const d = typeof input === 'number' ? new Date(input) : input;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isDayKey(value: unknown): value is DayKey {
  if (typeof value !== 'string') return false;
  const m = DAY_KEY_RE.exec(value);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return toDayKey(d) === value;
}

/** Local midnight of the given day. */
export function fromDayKey(key: DayKey): Date {
  const m = DAY_KEY_RE.exec(key);
  if (!m) throw new Error(`Invalid day key: ${key}`);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function todayKey(now: number = Date.now()): DayKey {
  return toDayKey(now);
}

export function addDays(key: DayKey, days: number): DayKey {
  const d = fromDayKey(key);
  d.setDate(d.getDate() + days);
  return toDayKey(d);
}

export function startOfDayMs(key: DayKey): number {
  return fromDayKey(key).getTime();
}

/** Exclusive end of the day (next local midnight); DST-safe. */
export function endOfDayMs(key: DayKey): number {
  return startOfDayMs(addDays(key, 1));
}

/** Whole calendar days from a to b (positive when b is later). */
export function diffDays(a: DayKey, b: DayKey): number {
  const ua = Date.UTC(...ymd(a));
  const ub = Date.UTC(...ymd(b));
  return Math.round((ub - ua) / 86_400_000);
}

function ymd(key: DayKey): [number, number, number] {
  const d = fromDayKey(key);
  return [d.getFullYear(), d.getMonth(), d.getDate()];
}

export function weekday(key: DayKey): number {
  return fromDayKey(key).getDay();
}

export function startOfWeek(key: DayKey, weekStartsOn: 0 | 1): DayKey {
  const offset = (weekday(key) - weekStartsOn + 7) % 7;
  return addDays(key, -offset);
}

/** Inclusive list of day keys from start to end. */
export function dayRange(start: DayKey, end: DayKey): DayKey[] {
  const out: DayKey[] = [];
  const total = diffDays(start, end);
  for (let i = 0; i <= total; i++) out.push(addDays(start, i));
  return out;
}

export function minuteOfDay(input: Date | number): number {
  const d = typeof input === 'number' ? new Date(input) : input;
  return d.getHours() * 60 + d.getMinutes();
}

/** Epoch ms for a minute-of-day on a given local day. */
export function dayMinuteToMs(key: DayKey, minute: number): number {
  const d = fromDayKey(key);
  d.setMinutes(minute);
  return d.getTime();
}

export function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const m = TIME_RE.exec(value);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export function minutesToTime(minute: number): string {
  const m = Math.max(0, Math.min(MINUTES_PER_DAY - 1, Math.round(minute)));
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

let cachedHour12: boolean | null = null;
/** Whether the device locale prefers a 12-hour clock. */
export function prefers12Hour(): boolean {
  if (cachedHour12 !== null) return cachedHour12;
  try {
    const opts = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
    cachedHour12 = opts.hour12 ?? true;
  } catch {
    cachedHour12 = true;
  }
  return cachedHour12;
}

/** "9:30 AM" / "09:30". Accepts 1440 for end-of-day. */
export function formatClock(minute: number, hour12: boolean = prefers12Hour()): string {
  const total = ((Math.round(minute) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!hour12) return `${pad(h)}:${pad(m)}`;
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

/** Compact hour label for timelines: "9 AM" / "09". */
export function formatHourLabel(hour: number, hour12: boolean = prefers12Hour()): string {
  const h = ((hour % 24) + 24) % 24;
  if (!hour12) return `${pad(h)}:00`;
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h % 12 === 0 ? 12 : h % 12} ${suffix}`;
}

export function formatClockRange(start: number, end: number, hour12: boolean = prefers12Hour()): string {
  return `${formatClock(start, hour12)} – ${formatClock(end, hour12)}`;
}

/** "25m", "1h", "1h 30m". */
export function formatDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** "Mon, Dec 14" (adds the year when it differs from the reference year). */
export function formatShortDate(key: DayKey, referenceYear?: number): string {
  const d = fromDayKey(key);
  const base = `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return referenceYear !== undefined && referenceYear !== d.getFullYear()
    ? `${base}, ${d.getFullYear()}`
    : base;
}

/** "Saturday, December 12". */
export function formatLongDate(key: DayKey): string {
  const d = fromDayKey(key);
  return `${WEEKDAYS_LONG[d.getDay()]}, ${MONTHS_LONG[d.getMonth()]} ${d.getDate()}`;
}

/** "December 2026", or "Dec 2026" when `short`. */
export function formatMonthYear(key: DayKey, short = false): string {
  const d = fromDayKey(key);
  return `${(short ? MONTHS : MONTHS_LONG)[d.getMonth()]} ${d.getFullYear()}`;
}

/** "December", or "Dec" when `short`. */
export function formatMonthName(key: DayKey, short = false): string {
  return (short ? MONTHS : MONTHS_LONG)[fromDayKey(key).getMonth()];
}

/** The first day of the month that contains the given day. */
export function startOfMonth(key: DayKey): DayKey {
  return `${key.slice(0, 8)}01`;
}

export function weekdayShort(key: DayKey): string {
  return WEEKDAYS[weekday(key)];
}

export function weekdayInitials(weekStartsOn: 0 | 1): string[] {
  const letters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return [...letters.slice(weekStartsOn), ...letters.slice(0, weekStartsOn)];
}

/** "Today", "Tomorrow", "Yesterday", "Friday" (within a week ahead), else "Mon, Dec 14". */
export function formatRelativeDay(key: DayKey, today: DayKey): string {
  const diff = diffDays(today, key);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return WEEKDAYS_LONG[weekday(key)];
  return formatShortDate(key, fromDayKey(today).getFullYear());
}

export function greetingFor(hour: number): string {
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 22) return 'Good evening';
  return 'Good night';
}

/** Days of the month grid (6 weeks) that contains the given day, aligned to weekStartsOn. */
export function monthGrid(key: DayKey, weekStartsOn: 0 | 1): DayKey[] {
  const d = fromDayKey(key);
  const first = toDayKey(new Date(d.getFullYear(), d.getMonth(), 1));
  const start = startOfWeek(first, weekStartsOn);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function isSameMonth(a: DayKey, b: DayKey): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

export function addMonths(key: DayKey, months: number): DayKey {
  const d = fromDayKey(key);
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return toDayKey(target);
}
