import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QuickAdd } from '@/components/tasks/QuickAdd';
import { TaskFilterSheet, TaskSortSheet } from '@/components/tasks/TaskFilterSheet';
import { TaskRow } from '@/components/tasks/TaskRow';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { SCREEN_GUTTER } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { inputStyle } from '@/components/ui/TextField';
import { QUADRANT_INFO } from '@/domain/quadrants';
import { DUE_BUCKET_LABELS, groupByDue } from '@/domain/taskGroups';
import {
  countActiveFilters,
  filterTasks,
  PRIORITY_LABELS,
  sortTasks,
  TASK_SORT_LABELS,
  type StatusFilter,
  type Task,
  type TaskInput,
} from '@/domain/tasks';
import { useLookup } from '@/hooks/useLookup';
import { attempt } from '@/state/actionErrors';
import { addTask, toggleTask } from '@/state/actions';
import { useToday } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useBlocks, useCategories, useTasks } from '@/state/queries';
import { useTaskViewStore } from '@/state/taskViewStore';
import { useTheme } from '@/theme/theme';
import { elevation, radius, space, typography } from '@/theme/tokens';

type Row = { type: 'header'; key: string; label: string; count: number } | { type: 'task'; key: string; task: Task };

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'completed', label: 'Done' },
  { value: 'all', label: 'All' },
] as const;

