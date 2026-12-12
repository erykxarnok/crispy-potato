import { StyleSheet, View } from 'react-native';

import type { TimeBlock } from '@/domain/planner';
import { formatClock, formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface AgendaItem {
  block: TimeBlock;
  title: string;
  done: boolean;
}

export function BlockAgenda({ items, minute, onPress }: { items: readonly AgendaItem[]; minute: number; onPress: (block: TimeBlock) => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {items.map(({ block, title, done }, i) => {
        const live = block.startMinute <= minute && minute < block.endMinute;
        return (
          <PressableScale
            key={block.id}
            onPress={() => onPress(block)}
            activeScale={0.99}
            activeOpacity={0.7}
            accessibilityLabel={`${title}, ${formatClock(block.startMinute)} to ${formatClock(block.endMinute)}${live ? ', happening now' : ''}`}>
            {i > 0 ? <View style={[styles.sep, { backgroundColor: colors.border }]} /> : null}
            <View style={styles.row}>
              <View style={styles.time}>
                <Text variant="subhead" tone={live ? 'accent' : 'primary'} style={styles.tabular}>
                  {formatClock(block.startMinute)}
                </Text>
                <Text variant="caption" tone="tertiary">
                  {formatDuration(block.endMinute - block.startMinute)}
                </Text>
              </View>
              <View style={[styles.rail, { backgroundColor: live ? colors.accent : colors.borderStrong }]} />
              <Text
                variant="callout"
                tone={done ? 'tertiary' : 'primary'}
                numberOfLines={2}
                style={[styles.title, done && styles.done]}>
                {title}
              </Text>
              {live ? (
                <View style={[styles.now, { backgroundColor: colors.accent }]}>
                  <Text variant="caption" color={colors.onAccent} style={styles.nowText}>
                    Now
                  </Text>
                </View>
              ) : null}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  time: { width: 70, gap: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  rail: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  title: { flex: 1 },
  done: { textDecorationLine: 'line-through' },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: space.lg },
  now: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  nowText: { fontWeight: '700' },
});
