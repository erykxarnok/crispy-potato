import { StyleSheet, View } from 'react-native';

import type { TimeBlock } from '@/domain/planner';
import { formatClock, formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { elevation, radius, space } from '@/theme/tokens';

import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface AgendaItem {
  block: TimeBlock;
  title: string;
  done: boolean;
}

/** Upcoming time blocks, each with its start time in a soft side panel. */
export function BlockAgenda({ items, minute, onPress }: { items: readonly AgendaItem[]; minute: number; onPress: (block: TimeBlock) => void }) {
  const { colors, scheme } = useTheme();
  return (
    <View style={styles.list}>
      {items.map(({ block, title, done }) => {
        const live = block.startMinute <= minute && minute < block.endMinute;
        return (
          <PressableScale
            key={block.id}
            onPress={() => onPress(block)}
            activeScale={0.985}
            activeOpacity={0.8}
            accessibilityLabel={`${title}, ${formatClock(block.startMinute)} to ${formatClock(block.endMinute)}${live ? ', happening now' : ''}`}
            style={[
              styles.card,
              { backgroundColor: colors.surface },
              scheme === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border } : elevation(colors, 1),
            ]}>
            <View style={[styles.time, { backgroundColor: live ? colors.pastel.sky.bg : colors.surfaceMuted }]}>
              <Text variant="calloutStrong" color={live ? colors.pastel.sky.ink : colors.text} style={styles.tabular}>
                {formatClock(block.startMinute)}
              </Text>
              <Text variant="caption" tone="secondary">
                {formatDuration(block.endMinute - block.startMinute)}
              </Text>
            </View>
            <Text variant="callout" tone={done ? 'tertiary' : 'primary'} numberOfLines={2} style={[styles.title, done && styles.done]}>
              {title}
            </Text>
            {live ? (
              <View style={[styles.now, { backgroundColor: colors.accent }]}>
                <Text variant="caption" color={colors.onAccent}>
                  Now
                </Text>
              </View>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm + 2 },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm + 2, paddingRight: space.lg, borderRadius: radius.lg - 2 },
  time: { width: 78, borderRadius: radius.md, paddingVertical: space.sm + 2, alignItems: 'center', gap: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  title: { flex: 1, fontWeight: '500' },
  done: { textDecorationLine: 'line-through', fontWeight: '400' },
  now: { borderRadius: radius.pill, paddingHorizontal: space.sm + 2, paddingVertical: 3 },
});
