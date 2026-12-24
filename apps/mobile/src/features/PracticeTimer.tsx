import { createTimer, elapsedSeconds, formatClock, isFinished, pauseTimer, remainingSeconds, startTimer } from '@strikecode/core';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { Button, Card, ProgressBar, Text } from '@/components/ui';

/** Unlike useKeepAwake, waits for the lock before releasing it, so a quick pause can't leave the screen on.
 *  The device may refuse (battery saver, some browsers); the timer works either way. */
function KeepScreenOn() {
  useEffect(() => {
    const tag = 'practice-timer';
    const locked = activateKeepAwakeAsync(tag).then(() => true, () => false);
    return () => void locked.then((isOn) => (isOn ? deactivateKeepAwake(tag) : undefined)).catch(() => undefined);
  }, []);
  return null;
}

/** Reports the practice time through onElapsed whenever it changes. */
export function PracticeTimer({ seconds, onElapsed }: { seconds: number; onElapsed: (seconds: number) => void }) {
  const [timer, setTimer] = useState(() => createTimer(seconds));
  const [now, setNow] = useState(() => Date.now());
  const report = useRef(onElapsed);
  useEffect(() => {
    report.current = onElapsed;
  });

  const running = timer.runningSince !== null;
  const finished = isFinished(timer, now);
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => {
      const time = Date.now();
      setNow(time);
      report.current(elapsedSeconds(timer, time));
      if (isFinished(timer, time)) {
        setTimer(pauseTimer(timer, time));
        if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      }
    }, 250);
    return () => clearInterval(tick);
  }, [running, timer]);

  const toggle = () => {
    const time = Date.now();
    setNow(time);
    setTimer(running ? pauseTimer(timer, time) : startTimer(timer, time));
  };
  const left = remainingSeconds(timer, now);

  return (
    <Card>
      {running ? <KeepScreenOn /> : null}
      <Text variant="display" role="timer" aria-label={`${Math.ceil(left)} seconds left`} style={{ fontVariant: ['tabular-nums'] }}>{formatClock(Math.ceil(left))}</Text>
      <ProgressBar value={1 - left / seconds} label="Practice time" />
      {finished ? <Text variant="small" tone="accent" role="alert">Practice time finished.</Text> : null}
      <Button kind="secondary" title={running ? 'Pause timer' : finished ? 'Practise again' : left < seconds ? 'Resume timer' : 'Start timer'} onPress={toggle} />
    </Card>
  );
}
