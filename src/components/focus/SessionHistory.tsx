import { StyleSheet, View } from 'react-native';

import type { FocusSession } from '@/domain/analytics';
import { formatClock, formatDuration, formatRelativeDay, minuteOfDay, toDayKey, type DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Icon } from '../ui/Icon';
import { Text } from '../ui/Text';

/** Recent focus sessions, newest first. */
export function SessionHistory({ sessions, today }: { sessions: readonly FocusSession[]; today: DayKey }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {sessions.map((s, i) => {
        const minutes = Math.max(1, Math.round(s.actualSeconds / 60));
        const skipped = s.outcome === 'skipped';
        const day = toDayKey(s.endedAt);
        return (
          <View key={s.id} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
            <View style={[styles.icon, { backgroundColor: skipped ? colors.surfaceMuted : colors.accentSoft }]}>
              <Icon name={skipped ? 'skip' : 'check'} size={14} color={skipped ? colors.textTertiary : colors.accent} strokeWidth={2.2} />
            </View>
            <View style={styles.body}>
              <Text variant="callout" numberOfLines={1}>
                {s.taskTitle ?? 'Focus session'}
              </Text>
              <Text variant="caption" tone="tertiary">
                {day === today ? '' : `${formatRelativeDay(day, today)} · `}
                {formatClock(minuteOfDay(s.startedAt))}
                {skipped ? ' · ended early' : ''}
              </Text>
            </View>
            <Text variant="subhead" tone={skipped ? 'tertiary' : 'secondary'} style={styles.tabular}>
              {formatDuration(minutes)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  icon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});
