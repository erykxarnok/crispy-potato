import { StyleSheet, View } from 'react-native';

import { formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { Card } from '../ui/Card';
import { ProgressRing } from '../ui/ProgressRing';
import { Text } from '../ui/Text';

export interface ProgressCardProps {
  done: number;
  open: number;
  focusMinutes: number;
  pomodoros: number;
}

export function ProgressCard({ done, open, focusMinutes, pomodoros }: ProgressCardProps) {
  const { colors } = useTheme();
  const total = done + open;
  const ratio = total === 0 ? 0 : done / total;
  const pct = Math.round(ratio * 100);
  const headline =
    total === 0 ? 'Nothing due today' : open === 0 ? 'All done for today' : `${open} left for today`;

  return (
    <Card style={styles.card}>
      <ProgressRing
        progress={ratio}
        size={76}
        stroke={7}
        color={open === 0 && total > 0 ? colors.success : colors.accent}
        accessibilityLabel={`Daily progress, ${done} of ${total} tasks done`}>
        <Text variant="calloutStrong" style={styles.pct}>
          {total === 0 ? '–' : `${pct}%`}
        </Text>
      </ProgressRing>
      <View style={styles.text}>
        <Text variant="overline" tone="tertiary">
          Daily progress
        </Text>
        <Text variant="title3">{headline}</Text>
        <Text variant="footnote" tone="secondary">
          {done} of {total} done · {formatDuration(focusMinutes)} focused · {pomodoros}{' '}
          {pomodoros === 1 ? 'session' : 'sessions'}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  text: { flex: 1, gap: 3 },
  pct: { fontVariant: ['tabular-nums'] },
});
