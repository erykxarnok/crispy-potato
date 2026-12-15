import {
  DEFAULT_TASK_FILTER,
  completionRatio,
  delegationLabel,
  filterTasks,
  groupForMatrix,
  isOverdue,
  isWaiting,
  matchesSearch,
  needsFollowUp,
  rankTasks,
  recentDelegates,
  relativeDayPhrase,
  selectTodayTasks,
  sortTasks,
  taskScore,
  topPriorities,
  validateDelegation,
  validateTaskInput,
  type Task,
} from '../tasks';
import { dueBucket, groupByDue } from '../taskGroups';

const TODAY = '2026-12-12';
let seq = 0;
function task(overrides: Partial<Task> = {}): Task {
  seq++;
  return {
    id: `t${seq}`,
    title: `Task ${seq}`,
    description: '',
    dueDate: null,
    dueTime: null,
    priority: 0,
    estimatedMinutes: null,
    categoryId: null,
    quadrant: null,
    completedAt: null,
    createdAt: seq,
    updatedAt: seq,
    delegatedTo: null,
    delegatedAt: null,
    followUpDate: null,
    archivedAt: null,
    ...overrides,
  };
}

describe('validateTaskInput', () => {
  it('normalizes a valid input', () => {
    const r = validateTaskInput({ title: '  Write   report ', priority: 3, estimatedMinutes: 45, dueDate: TODAY });
    expect(r.ok && r.value).toMatchObject({ title: 'Write report', priority: 3, estimatedMinutes: 45, dueDate: TODAY });
  });

  it('rejects empty titles, bad dates, times without dates and bad estimates', () => {
    const r = validateTaskInput({ title: '   ', dueDate: '2026-02-30', estimatedMinutes: 0, priority: 7 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['dueDate', 'estimatedMinutes', 'priority', 'title']);
    const t = validateTaskInput({ title: 'x', dueTime: '09:00' });
    expect(!t.ok && t.errors.dueTime).toBeTruthy();
    expect(validateTaskInput({ title: 'x', dueDate: TODAY, dueTime: '24:00' }).ok).toBe(false);
  });
});

describe('prioritization', () => {
  it('ranks Do First above Schedule above Delegate above Eliminate', () => {
    const tasks = [
      task({ quadrant: 'eliminate' }),
      task({ quadrant: 'delegate' }),
      task({ quadrant: 'schedule' }),
      task({ quadrant: 'do' }),
    ];
    expect(rankTasks(tasks, { today: TODAY }).map((t) => t.quadrant)).toEqual(['do', 'schedule', 'delegate', 'eliminate']);
  });

  it('treats overdue and due-today work as more pressing', () => {
    const later = task({ quadrant: 'schedule', dueDate: '2026-12-30' });
    const today = task({ quadrant: 'schedule', dueDate: TODAY });
    const overdue = task({ quadrant: 'schedule', dueDate: '2026-12-01' });
    expect(rankTasks([later, today, overdue], { today: TODAY }).map((t) => t.id)).toEqual([overdue.id, today.id, later.id]);
  });

  it('uses priority within a quadrant and boosts tasks scheduled today', () => {
    const low = task({ quadrant: 'do', priority: 1 });
    const high = task({ quadrant: 'do', priority: 3 });
    expect(rankTasks([low, high], { today: TODAY })[0].id).toBe(high.id);
    const scheduled = task({ quadrant: 'schedule' });
    const plain = task({ quadrant: 'schedule' });
    expect(taskScore(scheduled, { today: TODAY, scheduledToday: new Set([scheduled.id]) })).toBeGreaterThan(
      taskScore(plain, { today: TODAY }),
    );
  });

  it('excludes completed tasks and returns the top three', () => {
    const tasks = [task({ quadrant: 'do', completedAt: 1 }), task(), task(), task(), task()];
    const top = topPriorities(tasks, { today: TODAY });
    expect(top).toHaveLength(3);
    expect(top.every((t) => t.completedAt === null)).toBe(true);
  });

  it('breaks ties by due time then creation order', () => {
    const a = task({ dueDate: TODAY, dueTime: '15:00' });
    const b = task({ dueDate: TODAY, dueTime: '09:00' });
    const c = task({ dueDate: TODAY });
    expect(rankTasks([a, b, c], { today: TODAY }).map((t) => t.id)).toEqual([b.id, a.id, c.id]);
  });
});

describe('filtering and sorting', () => {
  const tasks = [
    task({ title: 'Prepare board deck', quadrant: 'do', dueDate: '2026-12-10', categoryId: 'work', priority: 3 }),
    task({ title: 'Book dentist', description: 'call before noon', dueDate: TODAY, categoryId: 'health' }),
    task({ title: 'Read book', quadrant: 'schedule', dueDate: '2026-12-20' }),
    task({ title: 'Old thing', completedAt: 5 }),
    task({ title: 'Someday idea' }),
  ];

  it('filters by status, quadrant, category, priority and due bucket', () => {
    const f = { ...DEFAULT_TASK_FILTER };
    expect(filterTasks(tasks, f, TODAY)).toHaveLength(4);
    expect(filterTasks(tasks, { ...f, status: 'completed' }, TODAY).map((t) => t.title)).toEqual(['Old thing']);
    expect(filterTasks(tasks, { ...f, quadrant: 'unsorted' }, TODAY).map((t) => t.title)).toEqual(['Book dentist', 'Someday idea']);
    expect(filterTasks(tasks, { ...f, categoryId: 'work' }, TODAY)).toHaveLength(1);
    expect(filterTasks(tasks, { ...f, priority: 3 }, TODAY)).toHaveLength(1);
    expect(filterTasks(tasks, { ...f, due: 'overdue' }, TODAY).map((t) => t.title)).toEqual(['Prepare board deck']);
    expect(filterTasks(tasks, { ...f, due: 'today' }, TODAY).map((t) => t.title)).toEqual(['Book dentist']);
    expect(filterTasks(tasks, { ...f, due: 'upcoming' }, TODAY).map((t) => t.title)).toEqual(['Read book']);
    expect(filterTasks(tasks, { ...f, due: 'none' }, TODAY).map((t) => t.title)).toEqual(['Someday idea']);
  });

  it('searches title and description with all terms', () => {
    expect(matchesSearch(tasks[1], 'dentist NOON')).toBe(true);
    expect(matchesSearch(tasks[1], 'dentist evening')).toBe(false);
    expect(filterTasks(tasks, { ...DEFAULT_TASK_FILTER, status: 'all', search: 'book' }, TODAY)).toHaveLength(2);
  });

  it('sorts by each mode and keeps completed tasks last', () => {
    const all = filterTasks(tasks, { ...DEFAULT_TASK_FILTER, status: 'all' }, TODAY);
    expect(sortTasks(all, 'title', { today: TODAY })[0].title).toBe('Book dentist');
    expect(sortTasks(all, 'due', { today: TODAY }).map((t) => t.title)).toEqual([
      'Prepare board deck',
      'Book dentist',
      'Read book',
      'Someday idea',
      'Old thing',
    ]);
    expect(sortTasks(all, 'priority', { today: TODAY })[0].title).toBe('Prepare board deck');
    expect(sortTasks(all, 'smart', { today: TODAY }).at(-1)?.title).toBe('Old thing');
    expect(sortTasks(all, 'created', { today: TODAY })[0].title).toBe('Someday idea');
  });
});

describe('today selection', () => {
  it('includes overdue, due today and scheduled tasks, plus tasks completed today', () => {
    const noon = new Date(2026, 11, 12, 12).getTime();
    const yesterday = new Date(2026, 11, 11, 12).getTime();
    const overdue = task({ dueDate: '2026-12-01' });
    const dueToday = task({ dueDate: TODAY });
    const scheduled = task({ dueDate: '2026-12-25' });
    const future = task({ dueDate: '2026-12-25' });
    const doneToday = task({ completedAt: noon });
    const doneYesterday = task({ completedAt: yesterday });
    const sel = selectTodayTasks([overdue, dueToday, scheduled, future, doneToday, doneYesterday], TODAY, new Set([scheduled.id]));
    expect(sel.open.map((t) => t.id).sort()).toEqual([overdue.id, dueToday.id, scheduled.id].sort());
    expect(sel.done.map((t) => t.id)).toEqual([doneToday.id]);
    expect(completionRatio(sel.done.length, sel.open.length)).toBeCloseTo(0.25);
    expect(completionRatio(0, 0)).toBe(0);
    expect(isOverdue(overdue, TODAY)).toBe(true);
    expect(isOverdue(dueToday, TODAY)).toBe(false);
  });
});

describe('due grouping', () => {
  it('buckets tasks relative to today and keeps order', () => {
    const items = [
      task({ id: 'o', dueDate: '2026-12-01' }),
      task({ id: 't', dueDate: TODAY }),
      task({ id: 'm', dueDate: '2026-12-13' }),
      task({ id: 'w', dueDate: '2026-12-18' }),
      task({ id: 'l', dueDate: '2027-01-30' }),
      task({ id: 'n' }),
      task({ id: 'd', completedAt: 1, dueDate: TODAY }),
    ];
    expect(items.map((t) => dueBucket(t, TODAY))).toEqual(['overdue', 'today', 'tomorrow', 'week', 'later', 'none', 'done']);
    const groups = groupByDue([items[5], items[1], items[0]], TODAY);
    expect(groups.map((g) => g.bucket)).toEqual(['overdue', 'today', 'none']);
  });
});

describe('delegation and check-in picks', () => {
  it('validates a hand-off', () => {
    expect(validateDelegation({ delegatedTo: '  Sam  Lee ', followUpDate: TODAY })).toEqual({
      ok: true,
      value: { delegatedTo: 'Sam Lee', followUpDate: TODAY },
    });
    expect(validateDelegation({ delegatedTo: '' }).ok).toBe(false);
    expect(validateDelegation({ delegatedTo: 'Sam', followUpDate: 'friday' }).ok).toBe(false);
  });

  it('knows when a delegated task needs a follow-up', () => {
    const waiting = task({ delegatedTo: 'Sam', followUpDate: '2026-12-14' });
    expect(isWaiting(waiting)).toBe(true);
    expect(needsFollowUp(waiting, TODAY)).toBe(false);
    expect(needsFollowUp(waiting, '2026-12-14')).toBe(true);
    expect(needsFollowUp(task({ delegatedTo: 'Sam', dueDate: TODAY }), TODAY)).toBe(true);
    expect(needsFollowUp(task({ delegatedTo: 'Sam' }), TODAY)).toBe(false);
    expect(needsFollowUp(task({ delegatedTo: 'Sam', followUpDate: TODAY, completedAt: 1 }), TODAY)).toBe(false);
    expect(isWaiting(task({}))).toBe(false);
  });

  it('keeps delegated tasks out of your ranking and puts check-in picks first', () => {
    const urgent = task({ quadrant: 'do', dueDate: TODAY });
    const handed = task({ quadrant: 'do', dueDate: TODAY, delegatedTo: 'Sam' });
    const small = task({ quadrant: 'eliminate' });
    const mid = task({ quadrant: 'schedule' });
    expect(rankTasks([urgent, handed, small], { today: TODAY }).map((t) => t.id)).toEqual([urgent.id, small.id]);
    const top = topPriorities([urgent, handed, small, mid], { today: TODAY, pinned: [small.id, handed.id, 'gone'] });
    expect(top.map((t) => t.id)).toEqual([small.id, urgent.id, mid.id]);
  });

  it('splits today into your open tasks, picks and follow-ups', () => {
    const due = task({ dueDate: TODAY });
    const picked = task({});
    const followUp = task({ delegatedTo: 'Sam', followUpDate: TODAY });
    const later = task({ delegatedTo: 'Ana', followUpDate: '2026-12-20', dueDate: TODAY });
    const notYet = task({ delegatedTo: 'Ana', followUpDate: '2026-12-20' });
    const sel = selectTodayTasks([due, picked, followUp, later, notYet], TODAY, new Set(), [picked.id]);
    expect(sel.open.map((t) => t.id).sort()).toEqual([due.id, picked.id].sort());
    expect(sel.followUps.map((t) => t.id)).toEqual([followUp.id, later.id]);
  });

  it('filters waiting tasks and finds them by the delegate’s name', () => {
    const mine = task({ title: 'Mine' });
    const theirs = task({ title: 'Report', delegatedTo: 'Priya' });
    expect(filterTasks([mine, theirs], { ...DEFAULT_TASK_FILTER, status: 'waiting' }, TODAY)).toEqual([theirs]);
    expect(filterTasks([mine, theirs], { ...DEFAULT_TASK_FILTER, search: 'priya' }, TODAY)).toEqual([theirs]);
  });
});

describe('groupForMatrix', () => {
  it('keeps delegated tasks visible in their quadrant after your own', () => {
    const mine = task({ quadrant: 'delegate', priority: 3 });
    const late = task({ quadrant: 'delegate', delegatedTo: 'Ana', followUpDate: '2026-12-20' });
    const soon = task({ quadrant: 'delegate', delegatedTo: 'Sam', followUpDate: '2026-12-13' });
    const unsortedHandOff = task({ delegatedTo: 'Lee' });
    const done = task({ quadrant: 'delegate', delegatedTo: 'Sam', completedAt: 5 });
    const g = groupForMatrix([late, mine, soon, unsortedHandOff, done], { today: TODAY });
    expect(g.byQuadrant.delegate.map((t) => t.id)).toEqual([mine.id, soon.id, late.id]);
    expect(g.unsorted.map((t) => t.id)).toEqual([unsortedHandOff.id]);
    expect(g.total).toBe(4);
  });
});

describe('delegation labels', () => {
  const fmt = (d: string, t: string) => (d === t ? 'Today' : d === '2026-12-13' ? 'Tomorrow' : `Day ${d.slice(8)}`);

  it('says who has it and when to check in', () => {
    expect(delegationLabel(task({}), TODAY, fmt)).toBeNull();
    expect(delegationLabel(task({ delegatedTo: 'Sam' }), TODAY, fmt)).toBe('Waiting on Sam');
    expect(delegationLabel(task({ delegatedTo: 'Sam', followUpDate: '2026-12-18' }), TODAY, fmt)).toBe('Waiting on Sam · follow up Day 18');
    expect(delegationLabel(task({ delegatedTo: 'Sam', followUpDate: TODAY }), TODAY, fmt)).toBe('Follow up with Sam today');
    expect(delegationLabel(task({ delegatedTo: 'Sam', followUpDate: '2026-12-10' }), TODAY, fmt)).toBe('Follow up with Sam (since Day 10)');
    expect(delegationLabel(task({ delegatedTo: 'Sam', completedAt: 1 }), TODAY, fmt)).toBe('Delegated to Sam');
  });

  it('phrases days for sentences', () => {
    expect(relativeDayPhrase('2026-12-13', TODAY, fmt)).toBe('tomorrow');
    expect(relativeDayPhrase('2026-12-18', TODAY, fmt)).toBe('on Day 18');
  });

  it('lists recent people once each, newest first', () => {
    expect(
      recentDelegates([
        task({ delegatedTo: 'sam', delegatedAt: 1 }),
        task({ delegatedTo: 'Ana', delegatedAt: 3 }),
        task({ delegatedTo: 'Sam', delegatedAt: 5 }),
        task({}),
      ]),
    ).toEqual(['Sam', 'Ana']);
  });
});
