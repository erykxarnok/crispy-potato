import { daySummaryLine, REFLECTION_HOUR, rhythmPrompt, validateCheckin, validateReflection } from '../daily';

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
