import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TaskList } from '@/components/tasks/TaskList';
import { BlockAgenda } from '@/components/today/BlockAgenda';
import { DailyAdvice } from '@/components/today/DailyAdvice';
import { HeroTiles } from '@/components/today/HeroTiles';
import { MatrixTiles } from '@/components/today/MatrixTiles';
import { ProgressCard } from '@/components/today/ProgressCard';
import { QuickAddCard } from '@/components/today/QuickAddCard';
import { RhythmCard } from '@/components/today/RhythmCard';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { UnderlineTabs } from '@/components/ui/UnderlineTabs';
import { focusMinutesOf, pomodorosOf } from '@/domain/analytics';
import { rhythmPrompt } from '@/domain/daily';
import { upcomingBlocks } from '@/domain/planner';
import { QUADRANTS, type Quadrant } from '@/domain/quadrants';
import { selectTodayTasks, topPriorities, type Task } from '@/domain/tasks';
import { blockTitle, pickNow } from '@/domain/today';
import { useFocusLauncher } from '@/hooks/useFocusLauncher';
import { useLookup } from '@/hooks/useLookup';
import { endOfDayMs, formatClockRange, formatLongDate, greetingFor, minuteOfDay, startOfDayMs } from '@/lib/dates';
import { attempt } from '@/state/actionErrors';
import { addTask, toggleTask } from '@/state/actions';
import { useClock } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useBlocks, useCategories, useCheckin, useReflection, useSessionsBetween, useTasks } from '@/state/queries';
import { useSettings } from '@/state/settingsStore';
import { useTimerStore } from '@/state/timerStore';
import { space } from '@/theme/tokens';

type ListTab = 'priorities' | 'schedule' | 'done';

