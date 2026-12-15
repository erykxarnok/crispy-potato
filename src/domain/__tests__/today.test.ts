import type { TimeBlock } from '../planner';
import type { Task } from '../tasks';
import { createTimerState, start } from '../timer';
import { blockTitle, pickNow } from '../today';

const config = { focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, longBreakInterval: 4 };
const TODAY = '2026-12-12';
const task = (o: Partial<Task>): Task => ({
  id: 'x',
  title: 'Task',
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
  ...o,
});
const block = (o: Partial<TimeBlock>): TimeBlock => ({
  id: 'b',
  date: TODAY,
  startMinute: 540,
  endMinute: 600,
  title: '',
  taskId: null,
  notes: '',
  createdAt: 0,
  updatedAt: 0,
  ...o,
});

describe('pickNow', () => {
  const idle = createTimerState(config);
  const tasks = [task({ id: 'a', title: 'Low', quadrant: 'eliminate' }), task({ id: 'b', title: 'Urgent', quadrant: 'do' })];

  it('prefers an active focus session', () => {
    const running = { ...start(idle, 0), taskId: 'a' };
    const s = pickNow({ timer: running, blocks: [], tasks, today: TODAY, minute: 0 });
    expect(s.kind === 'session' && s.task?.id).toBe('a');
  });

  it('then the block happening now, skipping blocks whose task is done', () => {
    const blocks = [block({ id: 'b1', taskId: 'a', startMinute: 500, endMinute: 700 })];
    const s = pickNow({ timer: idle, blocks, tasks, today: TODAY, minute: 560 });
    expect(s.kind === 'block' && s.title).toBe('Low');
    const done = [task({ id: 'a', title: 'Low', completedAt: 1 }), tasks[1]];
    expect(pickNow({ timer: idle, blocks, tasks: done, today: TODAY, minute: 560 }).kind).toBe('task');
  });

  it('then the top ranked task, else empty', () => {
    const s = pickNow({ timer: idle, blocks: [], tasks, today: TODAY, minute: 560 });
    expect(s.kind === 'task' && s.task.id).toBe('b');
    expect(pickNow({ timer: idle, blocks: [], tasks: [], today: TODAY, minute: 0 }).kind).toBe('empty');
  });

  it('suggests the first open check-in pick before the ranked tasks', () => {
    const s = pickNow({ timer: idle, blocks: [], tasks, today: TODAY, minute: 560, pinned: ['missing', 'a'] });
    expect(s.kind === 'task' && s.task.id).toBe('a');
  });

  it('titles blocks from the block or its task', () => {
    const map = new Map([['a', { title: 'Write' }]]);
    expect(blockTitle({ title: 'Gym', taskId: null }, map)).toBe('Gym');
    expect(blockTitle({ title: '', taskId: 'a' }, map)).toBe('Write');
    expect(blockTitle({ title: '', taskId: 'missing' }, map)).toBe('Time block');
  });
});
