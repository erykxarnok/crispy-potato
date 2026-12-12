import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Card } from '../ui/Card';
import { Doodle, type DoodleName } from '../ui/Doodle';
import { Icon } from '../ui/Icon';
import { Text } from '../ui/Text';

export interface WeekStat {
  key: string;
  label: string;
  value: string;
  /** Spoken value ("4 hours 20 minutes"); defaults to `value`. */
  spokenValue?: string;
  doodle: DoodleName;
  current: number;
  /** Percent change vs the same days last week; null when last week had nothing to compare. */
  delta: number | null;
}

export interface WeekSummaryCardProps {
  stats: readonly WeekStat[];
  /** Days of this week so far, today included (1–7). */
  daysElapsed: number;
}

/** "This week" card: three headline numbers with doodles, each compared with the same days last week. */
export function WeekSummaryCard({ stats, daysElapsed }: WeekSummaryCardProps) {
  const { colors } = useTheme();
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Text variant="title3" accessibilityRole="header">
          This week
        </Text>
        <View style={[styles.pill, { backgroundColor: colors.surfaceMuted }]}>
          <Text variant="caption" tone="secondary">
            {daysElapsed === 7 ? 'Full week' : `${daysElapsed} of 7 days`}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        {stats.map((stat) => {
          const up = stat.delta !== null && stat.delta > 0;
          const down = stat.delta !== null && stat.delta < 0;
          const deltaText =
            stat.delta === null ? (stat.current > 0 ? 'New' : '–') : stat.delta === 0 ? 'Same' : `${Math.abs(stat.delta)}%`;
          const spokenDelta =
            stat.delta === null
              ? 'nothing to compare with last week'
              : stat.delta === 0
                ? 'same as last week'
                : `${up ? 'up' : 'down'} ${Math.abs(stat.delta)} percent on last week`;
          return (
            <View key={stat.key} style={styles.stat} accessible accessibilityLabel={`${stat.label}: ${stat.spokenValue ?? stat.value}, ${spokenDelta}`}>
              <Doodle name={stat.doodle} size={34} />
              <View style={styles.statText}>
                <Text variant="caption" tone="secondary" numberOfLines={1}>
                  {stat.label}
                </Text>
                <Text variant="bodyStrong" style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
                  {stat.value}
                </Text>
                <View style={styles.delta}>
                  {up || down ? (
                    <Icon name={up ? 'chevronUp' : 'chevronDown'} size={12} color={up ? colors.success : colors.textSecondary} strokeWidth={2.6} />
                  ) : null}
                  <Text variant="caption" tone={up ? 'success' : 'tertiary'} numberOfLines={1}>
                    {deltaText}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      <Text variant="caption" tone="tertiary">
        Compared with the same days last week.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  pill: { height: 28, paddingHorizontal: space.md, borderRadius: radius.pill, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, gap: space.sm },
  statText: { minWidth: 0 },
  value: { fontVariant: ['tabular-nums'] },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
