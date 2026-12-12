import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { matchesSearch, rankTasks, type Task } from '@/domain/tasks';
import type { DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { QuadrantBadge } from '../tasks/QuadrantBadge';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { TextField } from '../ui/TextField';

export interface TaskPickerSheetProps {
  visible: boolean;
  tasks: readonly Task[];
  today: DayKey;
  selectedId: string | null;
  title?: string;
  allowNone?: boolean;
  onSelect: (task: Task | null) => void;
  onClose: () => void;
}

/** Searchable list of open tasks, best candidates first. */
export function TaskPickerSheet({ visible, tasks, today, selectedId, title = 'Choose a task', allowNone = true, onSelect, onClose }: TaskPickerSheetProps) {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const options = rankTasks(tasks, { today }).filter((t) => matchesSearch(t, query)).slice(0, 50);

  const pick = (task: Task | null) => {
    onSelect(task);
    setQuery('');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <TextField value={query} onChangeText={setQuery} placeholder="Search open tasks" accessibilityLabel="Search open tasks" />
      {allowNone ? (
        <PressableScale onPress={() => pick(null)} style={[styles.option, { backgroundColor: selectedId === null ? colors.selected.bg : colors.surfaceMuted }]} accessibilityLabel="No task">
          <Text variant="callout" tone="secondary" style={styles.flex}>
            No task
          </Text>
          {selectedId === null ? <Icon name="check" size={18} color={colors.accent} strokeWidth={2.4} /> : null}
        </PressableScale>
      ) : null}
      {options.length === 0 ? (
        <Text variant="footnote" tone="tertiary" style={styles.empty}>
          {tasks.length === 0 ? 'No open tasks yet.' : 'No tasks match your search.'}
        </Text>
      ) : (
        options.map((task) => {
          const selected = task.id === selectedId;
          return (
            <PressableScale
              key={task.id}
              onPress={() => pick(task)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={task.title}
              style={[styles.option, { backgroundColor: selected ? colors.selected.bg : colors.surfaceMuted }]}>
              <View style={styles.flex}>
                <Text variant="callout" numberOfLines={2}>
                  {task.title}
                </Text>
              </View>
              {task.quadrant ? <QuadrantBadge quadrant={task.quadrant} /> : null}
              {selected ? <Icon name="check" size={18} color={colors.accent} strokeWidth={2.4} /> : null}
            </PressableScale>
          );
        })
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md + 2, borderRadius: radius.md },
  flex: { flex: 1 },
  empty: { paddingVertical: space.md },
});
