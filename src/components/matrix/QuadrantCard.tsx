import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { QUADRANT_INFO, type Quadrant } from '@/domain/quadrants';
import type { Task } from '@/domain/tasks';
import { formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Checkbox } from '../ui/Checkbox';
import { Doodle } from '../ui/Doodle';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { QUADRANT_DOODLE } from './quadrantArt';

export interface QuadrantCardProps {
  quadrant: Quadrant;
  tasks: readonly Task[];
  /** Max tasks shown before "more". */
  limit: number;
  onOpen: () => void;
  onAdd: () => void;
  onTaskPress: (task: Task) => void;
  onToggle: (task: Task) => void;
  style?: StyleProp<ViewStyle>;
}

/** A pastel quadrant tile: doodle, count, its top tasks on white chips, and an add pill. */
export function QuadrantCard({ quadrant, tasks, limit, onOpen, onAdd, onTaskPress, onToggle, style }: QuadrantCardProps) {
  const { colors } = useTheme();
  const info = QUADRANT_INFO[quadrant];
  const tone = colors.quadrant[quadrant];
  const visible = tasks.slice(0, limit);
  const hidden = tasks.length - visible.length;
  const minutes = tasks.reduce((sum, t) => sum + (t.estimatedMinutes ?? 0), 0);

  return (
    <View style={[styles.card, { backgroundColor: tone.soft }, style]}>
      <PressableScale
        onPress={onOpen}
        activeScale={0.99}
        accessibilityRole="button"
        accessibilityLabel={`${info.code} ${info.label}, ${info.description}, ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`}
        accessibilityHint="Shows every task in this quadrant"
        style={styles.header}>
        <View style={styles.topRow}>
          <View style={[styles.count, { backgroundColor: colors.surface }]}>
            <Text variant="subhead" style={styles.countText}>
              {tasks.length}
            </Text>
          </View>
          <Doodle name={QUADRANT_DOODLE[quadrant]} size={46} />
        </View>
        <Text variant="title3" numberOfLines={1}>
          {info.label}
        </Text>
        <Text variant="caption" color={tone.fg} numberOfLines={2}>
          {info.description}
          {minutes > 0 ? ` · ${formatDuration(minutes)}` : ''}
        </Text>
      </PressableScale>

      <View style={styles.tasks}>
        {visible.length === 0 ? (
          <Text variant="footnote" tone="secondary" style={styles.empty}>
            {quadrant === 'do' ? 'Nothing urgent. Nice.' : 'No tasks here.'}
          </Text>
        ) : (
          visible.map((task) => (
            <View key={task.id} style={[styles.taskRow, { backgroundColor: colors.surface }]}>
              <Checkbox checked={false} size={20} onChange={() => onToggle(task)} label={`Complete ${task.title}`} />
              <PressableScale
                style={styles.taskTitle}
                activeScale={0.99}
                activeOpacity={0.6}
                onPress={() => onTaskPress(task)}
                accessibilityLabel={task.delegatedTo ? `${task.title}, waiting on ${task.delegatedTo}` : task.title}
                accessibilityHint="Move or edit this task">
                <Text variant="footnote" numberOfLines={2}>
                  {task.title}
                </Text>
                {task.delegatedTo ? (
                  <Text variant="caption" tone="secondary" numberOfLines={1}>
                    → {task.delegatedTo}
                  </Text>
                ) : null}
              </PressableScale>
            </View>
          ))
        )}
        {hidden > 0 ? (
          <PressableScale onPress={onOpen} accessibilityLabel={`Show ${hidden} more`}>
            <Text variant="caption" color={tone.fg} style={styles.more}>
              +{hidden} more
            </Text>
          </PressableScale>
        ) : null}
      </View>

      <PressableScale onPress={onAdd} style={[styles.add, { backgroundColor: colors.surface }]} accessibilityLabel={`Add task to ${info.label}`}>
        <Icon name="plus" size={15} color={colors.text} strokeWidth={2.2} />
        <Text variant="caption">Add</Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg + 2, padding: space.md, gap: space.sm + 2, minHeight: 236 },
  header: { gap: 2, paddingHorizontal: 2 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: space.xs },
  count: { minWidth: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  countText: { fontVariant: ['tabular-nums'] },
  tasks: { flexGrow: 1, gap: space.xs + 2 },
  taskRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, borderRadius: radius.sm + 2, padding: space.sm + 1 },
  taskTitle: { flex: 1, paddingTop: 1 },
  empty: { paddingVertical: space.sm, paddingHorizontal: 2 },
  more: { paddingLeft: space.xs },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 36, borderRadius: radius.pill },
});
