import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { addDays, formatLongDate, fromDayKey, startOfWeek, weekdayShort, type DayKey } from '@/lib/dates';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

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

/** A week of round date buttons; the selected day fills teal with a ring. */
export function WeekStrip({ selected, today, weekStartsOn, busy, onSelect }: WeekStripProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const size = width < 360 ? 34 : 40;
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
            activeScale={0.9}
            onPress={() => {
              haptics.selection();
              onSelect(day);
            }}
            style={styles.day}>
            <Text variant="caption" color={isToday ? colors.accent : colors.textTertiary}>
              {weekdayShort(day).charAt(0)}
            </Text>
            <View style={[styles.ring, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2, borderColor: isSelected ? colors.accent : 'transparent' }]}>
              <View
                style={[
                  styles.circle,
                  { width: size, height: size, borderRadius: size / 2, backgroundColor: isSelected ? colors.accent : colors.surface },
                ]}>
                <Text variant="callout" color={isSelected ? colors.onAccent : isToday ? colors.accent : colors.text} style={[styles.num, (isSelected || isToday) && styles.bold]}>
                  {fromDayKey(day).getDate()}
                </Text>
              </View>
            </View>
            <View style={[styles.dot, { backgroundColor: busy.has(day) ? colors.highlight : 'transparent' }]} />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: space.xs },
  ring: { borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center' },
  num: { fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '600' },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
