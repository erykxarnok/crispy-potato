import { StyleSheet, View } from 'react-native';

import type { DayStats, DueCompletion } from '@/domain/analytics';
import { formatDuration, formatShortDate, type DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Text } from '../ui/Text';

/** The table view behind the charts: every number, newest day first. */
export function DailyTable({ stats, completion, today }: { stats: readonly DayStats[]; completion: readonly DueCompletion[]; today: DayKey }) {
  const { colors } = useTheme();
  const rates = new Map(completion.map((c) => [c.day, c]));
  const rows = [...stats].reverse();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityRole="list">
      <View style={[styles.row, styles.head, { borderBottomColor: colors.border }]} importantForAccessibility="no-hide-descendants">
        <Text variant="caption" tone="tertiary" style={styles.day}>
          Day
        </Text>
        <Text variant="caption" tone="tertiary" style={styles.num}>
          Tasks
        </Text>
        <Text variant="caption" tone="tertiary" style={styles.num}>
          Focus
        </Text>
        <Text variant="caption" tone="tertiary" style={styles.num}>
          Done
        </Text>
      </View>
      {rows.map((d, i) => {
        const rate = rates.get(d.day);
        const rateText = rate && rate.rate !== null ? `${Math.round(rate.rate * 100)}%` : '–';
        const label = d.day === today ? 'Today' : formatShortDate(d.day);
        return (
          <View
            key={d.day}
            style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
            accessible
            accessibilityLabel={`${label}: ${d.tasksCompleted} tasks completed, ${formatDuration(d.focusMinutes)} focus, ${d.pomodoros} pomodoros${rate && rate.rate !== null ? `, ${rate.done} of ${rate.due} due tasks done` : ''}`}>
            <Text variant="footnote" style={styles.day} numberOfLines={1}>
              {label}
            </Text>
            <Text variant="footnote" tone={d.tasksCompleted ? 'primary' : 'tertiary'} style={styles.num}>
              {d.tasksCompleted}
            </Text>
            <Text variant="footnote" tone={d.focusMinutes ? 'primary' : 'tertiary'} style={styles.num}>
              {d.focusMinutes ? formatDuration(d.focusMinutes) : '0m'}
            </Text>
            <Text variant="footnote" tone={rate?.rate != null ? 'primary' : 'tertiary'} style={styles.num}>
              {rateText}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm + 2, gap: space.sm },
  head: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: space.sm },
  day: { flex: 1.6 },
  num: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
