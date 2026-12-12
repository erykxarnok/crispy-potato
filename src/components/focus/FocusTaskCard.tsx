import { StyleSheet, View } from 'react-native';

import type { Task } from '@/domain/tasks';
import { formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { QuadrantBadge } from '../tasks/QuadrantBadge';
import { Checkbox } from '../ui/Checkbox';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface FocusTaskCardProps {
  task: Task | null;
  /** Total minutes already focused on this task. */
  focusedMinutes: number;
  onChoose: () => void;
  onToggleDone: (task: Task) => void;
}

export function FocusTaskCard({ task, focusedMinutes, onChoose, onToggleDone }: FocusTaskCardProps) {
  const { colors } = useTheme();
  const done = task?.completedAt != null;
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {task ? (
        <Checkbox checked={done} onChange={() => onToggleDone(task)} label={done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`} />
      ) : (
        <View style={[styles.placeholder, { backgroundColor: colors.surfaceMuted }]}>
          <Icon name="target" size={16} color={colors.textTertiary} />
        </View>
      )}
      <PressableScale
        style={styles.body}
        onPress={onChoose}
        activeScale={0.99}
        activeOpacity={0.6}
        accessibilityLabel={task ? `Focusing on ${task.title}. Change task` : 'No task selected. Choose a task'}>
        <Text variant="overline" tone="tertiary">
          {task ? 'Focusing on' : 'Task'}
        </Text>
        <Text variant="calloutStrong" numberOfLines={2} tone={task ? 'primary' : 'secondary'} style={done && styles.done}>
          {task ? task.title : 'Choose what to work on'}
        </Text>
        {task && (task.quadrant || focusedMinutes > 0 || task.estimatedMinutes) ? (
          <View style={styles.meta}>
            {task.quadrant ? <QuadrantBadge quadrant={task.quadrant} /> : null}
            {focusedMinutes > 0 || task.estimatedMinutes ? (
              <Text variant="caption" tone="tertiary">
                {formatDuration(focusedMinutes)} focused
                {task.estimatedMinutes ? ` of ${formatDuration(task.estimatedMinutes)}` : ''}
              </Text>
            ) : null}
          </View>
        ) : null}
      </PressableScale>
      <Icon name="chevronRight" size={18} color={colors.textTertiary} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  placeholder: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 4 },
  done: { textDecorationLine: 'line-through' },
});
