import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Category } from '@/domain/categories';
import { delegationLabel, isOverdue, needsFollowUp, type Task } from '@/domain/tasks';
import { formatClock, formatDuration, formatRelativeDay, parseTime, type DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Checkbox } from '../ui/Checkbox';
import { Icon } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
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
  /** Shows a round play button that starts a focus session on the task. */
  onFocus?: (task: Task) => void;
}

const RANK_PASTELS = ['pink', 'lavender', 'sky'] as const;

export function TaskRow({ task, category, today, onToggle, onPress, onLongPress, showQuadrant = true, rank, note, dense, onFocus }: TaskRowProps) {
  const { colors } = useTheme();
  const done = task.completedAt !== null;
  const overdue = isOverdue(task, today);
  const time = parseTime(task.dueTime);
  const priorityColor = task.priority === 3 ? colors.danger : task.priority === 2 ? colors.warning : colors.textTertiary;

  const meta: { key: string; node: ReactNode }[] = [];
  if (showQuadrant && task.quadrant) {
    meta.push({ key: 'quadrant', node: <QuadrantBadge quadrant={task.quadrant} /> });
  }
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

  const handOff = delegationLabel(task, today, formatRelativeDay);
  const followUpDue = needsFollowUp(task, today);
  const a11y = [task.title, done ? 'completed' : null, overdue ? 'overdue' : null, handOff].filter(Boolean).join(', ');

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
      <View style={styles.check}>
        <Checkbox checked={done} onChange={() => onToggle(task)} label={`Mark ${task.title} as ${done ? 'not done' : 'done'}`} />
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          {rank !== undefined ? (
            <View
              style={[styles.rank, { backgroundColor: colors.pastel[RANK_PASTELS[(rank - 1) % RANK_PASTELS.length]].bg }]}
              accessibilityLabel={`Priority ${rank}`}>
              <Text variant="caption" color={colors.pastel[RANK_PASTELS[(rank - 1) % RANK_PASTELS.length]].ink} style={styles.rankText}>
                {rank}
              </Text>
            </View>
          ) : null}
          <Text
            variant="callout"
            tone={done ? 'tertiary' : 'primary'}
            numberOfLines={2}
            style={[styles.title, done && styles.doneTitle]}>
            {task.title}
          </Text>
        </View>
        {note ? (
          <Text variant="caption" tone="accent">
            {note}
          </Text>
        ) : null}
        {handOff && !done ? (
          <View style={styles.metaItem}>
            <Icon name="send" size={13} color={followUpDue ? colors.warning : colors.textSecondary} />
            <Text variant="caption" color={followUpDue ? colors.warning : colors.textSecondary} numberOfLines={1} style={styles.handOff}>
              {handOff}
            </Text>
          </View>
        ) : null}
        {meta.length > 0 && !done ? <View style={styles.meta}>{meta.map((m) => <View key={m.key}>{m.node}</View>)}</View> : null}
      </View>
      {onFocus && !done ? (
        <IconButton
          icon="playLine"
          variant="outline"
          size={36}
          iconSize={16}
          accessibilityLabel={`Focus on ${task.title}`}
          onPress={() => onFocus(task)}
        />
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md + 2, paddingHorizontal: space.lg },
  dense: { paddingVertical: space.sm + 4 },
  check: { alignSelf: 'flex-start' },
  body: { flex: 1, gap: space.xs + 1 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  title: { flex: 1, fontWeight: '500' },
  doneTitle: { textDecorationLine: 'line-through', fontWeight: '400' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.xs },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  handOff: { flexShrink: 1 },
  rank: { width: 22, height: 22, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginTop: -1 },
  rankText: { fontWeight: '600' },
});
