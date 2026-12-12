import {
  buildDailyStats,
  currentStreak,
  dueCompletionByDay,
  focusCompletionRate,
  focusMinutesOf,
  hasEnoughData,
  peakFocusHour,
  percentChange,
  overallDueCompletion,
  pomodorosOf,
  summarize,
  weekWindow,
  type FocusSession,
} from '../analytics';

const at = (day: number, hour = 10) => new Date(2026, 11, day, hour).getTime();
let n = 0;
const session = (o: Partial<FocusSession>): FocusSession => ({
  id: `s${++n}`,
  taskId: null,
  taskTitle: null,
  phase: 'focus',
  outcome: 'completed',
  plannedSeconds: 1500,
  actualSeconds: 1500,
  startedAt: at(12) - 1500_000,
  endedAt: at(12),
  ...o,
});

describe('analytics', () => {
  const sessions = [
    session({ endedAt: at(10), startedAt: at(10, 9) }),
    session({ endedAt: at(12), startedAt: at(12, 9) }),
    session({ endedAt: at(12), outcome: 'skipped', actualSeconds: 600, startedAt: at(12, 14) }),
    session({ endedAt: at(12), phase: 'short_break', actualSeconds: 300 }),
  ];
  const completions = [at(10), at(11), at(12), at(12, 18)];

  it('builds per-day stats including empty days', () => {
    const stats = buildDailyStats('2026-12-09', '2026-12-12', completions, sessions);
    expect(stats.map((d) => d.day)).toEqual(['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12']);
    expect(stats.map((d) => d.tasksCompleted)).toEqual([0, 1, 1, 2]);
    expect(stats.map((d) => d.focusMinutes)).toEqual([0, 25, 0, 35]);
    expect(stats.map((d) => d.pomodoros)).toEqual([0, 1, 0, 1]);
    expect(summarize(stats)).toEqual({ tasksCompleted: 4, focusMinutes: 60, pomodoros: 2, activeDays: 3 });
    expect(hasEnoughData(stats)).toBe(true);
    expect(hasEnoughData(buildDailyStats('2026-12-01', '2026-12-02', [], []))).toBe(false);
  });

  it('counts focus minutes and pomodoros, ignoring breaks', () => {
    expect(focusMinutesOf(sessions)).toBe(60);
    expect(pomodorosOf(sessions)).toBe(2);
    expect(focusCompletionRate(sessions)).toBeCloseTo(2 / 3);
    expect(focusCompletionRate([])).toBeNull();
    expect(peakFocusHour(sessions)).toBe(9);
    expect(peakFocusHour([])).toBeNull();
  });

  it('computes streaks that tolerate a not-yet-active today', () => {
    const stats = buildDailyStats('2026-12-08', '2026-12-12', completions, sessions);
    expect(currentStreak(stats, '2026-12-12')).toBe(3);
    const noToday = buildDailyStats('2026-12-08', '2026-12-13', completions, sessions);
    expect(currentStreak(noToday, '2026-12-13')).toBe(3);
    expect(currentStreak(noToday, '2026-12-15')).toBe(0);
  });

  it('only reports percentage change against a real baseline', () => {
    expect(percentChange(15, 10)).toBe(50);
    expect(percentChange(5, 10)).toBe(-50);
    expect(percentChange(5, 0)).toBeNull();
  });

  it('builds week windows for either week start', () => {
    // 2026-12-12 is a Saturday.
    expect(weekWindow('2026-12-12', 1)).toEqual({
      start: '2026-12-07',
      end: '2026-12-12',
      previousStart: '2026-11-30',
      previousEnd: '2026-12-05',
    });
    expect(weekWindow('2026-12-12', 0).start).toBe('2026-12-06');
  });
});

describe('due-date completion rate', () => {
  const tasks = [
    { dueDate: '2026-12-10', completedAt: 1 },
    { dueDate: '2026-12-10', completedAt: null },
    { dueDate: '2026-12-11', completedAt: 5 },
    { dueDate: null, completedAt: 5 },
    { dueDate: '2026-11-01', completedAt: null },
  ];
  it('computes the share done per day and leaves empty days without a rate', () => {
    const rows = dueCompletionByDay(tasks, '2026-12-10', '2026-12-12');
    expect(rows.map((r) => [r.day, r.due, r.done, r.rate])).toEqual([
      ['2026-12-10', 2, 1, 0.5],
      ['2026-12-11', 1, 1, 1],
      ['2026-12-12', 0, 0, null],
    ]);
    expect(overallDueCompletion(rows)).toBeCloseTo(2 / 3);
    expect(overallDueCompletion(rows.slice(2))).toBeNull();
  });
});
