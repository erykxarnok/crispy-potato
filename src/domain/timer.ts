/**
 * Pomodoro timer engine.
 *
 * The timer is a pure state machine driven by wall-clock timestamps. A running session stores the
 * instant it will end (`endsAt`); remaining time is always derived as `endsAt - now`. Nothing here
 * depends on JavaScript timers firing, so the timer stays correct while the app is backgrounded,
 * suspended, or killed: on return, `reconcile` settles whatever finished in the meantime.
 */

export type Phase = 'focus' | 'short_break' | 'long_break';
export type TimerStatus = 'idle' | 'running' | 'paused';

export interface TimerConfig {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
}

export interface TimerState {
  phase: Phase;
  status: TimerStatus;
  taskId: string | null;
  /** Full length of the current session. */
  durationMs: number;
  /** Epoch ms when a running session ends. Set only while running. */
  endsAt: number | null;
  /** Time left in a paused session. Set only while paused. */
  remainingMs: number | null;
  /** Epoch ms the current session was first started (survives pause/resume). */
  startedAt: number | null;
  /** Focus sessions completed since the last long break. */
  completedFocusCount: number;
}

export type SessionOutcome = 'completed' | 'skipped';

export interface SessionRecord {
  phase: Phase;
  outcome: SessionOutcome;
  taskId: string | null;
  plannedSeconds: number;
  actualSeconds: number;
  startedAt: number;
  endedAt: number;
}

export const PHASE_LABELS: Record<Phase, string> = {
  focus: 'Focus',
  short_break: 'Short break',
  long_break: 'Long break',
};

/** Skipped focus sessions shorter than this are not worth recording. */
export const MIN_RECORDED_SKIP_SECONDS = 60;

export function phaseDurationMs(phase: Phase, config: TimerConfig): number {
  const minutes =
    phase === 'focus' ? config.focusMinutes : phase === 'short_break' ? config.shortBreakMinutes : config.longBreakMinutes;
  return Math.max(1, Math.round(minutes)) * 60_000;
}

export function createTimerState(config: TimerConfig, taskId: string | null = null): TimerState {
  return {
    phase: 'focus',
    status: 'idle',
    taskId,
    durationMs: phaseDurationMs('focus', config),
    endsAt: null,
    remainingMs: null,
    startedAt: null,
    completedFocusCount: 0,
  };
}

export function getRemainingMs(state: TimerState, now: number): number {
  switch (state.status) {
    case 'idle':
      return state.durationMs;
    case 'paused':
      return clamp(state.remainingMs ?? state.durationMs, 0, state.durationMs);
    case 'running':
      return clamp((state.endsAt ?? now) - now, 0, state.durationMs);
  }
}

export function getElapsedMs(state: TimerState, now: number): number {
  return state.durationMs - getRemainingMs(state, now);
}

/** Fraction of the session completed, 0..1. */
export function getProgress(state: TimerState, now: number): number {
  return state.durationMs === 0 ? 0 : getElapsedMs(state, now) / state.durationMs;
}

/** Whole seconds to display, rounded up so "00:00" only shows at the very end. */
export function getDisplaySeconds(state: TimerState, now: number): number {
  return Math.ceil(getRemainingMs(state, now) / 1000);
}

export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function isFinished(state: TimerState, now: number): boolean {
  return state.status === 'running' && state.endsAt !== null && state.endsAt <= now;
}

export function start(state: TimerState, now: number): TimerState {
  if (state.status !== 'idle') return state;
  return { ...state, status: 'running', endsAt: now + state.durationMs, remainingMs: null, startedAt: now };
}

export function pause(state: TimerState, now: number): TimerState {
  if (state.status !== 'running' || state.endsAt === null) return state;
  return { ...state, status: 'paused', remainingMs: clamp(state.endsAt - now, 0, state.durationMs), endsAt: null };
}

export function resume(state: TimerState, now: number): TimerState {
  if (state.status !== 'paused') return state;
  const remaining = state.remainingMs ?? state.durationMs;
  return { ...state, status: 'running', endsAt: now + remaining, remainingMs: null };
}

/**
 * Reset: an active session returns to the start of the same phase. Resetting an idle timer
 * resets the whole cycle back to the first focus session.
 */
export function reset(state: TimerState, config: TimerConfig): TimerState {
  if (state.status === 'idle') {
    return { ...createTimerState(config, state.taskId) };
  }
  return {
    ...state,
    status: 'idle',
    durationMs: phaseDurationMs(state.phase, config),
    endsAt: null,
    remainingMs: null,
    startedAt: null,
  };
}

