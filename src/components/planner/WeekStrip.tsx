import { StyleSheet, View } from 'react-native';

import { addDays, formatLongDate, fromDayKey, startOfWeek, weekdayShort, type DayKey } from '@/lib/dates';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface WeekStripProps {
  selected: DayKey;
  today: DayKey;
  weekStartsOn: 0 | 1;
  /** Days that have at least one block. */
  busy: ReadonlySet<DayKey>;
  onSelect: (day: DayKey) => void;
}

export function WeekStrip({ selected, today, weekStartsOn, busy, onSelect }: WeekStripProps) {
  const { colors } = useTheme();
  const start = startOfWeek(selected, weekStartsOn);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <View style={styles.row} accessibilityRole="tablist" accessibilityLabel="Week">
      {days.map((day) => {
        const isSelected = day === selected;
        const isToday = day === today;
        return (
          <PressableScale
            key={day}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${formatLongDate(day)}${isToday ? ', today' : ''}${busy.has(day) ? ', has time blocks' : ''}`}
            activeScale={0.92}
            onPress={() => {
              haptics.selection();
              onSelect(day);
            }}
            style={[styles.day, isSelected && { backgroundColor: colors.text }]}>
            <Text variant="caption" color={isSelected ? colors.background : isToday ? colors.accent : colors.textTertiary}>
              {weekdayShort(day)}
            </Text>
            <Text
              variant="calloutStrong"
              color={isSelected ? colors.background : isToday ? colors.accent : colors.text}
              style={styles.num}>
              {fromDayKey(day).getDate()}
            </Text>
            <View style={[styles.dot, { backgroundColor: busy.has(day) ? (isSelected ? colors.background : colors.accent) : 'transparent' }]} />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs },
  day: { flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.md, gap: 2 },
  num: { fontVariant: ['tabular-nums'] },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
