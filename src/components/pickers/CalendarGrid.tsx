import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  addMonths,
  formatLongDate,
  formatMonthYear,
  fromDayKey,
  isSameMonth,
  monthGrid,
  weekdayInitials,
  type DayKey,
} from '@/lib/dates';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { IconButton } from '../ui/IconButton';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface CalendarGridProps {
  value: DayKey | null;
  today: DayKey;
  weekStartsOn: 0 | 1;
  onSelect: (day: DayKey) => void;
  /** Days with items get a small dot. */
  marked?: ReadonlySet<DayKey>;
}

export function CalendarGrid({ value, today, weekStartsOn, onSelect, marked }: CalendarGridProps) {
  const { colors } = useTheme();
  const [month, setMonth] = useState<DayKey>(value ?? today);
  const days = monthGrid(month, weekStartsOn);
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7));

  return (
    <View style={styles.wrap}>
      <View style={[styles.header, { borderColor: colors.border }]}>
        <IconButton icon="arrowLeft" size={38} iconSize={18} variant="soft" accessibilityLabel="Previous month" onPress={() => setMonth(addMonths(month, -1))} />
        <View style={[styles.monthPill, { backgroundColor: colors.selected.bg }]}>
          <Text variant="calloutStrong" color={colors.selected.ink} accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1}>
            {formatMonthYear(month)}
          </Text>
        </View>
        <IconButton icon="arrowRight" size={38} iconSize={18} variant="soft" accessibilityLabel="Next month" onPress={() => setMonth(addMonths(month, 1))} />
      </View>
      <View style={styles.week}>
        {weekdayInitials(weekStartsOn).map((d, i) => (
          <Text key={i} variant="caption" tone="tertiary" align="center" style={styles.cell}>
            {d}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={styles.week}>
          {week.map((day) => {
            const selected = day === value;
            const isToday = day === today;
            const inMonth = isSameMonth(day, month);
            return (
              <PressableScale
                key={day}
                style={styles.cell}
                activeScale={0.9}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${formatLongDate(day)}${isToday ? ', today' : ''}`}
                onPress={() => {
                  haptics.selection();
                  onSelect(day);
                }}>
                <View
                  style={[
                    styles.day,
                    selected && { backgroundColor: colors.accent },
                    !selected && isToday && { borderColor: colors.accent, borderWidth: 1.5 },
                  ]}>
                  <Text
                    variant="callout"
                    color={selected ? colors.onAccent : isToday ? colors.accent : inMonth ? colors.text : colors.textTertiary}
                    style={(selected || isToday) && styles.bold}>
                    {fromDayKey(day).getDate()}
                  </Text>
                </View>
                {marked?.has(day) && !selected ? <View style={[styles.mark, { backgroundColor: colors.highlight }]} /> : null}
              </PressableScale>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.xs + 1,
    borderRadius: radius.pill,
    borderWidth: 1,
    marginBottom: space.md,
  },
  monthPill: { flex: 1, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', height: 44, justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  bold: { fontWeight: '700' },
  mark: { position: 'absolute', bottom: 2, width: 4, height: 4, borderRadius: 2 },
});
