import { StyleSheet, View } from 'react-native';

import type { Category } from '@/domain/categories';
import { QUADRANT_INFO, QUADRANTS } from '@/domain/quadrants';
import { TASK_SORT_LABELS, type DueFilter, type Priority, type TaskFilter, type TaskSort } from '@/domain/tasks';
import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { FormSection } from '../ui/FormSection';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';

const DUE_OPTIONS: { value: DueFilter; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Today' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'none', label: 'No date' },
];

const PRIORITY_OPTIONS: { value: Priority | 'any'; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 3, label: 'High' },
  { value: 2, label: 'Medium' },
  { value: 1, label: 'Low' },
  { value: 0, label: 'None' },
];

export function TaskFilterSheet({
  visible,
  onClose,
  filter,
  categories,
  onChange,
  onReset,
}: {
  visible: boolean;
  onClose: () => void;
  filter: TaskFilter;
  categories: readonly Category[];
  onChange: (patch: Partial<TaskFilter>) => void;
  onReset: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Filter tasks">
      <View style={styles.sections}>
        <FormSection label="Quadrant">
          <View style={styles.chips}>
            <Chip label="Any" selected={filter.quadrant === 'any'} onPress={() => onChange({ quadrant: 'any' })} />
            <Chip label="Unsorted" selected={filter.quadrant === 'unsorted'} onPress={() => onChange({ quadrant: 'unsorted' })} />
            {QUADRANTS.map((q) => (
              <Chip
                key={q}
                label={QUADRANT_INFO[q].label}
                dotColor={colors.quadrant[q].fg}
                selected={filter.quadrant === q}
                onPress={() => onChange({ quadrant: q })}
              />
            ))}
          </View>
        </FormSection>
        <FormSection label="Due">
          <View style={styles.chips}>
            {DUE_OPTIONS.map((o) => (
              <Chip key={o.value} label={o.label} selected={filter.due === o.value} onPress={() => onChange({ due: o.value })} />
            ))}
          </View>
        </FormSection>
        <FormSection label="Priority">
          <View style={styles.chips}>
            {PRIORITY_OPTIONS.map((o) => (
              <Chip key={String(o.value)} label={o.label} selected={filter.priority === o.value} onPress={() => onChange({ priority: o.value })} />
            ))}
          </View>
        </FormSection>
        <FormSection label="Category">
          <View style={styles.chips}>
            <Chip label="Any" selected={filter.categoryId === 'any'} onPress={() => onChange({ categoryId: 'any' })} />
            {categories.map((c) => (
              <Chip key={c.id} label={c.name} dotColor={c.color} selected={filter.categoryId === c.id} onPress={() => onChange({ categoryId: c.id })} />
            ))}
          </View>
        </FormSection>
        <View style={styles.footer}>
          <Button label="Reset" variant="secondary" onPress={onReset} style={styles.flex} />
          <Button label="Show tasks" onPress={onClose} style={styles.flex} />
        </View>
      </View>
    </Sheet>
  );
}

export function TaskSortSheet({ visible, onClose, sort, onChange }: { visible: boolean; onClose: () => void; sort: TaskSort; onChange: (s: TaskSort) => void }) {
  const { colors } = useTheme();
  const descriptions: Record<TaskSort, string> = {
    smart: 'Quadrant, priority and deadlines combined',
    due: 'Soonest first, grouped by day',
    priority: 'High priority first',
    created: 'Most recently added first',
    title: 'Alphabetical',
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Sort by">
      {(Object.keys(TASK_SORT_LABELS) as TaskSort[]).map((key) => {
        const selected = key === sort;
        return (
          <PressableScale
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={TASK_SORT_LABELS[key]}
            onPress={() => {
              onChange(key);
              onClose();
            }}
            style={[styles.option, { backgroundColor: selected ? colors.selected.bg : colors.surfaceMuted }]}>
            <View style={styles.flex}>
              <Text variant="calloutStrong" tone={selected ? 'accent' : 'primary'}>
                {TASK_SORT_LABELS[key]}
              </Text>
              <Text variant="footnote" tone="secondary">
                {descriptions[key]}
              </Text>
            </View>
            {selected ? <Icon name="check" size={18} color={colors.accent} strokeWidth={2.4} /> : null}
          </PressableScale>
        );
      })}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  footer: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: 14 },
});