export default function TasksScreen() {
  const db = useDatabase();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, scheme } = useTheme();
  const today = useToday();
  const { filter, sort, setFilter, resetFilters, setSort } = useTaskViewStore();
  const [sheet, setSheet] = useState<'filter' | 'sort' | null>(null);

  const tasksQuery = useTasks();
  const categoriesQuery = useCategories();
  const blocksQuery = useBlocks(today);
  const categories = useLookup(categoriesQuery.data);
  const allTasks = tasksQuery.data;

  const rows = useMemo<Row[]>(() => {
    if (!allTasks) return [];
    const scheduledToday = new Set((blocksQuery.data ?? []).map((b) => b.taskId).filter((id): id is string => id !== null));
    const sorted = sortTasks(filterTasks(allTasks, filter, today), sort, { today, scheduledToday });
    const groups =
      sort === 'due'
        ? groupByDue(sorted, today).map((g) => ({ key: g.bucket, label: DUE_BUCKET_LABELS[g.bucket], tasks: g.tasks }))
        : [{ key: 'all', label: '', tasks: sorted }];
    const out: Row[] = [];
    for (const g of groups) {
      if (g.label) out.push({ type: 'header', key: `h-${g.key}`, label: g.label, count: g.tasks.length });
      g.tasks.forEach((task) => out.push({ type: 'task', key: task.id, task }));
    }
    return out;
  }, [allTasks, blocksQuery.data, filter, sort, today]);

  const activeFilters = countActiveFilters(filter);
  const taskCount = rows.filter((r) => r.type === 'task').length;
  const openCount = allTasks?.filter((t) => t.completedAt === null).length ?? 0;

  const quickAddDefaults = (): Partial<TaskInput> => ({
    quadrant: filter.quadrant !== 'any' && filter.quadrant !== 'unsorted' ? filter.quadrant : null,
    categoryId: filter.categoryId !== 'any' ? filter.categoryId : null,
    priority: filter.priority !== 'any' ? filter.priority : 0,
    dueDate: filter.due === 'today' ? today : null,
  });

  const filterChips: { key: string; label: string; clear: () => void }[] = [];
  if (filter.quadrant !== 'any') {
    filterChips.push({
      key: 'q',
      label: filter.quadrant === 'unsorted' ? 'Unsorted' : QUADRANT_INFO[filter.quadrant].label,
      clear: () => setFilter({ quadrant: 'any' }),
    });
  }
  if (filter.due !== 'any') {
    const labels = { overdue: 'Overdue', today: 'Due today', upcoming: 'Upcoming', none: 'No date' } as const;
    filterChips.push({ key: 'd', label: labels[filter.due], clear: () => setFilter({ due: 'any' }) });
  }
  if (filter.priority !== 'any') {
    filterChips.push({ key: 'p', label: `${PRIORITY_LABELS[filter.priority]} priority`, clear: () => setFilter({ priority: 'any' }) });
  }
  if (filter.categoryId !== 'any') {
    filterChips.push({
      key: 'c',
      label: categories.get(filter.categoryId)?.name ?? 'Category',
      clear: () => setFilter({ categoryId: 'any' }),
    });
  }

  const header = (
    <View style={styles.headerBlock}>
      <ScreenHeader
        title="Tasks"
        subtitle={allTasks ? `${openCount} open` : undefined}
        right={
          <IconButton
            icon="plus"
            variant="pink"
            size={46}
            accessibilityLabel="New task"
            onPress={() => router.push({ pathname: '/task-editor', params: quickAddParams(quickAddDefaults()) })}
          />
        }
      />
      <View style={[styles.search, { backgroundColor: colors.surface }, scheme === 'light' && elevation(colors, 1)]}>
        <Icon name="search" size={19} color={colors.textSecondary} />
        <TextInput
          value={filter.search}
          onChangeText={(search) => setFilter({ search })}
          placeholder="Search tasks"
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accent}
          returnKeyType="search"
          accessibilityLabel="Search tasks"
          style={inputStyle(typography.callout, styles.searchInput, { color: colors.text })}
        />
        {filter.search ? (
          <PressableScale onPress={() => setFilter({ search: '' })} hitSlop={10} accessibilityLabel="Clear search">
            <Icon name="close" size={16} color={colors.textTertiary} />
          </PressableScale>
        ) : null}
      </View>
      <SegmentedControl
        accessibilityLabel="Task status"
        options={STATUS_OPTIONS}
        value={filter.status}
        onChange={(status) => setFilter({ status: status as StatusFilter })}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip
          label={activeFilters ? `Filters · ${activeFilters}` : 'Filter'}
          icon="filter"
          selected={activeFilters > 0}
          onPress={() => setSheet('filter')}
        />
        <Chip label={TASK_SORT_LABELS[sort]} icon="sort" onPress={() => setSheet('sort')} accessibilityLabel={`Sort: ${TASK_SORT_LABELS[sort]}`} />
        {filterChips.map((c) => (
          <Chip key={c.key} label={`${c.label}  ✕`} onPress={c.clear} accessibilityLabel={`Remove filter ${c.label}`} />
        ))}
      </ScrollView>
      {filter.status === 'active' || filter.status === 'all' ? (
        <QuickAdd
          placeholder="Add a task"
          onSubmit={async (title) => {
            await addTask(db, { ...quickAddDefaults(), title });
          }}
        />
      ) : null}
    </View>
  );

  const empty = tasksQuery.error ? (
    <ErrorState message={tasksQuery.error.message} />
  ) : !allTasks ? (
    <LoadingState />
  ) : allTasks.length === 0 ? (
    <EmptyState doodle="plane" title="No tasks yet" message="Capture everything on your mind. You can prioritize it in the matrix afterwards." />
  ) : filter.status === 'waiting' && !activeFilters && !filter.search ? (
    <EmptyState
      doodle="plane"
      title="Nothing delegated"
      message="Hand off urgent tasks that don’t need you: open a task and choose Delegate. They wait here until you follow up."
    />
  ) : (
    <EmptyState
      doodle="stones"
      title="Nothing matches"
      message={filter.status === 'completed' ? 'No completed tasks match these filters.' : 'Try a different search or clear your filters.'}
      actionLabel={activeFilters || filter.search ? undefined : 'Add task'}
      onAction={() => router.push('/task-editor')}
    />
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          taskCount > 0 ? (
            <Text variant="caption" tone="tertiary" align="center" style={styles.footer}>
              {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
            </Text>
          ) : undefined
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) =>
          item.type === 'header' ? (
            <View style={styles.groupHeader}>
              <Text variant="calloutStrong" tone={item.key === 'h-overdue' ? 'danger' : 'primary'}>
                {item.label}
              </Text>
              <View style={[styles.countPill, { backgroundColor: item.key === 'h-overdue' ? colors.dangerSoft : colors.surface }]}>
                <Text variant="caption" tone={item.key === 'h-overdue' ? 'danger' : 'secondary'}>
                  {item.count}
                </Text>
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.rowCard,
                { backgroundColor: colors.surface },
                scheme === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border } : elevation(colors, 1),
              ]}>
              <TaskRow
                task={item.task}
                category={item.task.categoryId ? categories.get(item.task.categoryId) : null}
                today={today}
                onToggle={(t) => void attempt('Could not update task', () => toggleTask(db, t))}
                onPress={(t) => router.push({ pathname: '/task-editor', params: { id: t.id } })}
              />
            </View>
          )
        }
      />
      <TaskFilterSheet
        visible={sheet === 'filter'}
        onClose={() => setSheet(null)}
        filter={filter}
        categories={categoriesQuery.data ?? []}
        onChange={setFilter}
        onReset={resetFilters}
      />
      <TaskSortSheet visible={sheet === 'sort'} onClose={() => setSheet(null)} sort={sort} onChange={setSort} />
    </View>
  );
}

function quickAddParams(d: Partial<TaskInput>): Record<string, string> {
  const params: Record<string, string> = {};
  if (d.quadrant) params.quadrant = d.quadrant;
  if (d.categoryId) params.categoryId = d.categoryId;
  if (d.dueDate) params.dueDate = d.dueDate;
  return params;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { paddingHorizontal: SCREEN_GUTTER, paddingBottom: space.xxxl },
  headerBlock: { gap: space.lg, marginBottom: space.md },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2, borderRadius: radius.pill, paddingHorizontal: space.lg + 2, height: 52 },
  searchInput: { flex: 1, paddingVertical: 0 },
  chips: { gap: space.sm, paddingRight: space.lg },
  groupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xs, paddingTop: space.lg, paddingBottom: space.sm + 2 },
  countPill: { borderRadius: radius.pill, minWidth: 28, paddingHorizontal: space.sm, paddingVertical: 3, alignItems: 'center' },
  rowCard: { borderRadius: radius.lg - 2, marginBottom: space.sm + 2 },
  footer: { paddingTop: space.lg },
});
