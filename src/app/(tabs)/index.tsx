import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { BlockAgenda } from '@/components/today/BlockAgenda';
import { NowCard } from '@/components/today/NowCard';
import { ProgressCard } from '@/components/today/ProgressCard';
import { QuickAdd } from '@/components/tasks/QuickAdd';
import { TaskList } from '@/components/tasks/TaskList';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { Wordmark } from '@/components/ui/Wordmark';
import { focusMinutesOf, pomodorosOf } from '@/domain/analytics';
import { upcomingBlocks } from '@/domain/planner';
import { selectTodayTasks, topPriorities, type Task } from '@/domain/tasks';
import { blockTitle, pickNow } from '@/domain/today';
import { useFocusLauncher } from '@/hooks/useFocusLauncher';
import { useLookup } from '@/hooks/useLookup';
import { endOfDayMs, formatClockRange, formatLongDate, greetingFor, minuteOfDay, startOfDayMs } from '@/lib/dates';
import { addTask, toggleTask } from '@/state/actions';
import { useClock } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useBlocks, useCategories, useSessionsBetween, useTasks } from '@/state/queries';
import { useTimerStore } from '@/state/timerStore';
import { space } from '@/theme/tokens';

export default function TodayScreen() {
  const db = useDatabase();
  const router = useRouter();
  const launchFocus = useFocusLauncher();
  const { now, today } = useClock();
  const timer = useTimerStore((s) => s.state);

  const tasksQuery = useTasks();
  const categoriesQuery = useCategories();
  const blocksQuery = useBlocks(today);
  const sessionsQuery = useSessionsBetween(startOfDayMs(today), endOfDayMs(today));

  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const blocks = useMemo(() => blocksQuery.data ?? [], [blocksQuery.data]);
  const categories = useLookup(categoriesQuery.data);
  const taskMap = useLookup(tasks);
  const minute = minuteOfDay(now);

  const model = useMemo(() => {
    const scheduled = new Set(blocks.map((b) => b.taskId).filter((id): id is string => id !== null));
    const selection = selectTodayTasks(tasks, today, scheduled);
    const top = topPriorities(tasks, { today, scheduledToday: scheduled });
    const topIds = new Set(top.map((t) => t.id));
    const blockNotes = new Map<string, string>();
    for (const b of blocks) {
      if (b.taskId && !blockNotes.has(b.taskId)) blockNotes.set(b.taskId, formatClockRange(b.startMinute, b.endMinute));
    }
    return {
      selection,
      top,
      rest: selection.open.filter((t) => !topIds.has(t.id)),
      blockNotes,
      agenda: upcomingBlocks(blocks, minute)
        .slice(0, 4)
        .map((block) => {
          const task = block.taskId ? taskMap.get(block.taskId) : undefined;
          return { block, title: blockTitle(block, taskMap), done: !!task?.completedAt };
        }),
    };
  }, [tasks, blocks, today, minute, taskMap]);

  const suggestion = useMemo(() => pickNow({ timer, blocks, tasks, today, minute }), [timer, blocks, tasks, today, minute]);

  const sessions = sessionsQuery.data ?? [];
  const onToggle = (task: Task) => void toggleTask(db, task);
  const openTask = (task: Task) => router.push({ pathname: '/task-editor', params: { id: task.id } });
  const error = tasksQuery.error ?? blocksQuery.error;

  return (
    <Screen withTabBar>
      <View style={styles.topBar}>
        <Wordmark size={20} />
        <View style={styles.topActions}>
          <IconButton icon="chart" accessibilityLabel="Analytics" onPress={() => router.push('/analytics')} />
          <IconButton icon="settings" accessibilityLabel="Settings" onPress={() => router.push('/settings')} />
        </View>
      </View>

      <View style={styles.greeting}>
        <Text variant="display" accessibilityRole="header">
          {greetingFor(new Date(now).getHours())}
        </Text>
        <Text variant="callout" tone="secondary">
          {formatLongDate(today)}
        </Text>
      </View>

      {error ? (
        <ErrorState message={error.message} />
      ) : tasksQuery.loading && !tasksQuery.data ? (
        <LoadingState />
      ) : (
        <>
          <NowCard
            suggestion={suggestion}
            now={now}
            onStartFocus={(taskId) => void launchFocus(taskId)}
            onOpenFocus={() => router.navigate('/focus')}
            onCompleteTask={onToggle}
            onAddTask={() => router.push({ pathname: '/task-editor', params: { dueDate: today } })}
            onPlanDay={() => router.navigate('/planner')}
          />

          <ProgressCard
            done={model.selection.done.length}
            open={model.selection.open.length}
            focusMinutes={focusMinutesOf(sessions)}
            pomodoros={pomodorosOf(sessions)}
          />

          <QuickAdd
            placeholder="Add a task for today"
            onSubmit={async (title) => {
              await addTask(db, { title, dueDate: today });
            }}
          />

          <View style={styles.section}>
            <SectionHeader
              title="Top priorities"
              actionLabel="Matrix"
              onAction={() => router.navigate('/matrix')}
            />
            {model.top.length > 0 ? (
              <TaskList
                tasks={model.top}
                categories={categories}
                today={today}
                ranked
                notes={model.blockNotes}
                onToggle={onToggle}
                onPress={openTask}
              />
            ) : (
              <EmptyState
                compact
                icon="target"
                title="No open tasks"
                message="Add tasks and sort them in the matrix to see your top three here."
              />
            )}
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Schedule"
              detail={blocks.length ? `${blocks.length} ${blocks.length === 1 ? 'block' : 'blocks'}` : undefined}
              actionLabel="Planner"
              onAction={() => router.navigate('/planner')}
            />
            {model.agenda.length > 0 ? (
              <BlockAgenda
                items={model.agenda}
                minute={minute}
                onPress={(block) => router.push({ pathname: '/block-editor', params: { id: block.id } })}
              />
            ) : (
              <EmptyState
                compact
                icon="planner"
                title={blocks.length ? 'Done with today’s plan' : 'Nothing scheduled'}
                message={blocks.length ? 'Every block for today has ended.' : 'Block time for what matters most.'}
                actionLabel={blocks.length ? undefined : 'Add time block'}
                onAction={() => router.push({ pathname: '/block-editor', params: { date: today } })}
              />
            )}
          </View>

          {model.rest.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title="Also today" detail={String(model.rest.length)} />
              <TaskList
                tasks={model.rest}
                categories={categories}
                today={today}
                notes={model.blockNotes}
                onToggle={onToggle}
                onPress={openTask}
                dense
              />
            </View>
          ) : null}

          {model.selection.done.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title="Completed today" detail={String(model.selection.done.length)} />
              <TaskList
                tasks={model.selection.done}
                categories={categories}
                today={today}
                onToggle={onToggle}
                onPress={openTask}
                dense
              />
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.sm },
  topActions: { flexDirection: 'row', gap: space.xxs, marginRight: -space.sm },
  greeting: { gap: space.xs, marginTop: -space.sm },
  section: { gap: space.md },
});
