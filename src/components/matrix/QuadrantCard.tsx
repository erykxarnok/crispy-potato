import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { QUADRANT_INFO, type Quadrant } from '@/domain/quadrants';
import type { Task } from '@/domain/tasks';
import { formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Checkbox } from '../ui/Checkbox';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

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

export function QuadrantCard({ quadrant, tasks, limit, onOpen, onAdd, onTaskPress, onToggle, style }: QuadrantCardProps) {
  const { colors } = useTheme();
  const info = QUADRANT_INFO[quadrant];
  const tone = colors.quadrant[quadrant];
  const visible = tasks.slice(0, limit);
  const hidden = tasks.length - visible.length;
  const minutes = tasks.reduce((sum, t) => sum + (t.estimatedMinutes ?? 0), 0);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>
      <View style={[styles.accent, { backgroundColor: tone.fg }]} />
      <PressableScale
        onPress={onOpen}
        activeScale={0.99}
        accessibilityRole="button"
        accessibilityLabel={`${info.code} ${info.label}, ${info.description}, ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`}
        accessibilityHint="Shows every task in this quadrant"
        style={styles.header}>
        <View style={styles.headerTop}>
          <Text variant="caption" color={tone.fg} style={styles.code}>
            {info.code}
          </Text>
          <View style={[styles.count, { backgroundColor: tone.soft }]}>
            <Text variant="caption" color={tone.fg} style={styles.countText}>
              {tasks.length}
            </Text>
          </View>
        </View>
        <Text variant="title3" color={tone.fg} numberOfLines={1}>
          {info.label}
        </Text>
        <Text variant="caption" tone="tertiary" numberOfLines={1}>
          {info.description}
          {minutes > 0 ? ` · ${formatDuration(minutes)}` : ''}
        </Text>
      </PressableScale>

      <View style={styles.tasks}>
        {visible.length === 0 ? (
          <Text variant="footnote" tone="tertiary" style={styles.empty}>
            {quadrant === 'do' ? 'Nothing urgent. Nice.' : 'No tasks here.'}
          </Text>
        ) : (
          visible.map((task) => (
            <View key={task.id} style={styles.taskRow}>
              <Checkbox checked={false} size={20} color={tone.fg} onChange={() => onToggle(task)} label={`Complete ${task.title}`} />
              <PressableScale
                style={styles.taskTitle}
                activeScale={0.99}
                activeOpacity={0.6}
                onPress={() => onTaskPress(task)}
                accessibilityLabel={task.title}
                accessibilityHint="Move or edit this task">
                <Text variant="footnote" numberOfLines={2}>
                  {task.title}
                </Text>
              </PressableScale>
            </View>
          ))
        )}
        {hidden > 0 ? (
          <PressableScale onPress={onOpen} accessibilityLabel={`Show ${hidden} more`}>
            <Text variant="caption" tone="secondary" style={styles.more}>
              +{hidden} more
            </Text>
          </PressableScale>
        ) : null}
      </View>

      <PressableScale onPress={onAdd} style={[styles.add, { borderTopColor: colors.border }]} accessibilityLabel={`Add task to ${info.label}`}>
        <Icon name="plus" size={16} color={tone.fg} strokeWidth={2.2} />
        <Text variant="caption" color={tone.fg} style={styles.addText}>
          Add
        </Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', minHeight: 220 },
  accent: { height: 3 },
  header: { paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.sm, gap: 1 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontWeight: '700', letterSpacing: 0.6 },
  count: { minWidth: 22, height: 20, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  countText: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  tasks: { flexGrow: 1, paddingHorizontal: space.md, gap: space.sm + 2, paddingBottom: space.sm },
  taskRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  taskTitle: { flex: 1, paddingTop: 1 },
  empty: { paddingVertical: space.sm },
  more: { paddingLeft: 28 },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 38, borderTopWidth: StyleSheet.hairlineWidth },
  addText: { fontWeight: '600' },
});
