import { StyleSheet, View } from 'react-native';

import type { FocusSession } from '@/domain/analytics';
import { formatClock, formatDuration, formatRelativeDay, minuteOfDay, toDayKey, type DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { elevation, radius, space } from '@/theme/tokens';

import { Icon } from '../ui/Icon';
import { Text } from '../ui/Text';

/** Recent focus sessions, newest first. */
export function SessionHistory({ sessions, today }: { sessions: readonly FocusSession[]; today: DayKey }) {
  const { colors, scheme } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface },
        scheme === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border } : elevation(colors, 1),
      ]}>
      {sessions.map((s, i) => {
        const minutes = Math.max(1, Math.round(s.actualSeconds / 60));
        const skipped = s.outcome === 'skipped';
        const day = toDayKey(s.endedAt);
        return (
          <View key={s.id} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
            <View style={[styles.icon, { backgroundColor: skipped ? colors.surfaceMuted : colors.pastel.mint.bg }]}>
              <Icon name={skipped ? 'skip' : 'check'} size={15} color={skipped ? colors.textSecondary : colors.pastel.mint.ink} strokeWidth={2.2} />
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
  card: { borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md + 1 },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});
