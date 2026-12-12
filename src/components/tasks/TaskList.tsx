import { StyleSheet, View } from 'react-native';

import type { Category } from '@/domain/categories';
import type { Task } from '@/domain/tasks';
import type { DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { elevation, radius, space } from '@/theme/tokens';

import { TaskRow, type TaskRowProps } from './TaskRow';

export interface TaskListProps extends Pick<TaskRowProps, 'onToggle' | 'onPress' | 'onLongPress' | 'showQuadrant' | 'dense' | 'onFocus'> {
  tasks: readonly Task[];
  categories: ReadonlyMap<string, Category>;
  today: DayKey;
  ranked?: boolean;
  notes?: ReadonlyMap<string, string>;
}

/** Each task on its own rounded white card. */
export function TaskList({ tasks, categories, today, ranked, notes, ...rowProps }: TaskListProps) {
  const { colors, scheme } = useTheme();
  return (
    <View style={styles.list}>
      {tasks.map((task, i) => (
        <View
          key={task.id}
          style={[
            styles.card,
            { backgroundColor: colors.surface },
            scheme === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border } : elevation(colors, 1),
          ]}>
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
  list: { gap: space.sm + 2 },
  card: { borderRadius: radius.lg - 2 },
});
