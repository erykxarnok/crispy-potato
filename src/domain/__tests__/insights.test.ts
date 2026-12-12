import type { DayStats, DueCompletion, FocusSession } from '../analytics';
import { monthlyVerdict, mostFocusedTasks, weekActivity } from '../insights';
import { QUOTES, dailyQuoteIndex, wrapQuoteIndex } from '../quotes';

const row = (day: string, due: number, done: number): DueCompletion => ({ day, due, done, rate: due ? done / due : null });

let n = 0;
const session = (o: Partial<FocusSession>): FocusSession => ({
  id: `s${++n}`,
  taskId: null,
  taskTitle: null,
  phase: 'focus',
  outcome: 'completed',
  plannedSeconds: 1500,
  actualSeconds: 1500,
  startedAt: new Date(2026, 11, 10, 9).getTime(),
  endedAt: new Date(2026, 11, 10, 9, 25).getTime(),
  ...o,
});

describe('monthlyVerdict', () => {
  it('says "Getting started" when nothing was due, instead of inventing a score', () => {
    const v = monthlyVerdict([row('2026-12-01', 0, 0), row('2026-12-02', 0, 0)]);
    expect(v.level).toBe('starting');
    expect(v.rate).toBeNull();
    expect(v.message).toMatch(/due date/);
  });

  it('grades the real share of due tasks that were finished', () => {
    expect(monthlyVerdict([row('2026-12-01', 10, 9)]).label).toBe('Excellent');
    expect(monthlyVerdict([row('2026-12-01', 4, 3), row('2026-12-02', 0, 0)]).label).toBe('Good');
    expect(monthlyVerdict([row('2026-12-01', 2, 1)]).label).toBe('Steady');
    const low = monthlyVerdict([row('2026-12-01', 5, 1)]);
    expect(low.label).toBe('Building');
    expect(low.mood).toBe('neutral');
    expect(low.message).toBe('You finished 20% of the 5 tasks due this month.');
    expect(monthlyVerdict([row('2026-12-01', 1, 1)]).message).toBe('You finished 100% of the 1 task due this month.');
  });
});

describe('mostFocusedTasks', () => {
  it('ranks tasks by focus time, ignoring breaks, free focus and empty sessions', () => {
    const sessions = [
      session({ taskId: 'a', taskTitle: 'Write report', actualSeconds: 1500 }),
      session({ taskId: 'b', taskTitle: 'Inbox', actualSeconds: 600 }),
      session({ taskId: 'a', taskTitle: 'Write report', actualSeconds: 900 }),
      session({ taskId: 'b', phase: 'short_break', actualSeconds: 3000 }),
      session({ taskId: null, actualSeconds: 9000 }),
      session({ taskId: 'c', taskTitle: 'Plan', actualSeconds: 0 }),
    ];
    expect(mostFocusedTasks(sessions)).toEqual([
      { taskId: 'a', title: 'Write report', minutes: 40, sessions: 2 },
      { taskId: 'b', title: 'Inbox', minutes: 10, sessions: 1 },
    ]);
  });

  it('uses the newest title snapshot and respects the limit', () => {
    const sessions = [
      session({ taskId: 'a', taskTitle: 'Old name', startedAt: 1 }),
      session({ taskId: 'a', taskTitle: 'New name', startedAt: 2 }),
      session({ taskId: 'b', taskTitle: 'B', actualSeconds: 60 }),
    ];
    const top = mostFocusedTasks(sessions, 1);
    expect(top).toHaveLength(1);
    expect(top[0].title).toBe('New name');
  });
});

describe('weekActivity', () => {
  const stats = (day: string, tasksCompleted: number, focusMinutes: number): DayStats => ({ day, tasksCompleted, focusMinutes, pomodoros: 0 });

  it('returns the current week with active, today and future flags', () => {
    // 2026-12-12 is a Saturday; a Monday-start week runs Dec 7 - Dec 13.
    const dots = weekActivity([stats('2026-12-07', 1, 0), stats('2026-12-09', 0, 25), stats('2026-12-10', 0, 0)], '2026-12-12', 1);
    expect(dots.map((d) => d.day)).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
    expect(dots.map((d) => d.label).join('')).toBe('mtwtfss');
    expect(dots.filter((d) => d.active).map((d) => d.day)).toEqual(['2026-12-07', '2026-12-09']);
    expect(dots.find((d) => d.isToday)?.day).toBe('2026-12-12');
    expect(dots.filter((d) => d.isFuture).map((d) => d.day)).toEqual(['2026-12-13']);
  });

  it('starts on Sunday when asked', () => {
    expect(weekActivity([], '2026-12-12', 0)[0].day).toBe('2026-12-06');
  });
});

describe('quotes', () => {
  it('rotates one quote per day and wraps indexes in both directions', () => {
    const today = dailyQuoteIndex('2026-12-12');
    expect(dailyQuoteIndex('2026-12-13')).toBe(wrapQuoteIndex(today + 1));
    expect(dailyQuoteIndex('2026-12-12')).toBe(today);
    expect(wrapQuoteIndex(-1)).toBe(QUOTES.length - 1);
    expect(wrapQuoteIndex(QUOTES.length)).toBe(0);
    expect(new Set(QUOTES.map((q) => q.text)).size).toBe(QUOTES.length);
  });
});
