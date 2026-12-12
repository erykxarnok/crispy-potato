import {
  applyConfig,
  complete,
  createTimerState,
  formatCountdown,
  getDisplaySeconds,
  getProgress,
  getRemainingMs,
  isFinished,
  nextPhase,
  pause,
  reconcile,
  reset,
  resume,
  sanitizeState,
  skip,
  start,
  type TimerConfig,
  type TimerState,
} from '../timer';

const config: TimerConfig = { focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, longBreakInterval: 4 };
const MIN = 60_000;
const T0 = 1_700_000_000_000;

describe('timer engine', () => {
  it('starts idle with the focus duration', () => {
    const s = createTimerState(config);
    expect(s).toMatchObject({ phase: 'focus', status: 'idle', durationMs: 25 * MIN, completedFocusCount: 0 });
    expect(getRemainingMs(s, T0)).toBe(25 * MIN);
  });

  it('derives remaining time from the target timestamp, not from ticks', () => {
    const running = start(createTimerState(config), T0);
    expect(running.endsAt).toBe(T0 + 25 * MIN);
    // No ticks happen in between: 10 minutes later the remaining time is still exact.
    expect(getRemainingMs(running, T0 + 10 * MIN)).toBe(15 * MIN);
    expect(getProgress(running, T0 + 10 * MIN)).toBeCloseTo(0.4);
  });

  it('stays accurate across a long background suspension', () => {
    const running = start(createTimerState(config), T0);
    // App suspended for 24 minutes 59.5 seconds.
    const later = T0 + 25 * MIN - 500;
    expect(getDisplaySeconds(running, later)).toBe(1);
    expect(isFinished(running, later)).toBe(false);
    expect(isFinished(running, T0 + 25 * MIN)).toBe(true);
    expect(getRemainingMs(running, T0 + 90 * MIN)).toBe(0);
  });

  it('pauses and resumes without losing or gaining time', () => {
    let s = start(createTimerState(config), T0);
    s = pause(s, T0 + 5 * MIN);
    expect(s.status).toBe('paused');
    expect(s.endsAt).toBeNull();
    expect(getRemainingMs(s, T0 + 60 * MIN)).toBe(20 * MIN); // frozen while paused
    s = resume(s, T0 + 60 * MIN);
    expect(s.endsAt).toBe(T0 + 80 * MIN);
    expect(s.startedAt).toBe(T0);
  });

  it('ignores invalid transitions', () => {
    const idle = createTimerState(config);
    expect(pause(idle, T0)).toBe(idle);
    expect(resume(idle, T0)).toBe(idle);
    const running = start(idle, T0);
    expect(start(running, T0 + 1000)).toBe(running);
  });

  it('completes a focus session into a short break and records it at its true end time', () => {
    const running = start(createTimerState(config, 'task-1'), T0);
    const { state, record } = reconcile(running, config, T0 + 40 * MIN);
    expect(state).toMatchObject({ phase: 'short_break', status: 'idle', completedFocusCount: 1, taskId: 'task-1' });
    expect(state.durationMs).toBe(5 * MIN);
    expect(record).toEqual({
      phase: 'focus',
      outcome: 'completed',
      taskId: 'task-1',
      plannedSeconds: 1500,
      actualSeconds: 1500,
      startedAt: T0,
      endedAt: T0 + 25 * MIN,
    });
  });

  it('does nothing on reconcile while a session is still running or paused', () => {
    const running = start(createTimerState(config), T0);
    expect(reconcile(running, config, T0 + MIN)).toEqual({ state: running, record: null });
    const paused = pause(running, T0 + MIN);
    expect(reconcile(paused, config, T0 + 99 * MIN).record).toBeNull();
  });

  it('takes a long break after the configured number of focus sessions', () => {
    let s: TimerState = createTimerState(config);
    const phases: string[] = [];
    let now = T0;
    for (let i = 0; i < 8; i++) {
      s = start(s, now);
      now = s.endsAt!;
      s = complete(s, config, now).state;
      phases.push(s.phase);
    }
    expect(phases).toEqual(['short_break', 'focus', 'short_break', 'focus', 'short_break', 'focus', 'long_break', 'focus']);
    expect(s.completedFocusCount).toBe(0);
  });

  it('respects a custom long break interval', () => {
    const c = { ...config, longBreakInterval: 2 };
    expect(nextPhase('focus', 1, c, true)).toEqual({ phase: 'long_break', completedFocusCount: 2 });
    expect(nextPhase('long_break', 2, c, true)).toEqual({ phase: 'focus', completedFocusCount: 0 });
    expect(nextPhase('short_break', 1, c, true)).toEqual({ phase: 'focus', completedFocusCount: 1 });
  });

  it('skipping focus moves to a break without counting it, and records partial focus', () => {
    const running = start(createTimerState(config), T0);
    const { state, record } = skip(running, config, T0 + 10 * MIN);
    expect(state).toMatchObject({ phase: 'short_break', status: 'idle', completedFocusCount: 0 });
    expect(record).toMatchObject({ outcome: 'skipped', actualSeconds: 600, plannedSeconds: 1500 });
  });

  it('does not record very short skipped sessions or skipped breaks', () => {
    const running = start(createTimerState(config), T0);
    expect(skip(running, config, T0 + 30_000).record).toBeNull();
    expect(skip(createTimerState(config), config, T0).record).toBeNull();
    const brk = start({ ...createTimerState(config), phase: 'short_break', durationMs: 5 * MIN }, T0);
    const res = skip(brk, config, T0 + 3 * MIN);
    expect(res.record).toBeNull();
    expect(res.state.phase).toBe('focus');
  });

  it('reset restarts the current session; resetting when idle restarts the cycle', () => {
    let s = start({ ...createTimerState(config), phase: 'short_break', durationMs: 5 * MIN, completedFocusCount: 2 }, T0);
    s = reset(s, config);
    expect(s).toMatchObject({ phase: 'short_break', status: 'idle', completedFocusCount: 2, endsAt: null });
    s = reset(s, config);
    expect(s).toMatchObject({ phase: 'focus', status: 'idle', completedFocusCount: 0, durationMs: 25 * MIN });
  });

  it('applies new durations only to an idle timer', () => {
    const idle = createTimerState(config);
    expect(applyConfig(idle, { ...config, focusMinutes: 50 }).durationMs).toBe(50 * MIN);
    const running = start(idle, T0);
    expect(applyConfig(running, { ...config, focusMinutes: 50 })).toBe(running);
  });

  it('sanitizes inconsistent persisted state', () => {
    const broken: TimerState = { ...createTimerState(config), status: 'running', endsAt: null };
    expect(sanitizeState(broken, config, T0).status).toBe('idle');
    const future: TimerState = { ...createTimerState(config), status: 'running', endsAt: T0 + 999 * MIN, startedAt: T0 };
    expect(sanitizeState(future, config, T0).endsAt).toBe(T0 + 25 * MIN);
    const paused: TimerState = { ...createTimerState(config), status: 'paused', remainingMs: null };
    expect(sanitizeState(paused, config, T0).remainingMs).toBe(25 * MIN);
  });

  it('formats countdowns', () => {
    expect(formatCountdown(1500)).toBe('25:00');
    expect(formatCountdown(59)).toBe('00:59');
    expect(formatCountdown(3725)).toBe('1:02:05');
    expect(formatCountdown(-3)).toBe('00:00');
  });
});