export default function TodayScreen() {
  const db = useDatabase();
  const router = useRouter();
  const launchFocus = useFocusLauncher();
  const { now, today } = useClock();
  const { userName } = useSettings();
  const timer = useTimerStore((s) => s.state);
  const [tab, setTab] = useState<ListTab>('priorities');

  const tasksQuery = useTasks();
  const categoriesQuery = useCategories();
  const blocksQuery = useBlocks(today);
  const sessionsQuery = useSessionsBetween(startOfDayMs(today), endOfDayMs(today));
  const checkinQuery = useCheckin(today);
  const checkin = checkinQuery.data ?? null;
  const reflectionQuery = useReflection(today);
  const reflection = reflectionQuery.data ?? null;

  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const blocks = useMemo(() => blocksQuery.data ?? [], [blocksQuery.data]);
  const categories = useLookup(categoriesQuery.data);
  const taskMap = useLookup(tasks);
  const minute = minuteOfDay(now);

  const model = useMemo(() => {
    const scheduled = new Set(blocks.map((b) => b.taskId).filter((id): id is string => id !== null));
    const pinned = checkin?.taskIds ?? [];
    const selection = selectTodayTasks(tasks, today, scheduled, pinned);
    const top = topPriorities(tasks, { today, scheduledToday: scheduled, pinned });
    const topIds = new Set(top.map((t) => t.id));
    const blockNotes = new Map<string, string>();
    for (const b of blocks) {
      if (b.taskId && !blockNotes.has(b.taskId)) blockNotes.set(b.taskId, formatClockRange(b.startMinute, b.endMinute));
    }
    const quadrantCounts = Object.fromEntries(QUADRANTS.map((q) => [q, 0])) as Record<Quadrant, number>;
    for (const t of tasks) if (t.completedAt === null && t.quadrant) quadrantCounts[t.quadrant]++;
    return {
      selection,
      top,
      rest: selection.open.filter((t) => !topIds.has(t.id)),
      blockNotes,
      quadrantCounts,
      agenda: upcomingBlocks(blocks, minute).map((block) => {
        const task = block.taskId ? taskMap.get(block.taskId) : undefined;
        return { block, title: blockTitle(block, taskMap), done: !!task?.completedAt };
      }),
    };
  }, [tasks, blocks, today, minute, taskMap, checkin]);

  const suggestion = useMemo(
    () => pickNow({ timer, blocks, tasks, today, minute, pinned: checkin?.taskIds }),
    [timer, blocks, tasks, today, minute, checkin],
  );

  const sessions = sessionsQuery.data ?? [];
  const onToggle = (task: Task) => void attempt('Could not update task', () => toggleTask(db, task));
  const openTask = (task: Task) => router.push({ pathname: '/task-editor', params: { id: task.id } });
  const focusOn = (task: Task) => void launchFocus(task.id);
  const error = tasksQuery.error ?? blocksQuery.error;
  const hour = new Date(now).getHours();

  const toggleTimer = () => {
    const store = useTimerStore.getState();
    void (store.state.status === 'running' ? store.pause() : store.resume());
  };

  return (
    <Screen withTabBar>
      <View style={styles.header}>
        <View style={styles.greeting}>
          <Text variant="display" accessibilityRole="header">
            {userName ? `${greetingFor(hour)},\n${userName} 👋` : greetingFor(hour)}
          </Text>
          <Text variant="callout" tone="secondary">
            {formatLongDate(today)}
          </Text>
        </View>
        <View style={styles.actions}>
          <IconButton icon="chart" variant="circle" accessibilityLabel="Insights" onPress={() => router.push('/analytics')} />
          <IconButton icon="settings" variant="circle" accessibilityLabel="Settings" onPress={() => router.push('/settings')} />
        </View>
      </View>

      {checkinQuery.data !== undefined && reflectionQuery.data !== undefined && !error ? (
        <RhythmCard
          prompt={rhythmPrompt(hour, checkin !== null, reflection !== null)}
          checkin={checkin}
          reflection={reflection}
          onCheckIn={() => router.push('/check-in')}
          onReflect={() => router.push('/reflect')}
        />
      ) : null}

      {error ? (
        <ErrorState message={error.message} />
      ) : tasksQuery.loading && !tasksQuery.data ? (
        <LoadingState />
      ) : (
        <>
          <View style={styles.section}>
            <Text variant="title2" style={styles.prompt}>
              What do you want{'\n'}to do first?
            </Text>
            <HeroTiles
              suggestion={suggestion}
              timer={timer}
              onStartFocus={(taskId) => void launchFocus(taskId)}
              onOpenFocus={() => router.navigate('/focus')}
              onToggleTimer={toggleTimer}
              onAddTask={() => router.push({ pathname: '/task-editor', params: { dueDate: today } })}
            />
          </View>

          <QuickAddCard
            today={today}
            openCount={model.selection.open.length}
            onSubmit={async (input) => {
              await addTask(db, input);
            }}
          />

          <ProgressCard
            done={model.selection.done.length}
            open={model.selection.open.length}
            focusMinutes={focusMinutesOf(sessions)}
            pomodoros={pomodorosOf(sessions)}
          />

          <View style={styles.section}>
            <UnderlineTabs
              layout="inline"
              accessibilityLabel="Today’s lists"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'priorities', label: 'My priorities' },
                { value: 'schedule', label: 'Schedule' },
                { value: 'done', label: 'Done', count: model.selection.done.length },
              ]}
            />
            {tab === 'priorities' ? (
              model.top.length > 0 ? (
                <>
                  <TaskList
                    tasks={model.top}
                    categories={categories}
                    today={today}
                    ranked
                    notes={model.blockNotes}
                    onToggle={onToggle}
                    onPress={openTask}
                    onFocus={focusOn}
                  />
                  {model.rest.length > 0 ? (
                    <>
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
                    </>
                  ) : null}
                </>
              ) : (
                <EmptyState
                  compact
                  doodle="sprout"
                  title="No open tasks"
                  message="Add tasks above and sort them in the matrix to see your top three here."
                />
              )
            ) : tab === 'schedule' ? (
              model.agenda.length > 0 ? (
                <>
                  <BlockAgenda
                    items={model.agenda}
                    minute={minute}
                    onPress={(block) => router.push({ pathname: '/block-editor', params: { id: block.id } })}
                  />
                  <Button label="Open planner" variant="outline" size="sm" trailingIcon="arrowRight" onPress={() => router.navigate('/planner')} style={styles.inlineButton} />
                </>
              ) : (
                <EmptyState
                  compact
                  doodle="moon"
                  title={blocks.length ? 'Done with today’s plan' : 'Nothing scheduled'}
                  message={blocks.length ? 'Every block for today has ended.' : 'Block time for what matters most.'}
                  actionLabel={blocks.length ? undefined : 'Add time block'}
                  onAction={() => router.push({ pathname: '/block-editor', params: { date: today } })}
                />
              )
            ) : model.selection.done.length > 0 ? (
              <TaskList
                tasks={model.selection.done}
                categories={categories}
                today={today}
                onToggle={onToggle}
                onPress={openTask}
                dense
              />
            ) : (
              <EmptyState compact doodle="agave" title="Nothing finished yet" message="Tasks you complete today will gather here." />
            )}
          </View>

          {model.selection.followUps.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title="Follow up" detail={String(model.selection.followUps.length)} />
              <TaskList
                tasks={model.selection.followUps}
                categories={categories}
                today={today}
                onToggle={onToggle}
                onPress={openTask}
                dense
              />
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHeader title="Your matrix" actionLabel="Open" onAction={() => router.navigate('/matrix')} />
            <MatrixTiles counts={model.quadrantCounts} onOpen={() => router.navigate('/matrix')} />
          </View>

          <DailyAdvice today={today} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingTop: space.lg },
  greeting: { flex: 1, gap: space.xs },
  actions: { flexDirection: 'row', gap: space.sm },
  section: { gap: space.md + 2 },
  prompt: { fontWeight: '400' },
  inlineButton: { alignSelf: 'flex-start' },
});
