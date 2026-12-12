import { StyleSheet, View } from 'react-native';

import { PHASE_LABELS, formatCountdown, type Phase, type TimerStatus } from '@/domain/timer';
import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { ProgressRing } from '../ui/ProgressRing';
import { Text } from '../ui/Text';

export interface TimerDialProps {
  size: number;
  phase: Phase;
  status: TimerStatus;
  /** Whole seconds remaining. */
  seconds: number;
  /** 0..1 elapsed. */
  progress: number;
  color: string;
  /** Ring track colour (defaults to the muted surface). */
  trackColor?: string;
  /** Secondary line under the countdown ("Ends at 10:45", "Paused"). */
  caption: string;
}

function spokenDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const parts = [m > 0 ? `${m} ${m === 1 ? 'minute' : 'minutes'}` : null, s > 0 || m === 0 ? `${s} ${s === 1 ? 'second' : 'seconds'}` : null];
  return parts.filter(Boolean).join(' ');
}

export function TimerDial({ size, phase, status, seconds, progress, color, trackColor, caption }: TimerDialProps) {
  const { colors } = useTheme();
  // The countdown text scales with the dial so it fits on small phones.
  const scale = Math.min(1, size / 270);
  return (
    <ProgressRing
      size={size}
      stroke={Math.max(8, Math.round(size / 26))}
      progress={progress}
      color={color}
      trackColor={trackColor ?? colors.surfaceMuted}
      accessibilityLabel={`${PHASE_LABELS[phase]}, ${spokenDuration(seconds)} ${status === 'idle' ? 'session' : 'remaining'}${status === 'paused' ? ', paused' : ''}`}>
      <View style={styles.center} importantForAccessibility="no-hide-descendants">
        <Text variant="subhead" tone="secondary">
          {PHASE_LABELS[phase]}
        </Text>
        <Text
          variant="timer"
          style={{ fontSize: 66 * scale, lineHeight: 74 * scale }}
          numberOfLines={1}
          adjustsFontSizeToFit>
          {formatCountdown(seconds)}
        </Text>
        <Text variant="footnote" tone={status === 'paused' ? 'warning' : 'secondary'}>
          {caption}
        </Text>
      </View>
    </ProgressRing>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.xl },
});
