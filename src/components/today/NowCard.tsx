import { StyleSheet, View } from 'react-native';

import type { Task } from '@/domain/tasks';
import { PHASE_LABELS, formatCountdown, getDisplaySeconds, type TimerState } from '@/domain/timer';
import type { NowSuggestion } from '@/domain/today';
import { useTicker } from '@/hooks/useTicker';
import { formatClockRange, formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { QuadrantBadge } from '../tasks/QuadrantBadge';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Text } from '../ui/Text';

export interface NowCardProps {
  suggestion: NowSuggestion;
  onStartFocus: (taskId: string | null) => void;
  onOpenFocus: () => void;
  onCompleteTask: (task: Task) => void;
  onAddTask: () => void;
  onPlanDay: () => void;
}

/** Answers "what should I work on right now?" */
export function NowCard({ suggestion, onStartFocus, onOpenFocus, onCompleteTask, onAddTask, onPlanDay }: NowCardProps) {
  const { colors } = useTheme();

  if (suggestion.kind === 'empty') {
    return (
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text variant="overline" tone="tertiary">
          Right now
        </Text>
        <Text variant="title2">Your slate is clear.</Text>
        <Text variant="callout" tone="secondary">
          Capture what is on your mind, then decide what matters first.
        </Text>
        <View style={styles.actions}>
          <Button label="Add a task" icon="plus" onPress={onAddTask} style={styles.flex} />
          <Button label="Plan day" variant="secondary" onPress={onPlanDay} style={styles.flex} />
        </View>
      </View>
    );
  }

  if (suggestion.kind === 'session') {
    const { timer, task } = suggestion;
    const running = timer.status === 'running';
    return (
      <View style={[styles.card, styles.hero, { backgroundColor: colors.accentSoft, borderColor: colors.accentSoft }]}>
        <View style={styles.eyebrowRow}>
          <View style={[styles.liveDot, { backgroundColor: running ? colors.accent : colors.textTertiary }]} />
          <Text variant="overline" tone="accent">
            {running ? `${PHASE_LABELS[timer.phase]} in progress` : `${PHASE_LABELS[timer.phase]} paused`}
          </Text>
        </View>
        <Text variant="title2" numberOfLines={2}>
          {task?.title ?? (timer.phase === 'focus' ? 'Free focus' : 'Take a breather')}
        </Text>
        <SessionCountdown timer={timer} />
        <Button label="Open focus" icon="focus" onPress={onOpenFocus} />
      </View>
    );
  }

  const isBlock = suggestion.kind === 'block';
  const task = suggestion.task;
  const title = isBlock ? suggestion.title : suggestion.task.title;
  return (
    <View style={[styles.card, styles.hero, { backgroundColor: colors.accentSoft, borderColor: colors.accentSoft }]}>
      <Text variant="overline" tone="accent">
        {isBlock ? 'Now · scheduled' : 'Do this first'}
      </Text>
      <Text variant="title2" numberOfLines={3}>
        {title}
      </Text>
      <View style={styles.metaRow}>
        {isBlock ? (
          <View style={styles.meta}>
            <Icon name="clock" size={14} color={colors.textSecondary} />
            <Text variant="footnote" tone="secondary">
              {formatClockRange(suggestion.block.startMinute, suggestion.block.endMinute)}
            </Text>
          </View>
        ) : null}
        {task?.estimatedMinutes ? (
          <View style={styles.meta}>
            <Icon name="hourglass" size={14} color={colors.textSecondary} />
            <Text variant="footnote" tone="secondary">
              {formatDuration(task.estimatedMinutes)}
            </Text>
          </View>
        ) : null}
        {task?.quadrant ? <QuadrantBadge quadrant={task.quadrant} variant="full" /> : null}
      </View>
      <View style={styles.actions}>
        <Button label="Start focus" icon="play" onPress={() => onStartFocus(task?.id ?? null)} style={styles.flex} />
        {task ? (
          <Button label="Done" icon="check" variant="secondary" onPress={() => onCompleteTask(task)} accessibilityHint={`Marks ${task.title} as done`} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, gap: space.md },
  hero: {},
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  flex: { flex: 1 },
});

/** Live countdown with its own display tick (the app clock only ticks every 30 seconds). */
function SessionCountdown({ timer }: { timer: TimerState }) {
  const now = useTicker(timer.status === 'running', 1000);
  return (
    <Text variant="metric" tone="primary" accessibilityRole="timer">
      {formatCountdown(getDisplaySeconds(timer, now))}
    </Text>
  );
}
