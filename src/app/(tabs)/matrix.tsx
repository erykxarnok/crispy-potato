import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { QuadrantCard } from '@/components/matrix/QuadrantCard';
import { TaskActionSheet } from '@/components/matrix/TaskActionSheet';
import { SortQuiz } from '@/components/matrix/SortQuiz';
import { TaskList } from '@/components/tasks/TaskList';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Sheet } from '@/components/ui/Sheet';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { QUADRANT_INFO, QUADRANTS, type Quadrant } from '@/domain/quadrants';
import { groupForMatrix, type Task } from '@/domain/tasks';
import { useDelegateSheet } from '@/hooks/useDelegateSheet';
import { useFocusLauncher } from '@/hooks/useFocusLauncher';
import { useLookup } from '@/hooks/useLookup';
import { confirmAction } from '@/lib/confirm';
import { attempt } from '@/state/actionErrors';
import { archiveTasks, moveTask, toggleTask } from '@/state/actions';
import { useToday } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useCategories, useTasks } from '@/state/queries';
import { useTimerStore } from '@/state/timerStore';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

export default function MatrixScreen() {
  const db = useDatabase();
  const router = useRouter();
  const today = useToday();
  const launchFocus = useFocusLauncher();
  const timerBusy = useTimerStore((s) => s.state.status !== 'idle');
  const { width } = useWindowDimensions();
  const singleColumn = width < 360;

  const tasksQuery = useTasks();
  const categories = useLookup(useCategories().data);
  // Each sheet keeps its last subject after closing, so its content holds still while it slides out.
  const [actionTask, setActionTask] = useState<Task | null>(null);
  const [actionOpen, setActionOpen] = useState(false);
  const [sheetQuadrant, setSheetQuadrant] = useState<Quadrant>('do');
  const [quadrantOpen, setQuadrantOpen] = useState(false);

  const groups = useMemo(() => groupForMatrix(tasksQuery.data ?? [], { today }), [tasksQuery.data, today]);
  const delegateFlow = useDelegateSheet(tasksQuery.data);

  const archive = (tasks: readonly Task[]) =>
    void attempt(tasks.length === 1 ? 'Could not archive task' : 'Could not archive tasks', () => archiveTasks(db, tasks.map((t) => t.id)));
  const letGoOfAll = async () => {
    const tasks = groups.byQuadrant.eliminate;
    const ok = await confirmAction({
      title: `Let go of ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}?`,
      message: 'They move to the archive. You can restore any of them later from Settings › Archive.',
      confirmLabel: 'Let go',
    });
    if (!ok) return;
    setQuadrantOpen(false);
    archive(tasks);
  };
  const addTo = (quadrant: Quadrant) => router.push({ pathname: '/task-editor', params: { quadrant } });
  const onToggle = (task: Task) => void attempt('Could not update task', () => toggleTask(db, task));
  const onMove = (task: Task, quadrant: Quadrant | null) => void attempt('Could not move task', () => moveTask(db, task.id, quadrant));
  const openActions = (task: Task) => {
    setActionTask(task);
    setActionOpen(true);
  };
  const openQuadrant = (quadrant: Quadrant) => {
    setSheetQuadrant(quadrant);
    setQuadrantOpen(true);
  };

  const card = (q: Quadrant) => (
    <QuadrantCard
      key={q}
      style={singleColumn ? undefined : styles.cell}
      quadrant={q}
      tasks={groups.byQuadrant[q]}
      limit={singleColumn ? 5 : 4}
      onOpen={() => openQuadrant(q)}
      onAdd={() => addTo(q)}
      onTaskPress={openActions}
      onToggle={onToggle}
    />
  );

  const doCount = groups.byQuadrant.do.length;
  const subtitle =
    groups.total === 0
      ? 'Decide what matters.'
      : doCount > 0
        ? `${doCount} to do first · ${groups.unsorted.length} unsorted`
        : `${groups.total} open · ${groups.unsorted.length} unsorted`;

  return (
    <Screen withTabBar>
      <ScreenHeader
        title="Matrix"
        subtitle={subtitle}
        right={<IconButton icon="plus" variant="pink" size={46} accessibilityLabel="New task" onPress={() => router.push('/task-editor')} />}
      />

      {tasksQuery.error ? (
        <ErrorState message={tasksQuery.error.message} />
      ) : !tasksQuery.data ? (
        <LoadingState />
      ) : (
        <>
          {groups.unsorted.length > 0 ? (
            <SortQuiz tasks={groups.unsorted} onSort={onMove} onTaskPress={openActions} />
          ) : null}

          {groups.total === 0 ? (
            <EmptyState
              doodle="lotus"
              title="Your matrix is empty"
              message="Add tasks to a quadrant to separate what is urgent from what is important."
              actionLabel="Add a task"
              onAction={() => router.push('/task-editor')}
            />
          ) : null}

          <View style={styles.matrix} accessibilityLabel="Eisenhower matrix">
            {singleColumn ? (
              QUADRANTS.map(card)
            ) : (
              <>
                <View style={styles.axisRow}>
                  <Axis label="Urgent" />
                  <Axis label="Not urgent" />
                </View>
                <Text variant="caption" tone="secondary" style={styles.rowLabel}>
                  Important
                </Text>
                <View style={styles.row}>
                  {card('do')}
                  {card('schedule')}
                </View>
                <Text variant="caption" tone="secondary" style={styles.rowLabel}>
                  Not important
                </Text>
                <View style={styles.row}>
                  {card('delegate')}
                  {card('eliminate')}
                </View>
              </>
            )}
          </View>
        </>
      )}

      <TaskActionSheet
        visible={actionOpen}
        task={actionTask}
        onClose={() => setActionOpen(false)}
        onMove={onMove}
        onToggle={onToggle}
        onEdit={(t) => router.push({ pathname: '/task-editor', params: { id: t.id } })}
        onFocus={(t) => void launchFocus(t.id)}
        timerBusy={timerBusy}
        onSchedule={(t) => router.push({ pathname: '/block-editor', params: { taskId: t.id, date: today } })}
        onDelegate={delegateFlow.open}
        onArchive={(t) => archive([t])}
      />
      {delegateFlow.sheet}

      <Sheet
        visible={quadrantOpen}
        onClose={() => setQuadrantOpen(false)}
        title={`${QUADRANT_INFO[sheetQuadrant].code} · ${QUADRANT_INFO[sheetQuadrant].label}`}
        subtitle={QUADRANT_INFO[sheetQuadrant].guidance}>
        {groups.byQuadrant[sheetQuadrant].length > 0 ? (
          <TaskList
            tasks={groups.byQuadrant[sheetQuadrant]}
            categories={categories}
            today={today}
            showQuadrant={false}
            onToggle={onToggle}
            onPress={(t) => {
              setQuadrantOpen(false);
              openActions(t);
            }}
          />
        ) : (
          <Text variant="footnote" tone="tertiary">
            No open tasks in this quadrant.
          </Text>
        )}
        {sheetQuadrant === 'eliminate' && groups.byQuadrant.eliminate.length > 0 ? (
          <Button label={`Let go of all ${groups.byQuadrant.eliminate.length}`} icon="archive" variant="outline" onPress={() => void letGoOfAll()} />
        ) : null}
        {sheetQuadrant === 'eliminate' ? (
          <Button
            label="Open archive"
            variant="ghost"
            trailingIcon="arrowRight"
            onPress={() => {
              setQuadrantOpen(false);
              router.push('/archive');
            }}
          />
        ) : null}
        <Button
          label={`Add to ${QUADRANT_INFO[sheetQuadrant].label}`}
          icon="plus"
          variant="soft"
          onPress={() => {
            setQuadrantOpen(false);
            addTo(sheetQuadrant);
          }}
        />
      </Sheet>
    </Screen>
  );
}

function Axis({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.axis, { borderColor: colors.borderStrong }]}>
      <Text variant="caption" tone="secondary">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  matrix: { gap: space.sm },
  axisRow: { flexDirection: 'row', gap: space.sm + 2 },
  axis: { flex: 1, height: 30, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: space.sm + 2 },
  cell: { flex: 1 },
  rowLabel: { marginTop: space.xs, paddingLeft: space.xs },
});
