import { StyleSheet, View } from 'react-native';

import type { Category } from '@/domain/categories';
import type { Task } from '@/domain/tasks';
import type { DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

import { TaskRow, type TaskRowProps } from './TaskRow';

export interface TaskListProps extends Pick<TaskRowProps, 'onToggle' | 'onPress' | 'onLongPress' | 'showQuadrant' | 'dense'> {
  tasks: readonly Task[];
  categories: ReadonlyMap<string, Category>;
  today: DayKey;
  ranked?: boolean;
  notes?: ReadonlyMap<string, string>;
}

/** Tasks grouped in an inset card with hairline separators. */
export function TaskList({ tasks, categories, today, ranked, notes, ...rowProps }: TaskListProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {tasks.map((task, i) => (
        <View key={task.id}>
          {i > 0 ? <View style={[styles.sep, { backgroundColor: colors.border }]} /> : null}
          <TaskRow
            task={task}
            category={task.categoryId ? categories.get(task.categoryId) : null}
            today={today}
            rank={ranked ? i + 1 : undefined}
            note={notes?.get(task.id)}
            {...rowProps}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 52 },
});
