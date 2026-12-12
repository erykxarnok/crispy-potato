import { StyleSheet, View } from 'react-native';

import type { Task } from '@/domain/tasks';
import { formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { elevation, radius, space } from '@/theme/tokens';

import { QuadrantBadge } from '../tasks/QuadrantBadge';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface FocusTaskCardProps {
  task: Task | null;
  /** Total minutes already focused on this task. */
  focusedMinutes: number;
  /** Completed focus sessions today. */
  pomodorosToday: number;
  onChoose: () => void;
  onToggleDone: (task: Task) => void;
}

/** What this session is for: the task title as the screen's headline, plus quick actions. */
export function FocusTaskCard({ task, focusedMinutes, pomodorosToday, onChoose, onToggleDone }: FocusTaskCardProps) {
  const { colors, scheme } = useTheme();
  const done = task?.completedAt != null;
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <PressableScale
          style={styles.body}
          onPress={onChoose}
          activeScale={0.99}
          activeOpacity={0.6}
          accessibilityLabel={task ? `Focusing on ${task.title}. Change task` : 'No task selected. Choose a task'}>
          <Text variant="title1" numberOfLines={2} style={done && styles.done}>
            {task ? task.title : 'Free focus'}
          </Text>
          <View style={styles.meta}>
            {task?.quadrant ? <QuadrantBadge quadrant={task.quadrant} /> : null}
            <Text variant="callout" tone="secondary">
              {!task
                ? 'Choose what to work on'
                : focusedMinutes > 0 || task.estimatedMinutes
                  ? `${formatDuration(focusedMinutes)} focused${task.estimatedMinutes ? ` of ${formatDuration(task.estimatedMinutes)}` : ''}`
                  : 'No focus time yet'}
            </Text>
          </View>
        </PressableScale>
        <View
          style={[styles.score, { backgroundColor: colors.surface }, scheme === 'light' && elevation(colors, 1)]}
          accessible
          accessibilityLabel={`${pomodorosToday} ${pomodorosToday === 1 ? 'pomodoro' : 'pomodoros'} today`}>
          <Icon name="focus" size={16} color={colors.highlight} strokeWidth={2.2} />
          <Text variant="calloutStrong" style={styles.tabular}>
            {pomodorosToday}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button label={task ? 'Change task' : 'Choose task'} icon="target" variant="outline" size="sm" onPress={onChoose} />
        {task ? (
          <Button
            label={done ? 'Not done' : 'Mark done'}
            icon="check"
            variant="outline"
            size="sm"
            onPress={() => onToggleDone(task)}
            accessibilityLabel={done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  body: { flex: 1, gap: space.xs + 2 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  score: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, borderRadius: radius.pill, paddingHorizontal: space.md + 2, height: 44, marginTop: 2 },
  tabular: { fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  done: { textDecorationLine: 'line-through' },
});
