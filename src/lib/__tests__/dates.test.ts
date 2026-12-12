import {
  addDays,
  addMonths,
  dayRange,
  diffDays,
  endOfDayMs,
  formatClock,
  formatDuration,
  formatMonthName,
  formatMonthYear,
  formatRelativeDay,
  greetingFor,
  isDayKey,
  minutesToTime,
  monthGrid,
  parseTime,
  startOfDayMs,
  startOfMonth,
  startOfWeek,
  toDayKey,
} from '../dates';

describe('dates', () => {
  it('converts between dates and day keys in local time', () => {
    expect(toDayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(isDayKey('2026-02-29')).toBe(false);
    expect(isDayKey('2028-02-29')).toBe(true);
    expect(isDayKey('2026-1-5')).toBe(false);
    expect(endOfDayMs('2026-12-12') - startOfDayMs('2026-12-12')).toBeGreaterThanOrEqual(23 * 3600_000);
  });

  it('does calendar arithmetic across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(diffDays('2026-12-01', '2026-12-12')).toBe(11);
    expect(diffDays('2026-12-12', '2026-12-01')).toBe(-11);
    expect(dayRange('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
  });

  it('aligns weeks and month grids to the chosen week start', () => {
    expect(startOfWeek('2026-12-12', 1)).toBe('2026-12-07');
    expect(startOfWeek('2026-12-12', 0)).toBe('2026-12-06');
    expect(startOfWeek('2026-12-07', 1)).toBe('2026-12-07');
    const grid = monthGrid('2026-12-12', 1);
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2026-11-30');
  });

  it('parses and formats times', () => {
    expect(parseTime('09:30')).toBe(570);
    expect(parseTime('9:30')).toBeNull();
    expect(parseTime('24:00')).toBeNull();
    expect(minutesToTime(570)).toBe('09:30');
    expect(formatClock(570, true)).toBe('9:30 AM');
    expect(formatClock(0, true)).toBe('12:00 AM');
    expect(formatClock(750, true)).toBe('12:30 PM');
    expect(formatClock(1440, false)).toBe('00:00');
    expect(formatClock(1325, false)).toBe('22:05');
    expect(formatDuration(25)).toBe('25m');
    expect(formatDuration(90)).toBe('1h 30m');
    expect(formatDuration(120)).toBe('2h');
  });

  it('describes days relative to today', () => {
    expect(formatRelativeDay('2026-12-12', '2026-12-12')).toBe('Today');
    expect(formatRelativeDay('2026-12-13', '2026-12-12')).toBe('Tomorrow');
    expect(formatRelativeDay('2026-12-11', '2026-12-12')).toBe('Yesterday');
    expect(formatRelativeDay('2026-12-15', '2026-12-12')).toBe('Tuesday');
    expect(formatRelativeDay('2026-12-25', '2026-12-12')).toBe('Fri, Dec 25');
    expect(formatRelativeDay('2027-01-25', '2026-12-12')).toBe('Mon, Jan 25, 2027');
    expect(greetingFor(8)).toBe('Good morning');
    expect(greetingFor(14)).toBe('Good afternoon');
    expect(greetingFor(19)).toBe('Good evening');
  });
});

describe('formatMonthYear', () => {
  it('formats long and short month names', () => {
    expect(formatMonthYear('2026-12-12')).toBe('December 2026');
    expect(formatMonthYear('2026-12-12', true)).toBe('Dec 2026');
  });
});

describe('month helpers', () => {
  it('names the month and finds its first day', () => {
    expect(formatMonthName('2026-12-12')).toBe('December');
    expect(formatMonthName('2027-01-31')).toBe('January');
    expect(formatMonthName('2026-09-01', true)).toBe('Sep');
    expect(startOfMonth('2026-12-12')).toBe('2026-12-01');
    expect(startOfMonth('2027-02-01')).toBe('2027-02-01');
  });
});
