import { StyleSheet, View } from 'react-native';

import type { WeekDot } from '@/domain/insights';
import { formatDuration, formatShortDate } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Card } from '../ui/Card';
import { Doodle } from '../ui/Doodle';
import { Icon } from '../ui/Icon';
import { Text } from '../ui/Text';

export interface StreakCardProps {
  streak: number;
  weekFocusMinutes: number;
  dots: readonly WeekDot[];
}

/** Streak tile with the week as seven dots (s m t w t f s); a filled dot is a day with any progress. */
export function StreakCard({ streak, weekFocusMinutes, dots }: StreakCardProps) {
  const { colors } = useTheme();
  const activeDays = dots.filter((d) => d.active);
  const spokenDays =
    activeDays.length === 0 ? 'no active days yet this week' : `active on ${activeDays.map((d) => formatShortDate(d.day)).join(', ')}`;
  const title = streak > 0 ? `${streak}-day streak` : 'No streak yet';
  return (
    <Card style={styles.card}>
      <View
        style={styles.row}
        accessible
        accessibilityLabel={`${title}. ${formatDuration(weekFocusMinutes)} focused this week, ${spokenDays}.`}>
        <View style={[styles.tile, { backgroundColor: colors.pastel.mint.bg }]}>
          <Doodle name="agave" size={46} />
        </View>
        <View style={styles.text}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.meta}>
            <Icon name="clock" size={14} color={colors.textSecondary} />
            <Text variant="footnote" tone="secondary" numberOfLines={1} style={styles.flex}>
              {weekFocusMinutes > 0 ? `${formatDuration(weekFocusMinutes)} this week` : 'No focus this week'}
            </Text>
          </View>
        </View>
        <View style={styles.week}>
          <Text variant="caption" tone="secondary">
            This week
          </Text>
          <View style={styles.dots}>
            {dots.map((d) => (
              <View key={d.day} style={styles.dotCol}>
                <View
                  style={[
                    styles.dot,
                    d.active
                      ? { backgroundColor: colors.highlight }
                      : d.isFuture
                        ? { borderWidth: 1, borderColor: colors.borderStrong }
                        : { backgroundColor: colors.chart.context },
                    d.isToday && { transform: [{ scale: 1.25 }] },
                  ]}
                />
                <Text variant="caption" tone={d.isToday ? 'primary' : 'tertiary'} style={[styles.dayLetter, d.isToday && styles.today]}>
                  {d.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.md },
  // The week dots wrap below the text when the card is too narrow for one row (320 pt phones).
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  tile: { width: 64, height: 64, borderRadius: radius.md + 2, alignItems: 'center', justifyContent: 'center' },
  text: { flexGrow: 1, flexBasis: 120, minWidth: 0, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  flex: { flex: 1 },
  week: { alignItems: 'flex-start', gap: 6 },
  dots: { flexDirection: 'row', gap: 3 },
  dotCol: { width: 11, alignItems: 'center', gap: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dayLetter: { fontSize: 10, lineHeight: 12 },
  today: { fontWeight: '700' },
});
