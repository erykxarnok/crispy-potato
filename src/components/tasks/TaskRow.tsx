import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Category } from '@/domain/categories';
import { isOverdue, type Task } from '@/domain/tasks';
import { formatClock, formatDuration, formatRelativeDay, parseTime, type DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Checkbox } from '../ui/Checkbox';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { QuadrantBadge } from './QuadrantBadge';

export interface TaskRowProps {
  task: Task;
  category?: Category | null;
  today: DayKey;
  onToggle: (task: Task) => void;
  onPress?: (task: Task) => void;
  onLongPress?: (task: Task) => void;
  showQuadrant?: boolean;
  /** Rank number shown instead of nothing (Top priorities). */
  rank?: number;
  /** Extra line under the title (e.g. a time block). */
  note?: string;
  dense?: boolean;
}

export function TaskRow({ task, category, today, onToggle, onPress, onLongPress, showQuadrant = true, rank, note, dense }: TaskRowProps) {
  const { colors } = useTheme();
  const done = task.completedAt !== null;
  const overdue = isOverdue(task, today);
  const time = parseTime(task.dueTime);
  const priorityColor = task.priority === 3 ? colors.danger : task.priority === 2 ? colors.warning : colors.textTertiary;

  const meta: { key: string; node: ReactNode }[] = [];
  if (task.dueDate) {
    const label = `${overdue ? 'Overdue · ' : ''}${formatRelativeDay(task.dueDate, today)}${time !== null ? ` · ${formatClock(time)}` : ''}`;
    meta.push({
      key: 'due',
      node: (
        <View style={styles.metaItem}>
          <Icon name="calendar" size={13} color={overdue ? colors.danger : colors.textTertiary} />
          <Text variant="caption" tone={overdue ? 'danger' : 'tertiary'}>
            {label}
          </Text>
        </View>
      ),
    });
  }
  if (task.estimatedMinutes) {
    meta.push({
      key: 'est',
      node: (
        <View style={styles.metaItem}>
          <Icon name="clock" size={13} color={colors.textTertiary} />
          <Text variant="caption" tone="tertiary">
            {formatDuration(task.estimatedMinutes)}
          </Text>
        </View>
      ),
    });
  }
  if (category) {
    meta.push({
      key: 'cat',
      node: (
        <View style={styles.metaItem}>
          <View style={[styles.dot, { backgroundColor: category.color }]} />
          <Text variant="caption" tone="tertiary">
            {category.name}
          </Text>
        </View>
      ),
    });
  }
  if (task.priority > 0) {
    meta.push({
      key: 'prio',
      node: (
        <View style={styles.metaItem}>
          <Icon name="flag" size={13} color={priorityColor} strokeWidth={2} />
          <Text variant="caption" color={priorityColor}>
            {['', 'Low', 'Medium', 'High'][task.priority]}
          </Text>
        </View>
      ),
    });
  }

  const a11y = [task.title, done ? 'completed' : null, overdue ? 'overdue' : null].filter(Boolean).join(', ');

  return (
    <PressableScale
      onPress={onPress ? () => onPress(task) : undefined}
      onLongPress={onLongPress ? () => onLongPress(task) : undefined}
      disabled={!onPress && !onLongPress}
      activeScale={0.985}
      activeOpacity={0.7}
      accessibilityLabel={a11y}
      accessibilityHint={onPress ? 'Opens the task' : undefined}
      style={[styles.row, dense && styles.dense]}>
      {rank !== undefined ? (
        <View style={[styles.rank, { backgroundColor: rank === 1 ? colors.accent : colors.surfaceMuted }]}>
          <Text variant="caption" color={rank === 1 ? colors.onAccent : colors.textSecondary} style={styles.rankText}>
            {rank}
          </Text>
        </View>
      ) : null}
      <View style={styles.check}>
        <Checkbox checked={done} onChange={() => onToggle(task)} label={`Mark ${task.title} as ${done ? 'not done' : 'done'}`} />
      </View>
      <View style={styles.body}>
        <Text
          variant="callout"
          tone={done ? 'tertiary' : 'primary'}
          numberOfLines={2}
          style={done ? styles.doneTitle : undefined}>
          {task.title}
        </Text>
        {note ? (
          <Text variant="caption" tone="accent">
            {note}
          </Text>
        ) : null}
        {meta.length > 0 && !done ? <View style={styles.meta}>{meta.map((m) => <View key={m.key}>{m.node}</View>)}</View> : null}
      </View>
      {showQuadrant && task.quadrant && !done ? <QuadrantBadge quadrant={task.quadrant} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  dense: { paddingVertical: space.sm + 2 },
  check: { paddingTop: 0 },
  body: { flex: 1, gap: space.xs },
  doneTitle: { textDecorationLine: 'line-through' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.xxs },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  rank: { width: 22, height: 22, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  rankText: { fontWeight: '700' },
});