export function setTask(state: TimerState, taskId: string | null): TimerState {
  return { ...state, taskId };
}

/** Phase that follows `phase`, and the updated focus counter. */
export function nextPhase(
  phase: Phase,
  completedFocusCount: number,
  config: TimerConfig,
  countFocus: boolean,
): { phase: Phase; completedFocusCount: number } {
  if (phase === 'focus') {
    const count = countFocus ? completedFocusCount + 1 : completedFocusCount;
    return count >= config.longBreakInterval
      ? { phase: 'long_break', completedFocusCount: count }
      : { phase: 'short_break', completedFocusCount: count };
  }
  return { phase: 'focus', completedFocusCount: phase === 'long_break' ? 0 : completedFocusCount };
}

function idleIn(state: TimerState, phase: Phase, completedFocusCount: number, config: TimerConfig): TimerState {
  return {
    phase,
    status: 'idle',
    taskId: state.taskId,
    durationMs: phaseDurationMs(phase, config),
    endsAt: null,
    remainingMs: null,
    startedAt: null,
    completedFocusCount,
  };
}

/** Ends a running session that reached zero. `endedAt` is when it actually ended (its `endsAt`). */
export function complete(
  state: TimerState,
  config: TimerConfig,
  endedAt: number,
): { state: TimerState; record: SessionRecord } {
  const next = nextPhase(state.phase, state.completedFocusCount, config, true);
  const plannedSeconds = Math.round(state.durationMs / 1000);
  const record: SessionRecord = {
    phase: state.phase,
    outcome: 'completed',
    taskId: state.taskId,
    plannedSeconds,
    actualSeconds: plannedSeconds,
    startedAt: Math.min(state.startedAt ?? endedAt - state.durationMs, endedAt),
    endedAt,
  };
  return { state: idleIn(state, next.phase, next.completedFocusCount, config), record };
}

/**
 * Moves to the next phase immediately. A skipped focus session does not count towards the long
 * break; it is recorded only if at least a minute of focus happened.
 */
export function skip(
  state: TimerState,
  config: TimerConfig,
  now: number,
): { state: TimerState; record: SessionRecord | null } {
  const next = nextPhase(state.phase, state.completedFocusCount, config, false);
  const actualSeconds = Math.floor(getElapsedMs(state, now) / 1000);
  const record: SessionRecord | null =
    state.phase === 'focus' && state.startedAt !== null && actualSeconds >= MIN_RECORDED_SKIP_SECONDS
      ? {
          phase: 'focus',
          outcome: 'skipped',
          taskId: state.taskId,
          plannedSeconds: Math.round(state.durationMs / 1000),
          actualSeconds,
          startedAt: state.startedAt,
          endedAt: Math.max(now, state.startedAt),
        }
      : null;
  return { state: idleIn(state, next.phase, next.completedFocusCount, config), record };
}

/**
 * Settles a session that finished while nobody was watching (background, locked screen, killed
 * app). Sessions do not auto-start, so at most one session can complete per reconcile.
 */
export function reconcile(
  state: TimerState,
  config: TimerConfig,
  now: number,
): { state: TimerState; record: SessionRecord | null } {
  if (!isFinished(state, now) || state.endsAt === null) return { state, record: null };
  return complete(state, config, state.endsAt);
}

/** Applies new durations to an idle timer (an active session keeps its original length). */
export function applyConfig(state: TimerState, config: TimerConfig): TimerState {
  if (state.status !== 'idle') return state;
  const durationMs = phaseDurationMs(state.phase, config);
  const completedFocusCount = Math.min(state.completedFocusCount, config.longBreakInterval);
  if (durationMs === state.durationMs && completedFocusCount === state.completedFocusCount) return state;
  return { ...state, durationMs, completedFocusCount };
}

/** Repairs a state loaded from storage so it is always internally consistent. */
export function sanitizeState(state: TimerState, config: TimerConfig, now: number): TimerState {
  const durationMs = state.durationMs > 0 ? state.durationMs : phaseDurationMs(state.phase, config);
  const base = { ...state, durationMs, completedFocusCount: Math.max(0, state.completedFocusCount | 0) };
  if (base.status === 'running' && base.endsAt === null) return reset(base, config);
  if (base.status === 'running' && base.endsAt !== null && base.endsAt - now > durationMs) {
    // The device clock moved backwards; never show more than a full session.
    return { ...base, endsAt: now + durationMs };
  }
  if (base.status === 'paused' && base.remainingMs === null) return { ...base, remainingMs: durationMs };
  return base;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
