import type { FocusSession } from '../analytics';
import { daySummaryLine, REFLECTION_HOUR, reviewDay, rhythmPrompt, validateCheckin, validateReflection } from '../daily';
import type { Task } from '../tasks';

const TODAY = '2026-12-15';
const NOON = new Date(2026, 11, 15, 12).getTime();

function task(id: string, overrides: Partial<Task> = {}): Task {
  return {
    id,
    title: id,
    description: '',
    dueDate: null,
    dueTime: null,
    priority: 0,
    estimatedMinutes: null,
    categoryId: null,
    quadrant: null,
    completedAt: null,
    createdAt: 0,
    updatedAt: 0,
    delegatedTo: null,
    delegatedAt: null,
    followUpDate: null,
    archivedAt: null,
    ...overrides,
  };
}

function session(seconds: number, outcome: FocusSession['outcome'] = 'completed', phase: FocusSession['phase'] = 'focus'): FocusSession {
  return { id: String(seconds), taskId: null, taskTitle: null, phase, outcome, plannedSeconds: 1500, actualSeconds: seconds, startedAt: NOON, endedAt: NOON };
}

describe('validateCheckin', () => {
  it('normalizes the intention and removes duplicate picks', () => {
    expect(validateCheckin({ date: '2026-12-15', energy: 2, intention: '  Ship   it ', taskIds: ['a', 'b', 'a'] })).toEqual({
      ok: true,
      value: { date: '2026-12-15', energy: 2, intention: 'Ship it', taskIds: ['a', 'b'] },
    });
  });

  it('reports each invalid field', () => {
    const r = validateCheckin({ date: 'x', energy: 4, intention: 'y'.repeat(141), taskIds: ['a', 'b', 'c', 'd'] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['date', 'energy', 'intention', 'taskIds']);
  });
});

describe('validateReflection', () => {
  it('accepts a rating with optional notes', () => {
    expect(validateReflection({ date: '2026-12-15', rating: 5 })).toEqual({
      ok: true,
      value: { date: '2026-12-15', rating: 5, wentWell: '', toImprove: '' },
    });
  });

  it('rejects ratings outside 1 to 5', () => {
    expect(validateReflection({ date: '2026-12-15', rating: 0 }).ok).toBe(false);
    expect(validateReflection({ date: '2026-12-15', rating: 2.5 }).ok).toBe(false);
  });
});

describe('rhythmPrompt', () => {
  it('invites a check-in in the morning until one is saved', () => {
    expect(rhythmPrompt(8, false, false)).toBe('checkin');
    expect(rhythmPrompt(8, true, false)).toBe('none');
  });

  it('invites the reflection in the evening until one is saved, check-in or not', () => {
    expect(rhythmPrompt(REFLECTION_HOUR, false, false)).toBe('reflect');
    expect(rhythmPrompt(21, true, false)).toBe('reflect');
    expect(rhythmPrompt(21, true, true)).toBe('none');
  });
});

describe('daySummaryLine', () => {
  it('describes only what was recorded', () => {
    expect(daySummaryLine({ doneCount: 3, openCount: 1, focusMinutes: 75, pomodoros: 3, picks: 3, picksDone: 2 })).toBe(
      'You finished 3 tasks and focused for 1h 15m. 2 of your 3 picks done.',
    );
    expect(daySummaryLine({ doneCount: 1, openCount: 0, focusMinutes: 0, pomodoros: 0, picks: 0, picksDone: 0 })).toBe('You finished 1 task.');
    expect(daySummaryLine({ doneCount: 0, openCount: 0, focusMinutes: 25, pomodoros: 1, picks: 1, picksDone: 0 })).toBe(
      'You focused for 25m. 0 of your 1 pick done.',
    );
  });

  it('stays kind on an empty day', () => {
    expect(daySummaryLine({ doneCount: 0, openCount: 2, focusMinutes: 0, pomodoros: 0, picks: 0, picksDone: 0 })).toBe(
      'A quiet day. Tomorrow is a fresh start.',
    );
    expect(daySummaryLine({ doneCount: 0, openCount: 0, focusMinutes: 0, pomodoros: 0, picks: 0, picksDone: 0 })).toBe(
      'Nothing recorded today, and that’s okay.',
    );
  });
});

describe('reviewDay', () => {
  const tasks = [
    task('overdue', { dueDate: '2026-12-14' }),
    task('due', { dueDate: TODAY }),
    task('picked'),
    task('scheduled'),
    task('later-but-scheduled', { dueDate: '2026-12-20' }),
    task('done-pick', { completedAt: NOON }),
    task('waiting', { dueDate: TODAY, delegatedTo: 'Sam' }),
    task('someday'),
  ];

  it('lists your open tasks meant for today and summarizes what was recorded', () => {
    const review = reviewDay({
      tasks,
      today: TODAY,
      scheduledToday: new Set(['scheduled', 'later-but-scheduled']),
      pinned: ['picked', 'done-pick', 'waiting', 'gone'],
      sessions: [session(1500), session(900, 'skipped'), session(300, 'completed', 'short_break')],
    });
    expect(review.unfinished.map((t) => t.id).sort()).toEqual(['due', 'overdue', 'picked', 'scheduled']);
    expect(review.summary).toEqual({ doneCount: 1, openCount: 4, focusMinutes: 40, pomodoros: 1, picks: 2, picksDone: 1 });
  });

  it('is empty on a day with nothing recorded', () => {
    expect(reviewDay({ tasks: [task('someday')], today: TODAY, scheduledToday: new Set(), pinned: [], sessions: [] })).toEqual({
      unfinished: [],
      summary: { doneCount: 0, openCount: 0, focusMinutes: 0, pomodoros: 0, picks: 0, picksDone: 0 },
    });
  });
});
