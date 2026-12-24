// A countdown that stores when it started instead of counting ticks, so it stays right when the
// screen locks or the app is in the background.

export interface PracticeTimer {
  readonly totalSeconds: number;
  /** Seconds used before the current run. */
  readonly usedSeconds: number;
  /** When the current run began (ms), or null while paused. */
  readonly runningSince: number | null;
}

export const createTimer = (totalSeconds: number): PracticeTimer => ({ totalSeconds, usedSeconds: 0, runningSince: null });

export function elapsedSeconds(timer: PracticeTimer, now: number): number {
  const running = timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince) / 1000;
  return Math.min(timer.totalSeconds, timer.usedSeconds + running);
}

export const remainingSeconds = (timer: PracticeTimer, now: number) => timer.totalSeconds - elapsedSeconds(timer, now);
export const isFinished = (timer: PracticeTimer, now: number) => remainingSeconds(timer, now) <= 0;

export function startTimer(timer: PracticeTimer, now: number): PracticeTimer {
  if (timer.runningSince !== null) return timer;
  return { ...timer, usedSeconds: isFinished(timer, now) ? 0 : timer.usedSeconds, runningSince: now };
}

export function pauseTimer(timer: PracticeTimer, now: number): PracticeTimer {
  return { ...timer, usedSeconds: elapsedSeconds(timer, now), runningSince: null };
}
