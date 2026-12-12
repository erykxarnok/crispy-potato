import { StyleSheet, View, Pressable } from 'react-native';

import type { BlockLayout, TimeBlock } from '@/domain/planner';
import { formatClock, formatClockRange, formatDuration, formatHourLabel } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export const PX_PER_MINUTE = 1.1;
const GUTTER = 56;
const MIN_BLOCK_HEIGHT = 26;

export interface TimelineBlock {
  block: TimeBlock;
  title: string;
  /** Pastel fill of the block. */
  soft: string;
  /** Accent for the small marker dot (quadrant ink or category colour). */
  color: string;
  done: boolean;
}

export interface TimelineProps {
  items: readonly TimelineBlock[];
  layout: ReadonlyMap<string, BlockLayout>;
  overlapping: ReadonlySet<string>;
  startMinute: number;
  endMinute: number;
  /** Minute of the now-line, or null when not viewing today. */
  nowMinute: number | null;
  onPressSlot: (minute: number) => void;
  onPressBlock: (block: TimeBlock) => void;
}

export function minuteToY(minute: number, startMinute: number): number {
  return (minute - startMinute) * PX_PER_MINUTE;
}

export function Timeline({ items, layout, overlapping, startMinute, endMinute, nowMinute, onPressSlot, onPressBlock }: TimelineProps) {
  const { colors } = useTheme();
  const height = (endMinute - startMinute) * PX_PER_MINUTE;
  const hours: number[] = [];
  for (let m = Math.ceil(startMinute / 60) * 60; m <= endMinute; m += 60) hours.push(m);
  const showNow = nowMinute !== null && nowMinute >= startMinute && nowMinute <= endMinute;

  return (
    <View style={{ height: height + 12 }}>
      {hours.map((m) => (
        <View key={m} style={[styles.hourRow, { top: minuteToY(m, startMinute) }]} pointerEvents="none">
          <Text variant="caption" tone="tertiary" style={styles.hourLabel}>
            {m < 1440 ? formatHourLabel(m / 60) : ''}
          </Text>
          <View style={[styles.hourLine, { backgroundColor: colors.border }]} />
        </View>
      ))}

      <Pressable
        style={[styles.area, { height }]}
        accessibilityRole="button"
        accessibilityLabel="Timeline. Tap an empty time to add a block."
        onPress={(e) => {
          const minute = startMinute + e.nativeEvent.locationY / PX_PER_MINUTE;
          onPressSlot(Math.max(startMinute, Math.min(endMinute - 15, Math.floor(minute / 15) * 15)));
        }}>
        {items.map(({ block, title, color, soft, done }) => {
          const pos = layout.get(block.id) ?? { column: 0, columns: 1 };
          const top = minuteToY(block.startMinute, startMinute);
          const blockHeight = Math.max(MIN_BLOCK_HEIGHT, (block.endMinute - block.startMinute) * PX_PER_MINUTE - 2);
          const compact = blockHeight < 46;
          const conflict = overlapping.has(block.id);
          return (
            <PressableScale
              key={block.id}
              activeScale={0.98}
              onPress={() => onPressBlock(block)}
              accessibilityLabel={`${title}, ${formatClockRange(block.startMinute, block.endMinute)}${conflict ? ', overlaps another block' : ''}${done ? ', completed' : ''}`}
              accessibilityHint="Edit this block"
              style={[
                styles.block,
                {
                  top,
                  height: blockHeight,
                  left: `${(pos.column / pos.columns) * 100}%`,
                  width: `${100 / pos.columns}%`,
                },
              ]}>
              <View
                style={[
                  styles.blockInner,
                  {
                    backgroundColor: soft,
                    borderColor: conflict ? colors.warning : 'transparent',
                    opacity: done ? 0.55 : 1,
                  },
                  compact && styles.blockCompact,
                ]}>
                <View style={styles.blockTitleRow}>
                  {conflict ? (
                    <Icon name="alert" size={13} color={colors.warning} strokeWidth={2} />
                  ) : (
                    <View style={[styles.marker, { backgroundColor: color }]} />
                  )}
                  <Text
                    variant={compact ? 'caption' : 'subhead'}
                    numberOfLines={compact ? 1 : 2}
                    style={[styles.blockTitle, done && styles.done]}>
                    {title}
                    {compact ? (
                      <Text variant="caption" tone="secondary">
                        {`  ${formatClock(block.startMinute)}`}
                      </Text>
                    ) : null}
                  </Text>
                </View>
                {!compact ? (
                  <Text variant="caption" tone="secondary" numberOfLines={1}>
                    {formatClockRange(block.startMinute, block.endMinute)} · {formatDuration(block.endMinute - block.startMinute)}
                  </Text>
                ) : null}
              </View>
            </PressableScale>
          );
        })}
      </Pressable>

      {showNow ? (
        <View style={[styles.now, { top: minuteToY(nowMinute, startMinute) - 5 }]} pointerEvents="none" accessibilityLabel={`Now, ${formatClock(nowMinute)}`}>
          <View style={[styles.nowPill, { backgroundColor: colors.accent }]}>
            <Text variant="caption" color={colors.onAccent} style={styles.nowText}>
              {formatClock(nowMinute)}
            </Text>
          </View>
          <View style={[styles.nowLine, { backgroundColor: colors.accent }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hourRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', height: 14, marginTop: -7 },
  hourLabel: { width: GUTTER - 8, textAlign: 'right', paddingRight: space.sm, fontVariant: ['tabular-nums'] },
  hourLine: { flex: 1, height: StyleSheet.hairlineWidth },
  area: { position: 'absolute', left: GUTTER, right: 0, top: 0 },
  block: { position: 'absolute', paddingHorizontal: 2 },
  blockInner: {
    flex: 1,
    borderRadius: radius.sm + 2,
    borderWidth: 1.5,
    paddingHorizontal: space.sm + 2,
    paddingVertical: 6,
    gap: 1,
    overflow: 'hidden',
  },
  blockCompact: { paddingVertical: 3, justifyContent: 'center' },
  blockTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  marker: { width: 7, height: 7, borderRadius: 4 },
  blockTitle: { flex: 1, fontWeight: '500' },
  done: { textDecorationLine: 'line-through' },
  now: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', height: 10 },
  nowPill: { width: GUTTER - 4, borderRadius: radius.pill, alignItems: 'center', paddingVertical: 1 },
  nowText: { fontSize: 10, lineHeight: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  nowLine: { flex: 1, height: 2 },
});
