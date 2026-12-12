import { StyleSheet, View } from 'react-native';

import type { TimeBlock } from '@/domain/planner';
import { formatClockRange, formatDuration, fromDayKey, weekdayShort, type DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface NextBlockCardProps {
  label: string;
  date: DayKey;
  block: TimeBlock;
  title: string;
  live: boolean;
  /** Present when the block can be focused on right now (today). */
  onFocus?: () => void;
  /** What the timer is doing: a running session is never replaced, so the shortcut only opens it. */
  timer?: 'idle' | 'this-task' | 'other-task';
  onOpen: () => void;
}

const FOCUS_LABEL = { idle: 'Start focus', 'this-task': 'Focusing now', 'other-task': 'Open timer' } as const;

/** The next (or first) block of the day with its date, time and a focus shortcut. */
export function NextBlockCard({ label, date, block, title, live, onFocus, timer = 'idle', onOpen }: NextBlockCardProps) {
  const { colors } = useTheme();
  const lavender = colors.pastel.lavender;
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text variant="bodyStrong">{live ? 'Happening now' : label}</Text>
        {live ? <View style={[styles.liveDot, { backgroundColor: colors.highlight }]} /> : null}
      </View>
      <PressableScale
        onPress={onOpen}
        activeScale={0.99}
        activeOpacity={0.8}
        accessibilityLabel={`${title}, ${formatClockRange(block.startMinute, block.endMinute)}`}
        accessibilityHint="Edit this block"
        style={[styles.inner, { backgroundColor: colors.surfaceMuted }]}>
        <View style={[styles.date, { backgroundColor: colors.surface }]}>
          <Text variant="title2" style={styles.tabular}>
            {fromDayKey(date).getDate()}
          </Text>
          <Text variant="caption" tone="secondary">
            {weekdayShort(date)}
          </Text>
        </View>
        <View style={[styles.rule, { backgroundColor: colors.border }]} />
        <View style={styles.body}>
          <Text variant="caption" tone="secondary" style={styles.tabular}>
            {formatClockRange(block.startMinute, block.endMinute)}
          </Text>
          <Text variant="calloutStrong" numberOfLines={2}>
            {title}
          </Text>
          {onFocus ? (
            <PressableScale
              onPress={onFocus}
              activeScale={0.95}
              accessibilityLabel={timer === 'idle' ? `Focus on ${title}` : FOCUS_LABEL[timer]}
              accessibilityHint={timer === 'idle' ? undefined : 'Opens the focus timer'}
              style={[styles.pill, { backgroundColor: lavender.bg }]}>
              <Text variant="caption" color={lavender.ink} numberOfLines={1} style={styles.pillText}>
                {FOCUS_LABEL[timer]}
              </Text>
              <View style={[styles.play, { borderColor: lavender.ink }]}>
                <Icon name="play" size={10} color={lavender.ink} />
              </View>
            </PressableScale>
          ) : (
            <View style={[styles.pill, styles.pillPlain, { backgroundColor: lavender.bg }]}>
              <Text variant="caption" color={lavender.ink}>
                {formatDuration(block.endMinute - block.startMinute)}
              </Text>
            </View>
          )}
        </View>
      </PressableScale>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, padding: space.md + 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.xs, minHeight: 24 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  inner: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg - 4, padding: space.sm + 2 },
  date: { width: 62, borderRadius: radius.md, alignItems: 'center', paddingVertical: space.sm + 2 },
  tabular: { fontVariant: ['tabular-nums'] },
  rule: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  body: { flex: 1, gap: 3 },
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.sm, borderRadius: radius.pill, paddingLeft: space.md, paddingRight: space.xs, paddingVertical: 4, marginTop: 3, minHeight: 30 },
  pillPlain: { paddingRight: space.md },
  pillText: { flexShrink: 1 },
  play: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingLeft: 1 },
});
