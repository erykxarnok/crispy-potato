import { StyleSheet, View } from 'react-native';

import { formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { ProgressBar } from '../ui/ProgressBar';
import { Text } from '../ui/Text';

export interface ProgressCardProps {
  done: number;
  open: number;
  focusMinutes: number;
  pomodoros: number;
}

/** Up to this many tasks get one capsule each; beyond that a single bar reads better. */
const MAX_CAPSULES = 12;

export function ProgressCard({ done, open, focusMinutes, pomodoros }: ProgressCardProps) {
  const { colors } = useTheme();
  const total = done + open;
  const headline = total === 0 ? 'Nothing due today' : open === 0 ? 'All done for today' : `${open} left for today`;
  const label = `Daily progress, ${done} of ${total} tasks done`;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.badge, { backgroundColor: colors.pastel.mint.bg }]}>
          <Icon name="check" size={17} color={colors.pastel.mint.ink} strokeWidth={2.2} />
        </View>
        <Text variant="calloutStrong" style={styles.flex}>
          Today’s progress
        </Text>
        {total > 0 ? (
          <View style={[styles.pill, { backgroundColor: colors.surfaceMuted }]}>
            <Text variant="caption" tone="secondary" style={styles.tabular}>
              {done} of {total}
            </Text>
          </View>
        ) : null}
      </View>
      <Text variant="title2">{headline}</Text>
      {total > 0 && total <= MAX_CAPSULES ? (
        <View style={styles.capsules} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: done }}>
          {Array.from({ length: total }, (_, i) => (
            <View key={i} style={[styles.capsule, { backgroundColor: i < done ? colors.accent : colors.surfaceMuted }]} />
          ))}
        </View>
      ) : total > MAX_CAPSULES ? (
        <ProgressBar progress={done / total} height={12} label={label} />
      ) : null}
      <View style={styles.stats}>
        <Stat icon="clock" text={`${formatDuration(focusMinutes)} focused`} />
        <Stat icon="focus" text={`${pomodoros} ${pomodoros === 1 ? 'session' : 'sessions'}`} />
      </View>
    </Card>
  );
}

function Stat({ icon, text }: { icon: 'clock' | 'focus'; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.stat}>
      <Icon name={icon} size={15} color={colors.textSecondary} />
      <Text variant="footnote" tone="secondary">
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2 },
  badge: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 5 },
  tabular: { fontVariant: ['tabular-nums'] },
  capsules: { flexDirection: 'row', gap: 5, height: 34 },
  capsule: { flex: 1, borderRadius: radius.pill },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  stat: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
});
