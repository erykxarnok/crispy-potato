import { useFocusEffect, useRouter } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { CycleDots } from '@/components/focus/CycleDots';
import { FocusHero, PHASE_PASTEL } from '@/components/focus/FocusHero';
import { FocusTaskCard } from '@/components/focus/FocusTaskCard';
import { QuickFocus } from '@/components/focus/QuickFocus';
import { SessionHistory } from '@/components/focus/SessionHistory';
import { TimerDial } from '@/components/focus/TimerDial';
import { TaskPickerSheet } from '@/components/planner/TaskPickerSheet';
import { Doodle } from '@/components/ui/Doodle';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { SCREEN_GUTTER, Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { focusSecondsForTask } from '@/data/sessionsRepo';
import { pomodorosOf } from '@/domain/analytics';
import { rankTasks } from '@/domain/tasks';
import { PHASE_LABELS, getDisplaySeconds, getProgress } from '@/domain/timer';
import { useTicker } from '@/hooks/useTicker';
import { useLookup } from '@/hooks/useLookup';
import { endOfDayMs, formatClock, minuteOfDay, startOfDayMs } from '@/lib/dates';
import { attempt } from '@/state/actionErrors';
import { addTask, toggleTask } from '@/state/actions';
import { useToday } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useLiveQuery } from '@/state/liveQuery';
import { useRecentFocusSessions, useSessionsBetween, useTasks } from '@/state/queries';
import { useSettings } from '@/state/settingsStore';
import { useTimerStore } from '@/state/timerStore';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

const KEEP_AWAKE_TAG = 'dofirst-focus';

export default function FocusScreen() {
  const db = useDatabase();
  const router = useRouter();
  const { colors, scheme } = useTheme();
  const { width } = useWindowDimensions();
  const settings = useSettings();
  const today = useToday();

  const timer = useTimerStore((s) => s.state);
  const lastCompletion = useTimerStore((s) => s.lastCompletion);
  const timerError = useTimerStore((s) => s.error);
  const { start, pause, resume, reset, skip, selectTask, dismissCompletion } = useTimerStore.getState();
  const [picking, setPicking] = useState(false);

  const running = timer.status === 'running';
  const now = useTicker(running);
  const seconds = getDisplaySeconds(timer, now);
  const progress = getProgress(timer, now);

  const tasksQuery = useTasks();
  const tasks = useLookup(tasksQuery.data);
  const task = timer.taskId ? (tasks.get(timer.taskId) ?? null) : null;
  const focusedQuery = useLiveQuery(['sessions'], `focus-task:${timer.taskId ?? 'none'}`, async (d) =>
    timer.taskId ? focusSecondsForTask(d, timer.taskId) : 0,
  );
  const todaySessions = useSessionsBetween(startOfDayMs(today), endOfDayMs(today)).data ?? [];
  const recent = useRecentFocusSessions(6);
  const upNext = useMemo(
    () => rankTasks(tasksQuery.data ?? [], { today }).filter((t) => t.id !== timer.taskId).slice(0, 6),
    [tasksQuery.data, today, timer.taskId],
  );

  // Keep the screen on while a session runs and this screen is visible.
  useFocusEffect(
    useCallback(() => {
      if (!running) return;
      activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
      return () => {
        deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
      };
    }, [running]),
  );

  const pastel = colors.pastel[PHASE_PASTEL[timer.phase]];
  const dialSize = Math.min(260, width - SCREEN_GUTTER * 2 - 84);
  const ringTrack = scheme === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.8)';

  const caption =
    timer.status === 'running' && timer.endsAt !== null
      ? `Ends at ${formatClock(minuteOfDay(timer.endsAt))}`
      : timer.status === 'paused'
        ? 'Paused'
        : timer.phase === 'focus'
          ? 'Ready when you are'
          : 'Time to recharge';

  const cycle =
    timer.phase === 'focus'
      ? `Session ${Math.min(timer.completedFocusCount + 1, settings.longBreakInterval)} of ${settings.longBreakInterval}`
      : PHASE_LABELS[timer.phase];

  const primary =
    timer.status === 'running'
      ? { label: 'Pause', icon: 'pause' as const, onPress: () => void pause() }
      : timer.status === 'paused'
        ? { label: 'Resume', icon: 'play' as const, onPress: () => void resume() }
        : { label: timer.phase === 'focus' ? 'Start focus' : `Start ${PHASE_LABELS[timer.phase].toLowerCase()}`, icon: 'play' as const, onPress: () => void start() };

  const canReset = timer.status !== 'idle' || timer.completedFocusCount > 0;
  const showCompletion = lastCompletion !== null && timer.status === 'idle';

  return (
    <Screen withTabBar safeTop={false}>
      <FocusHero
        phase={timer.phase}
        dialSize={dialSize}
        top={
          <View style={styles.heroTop}>
            <View style={[styles.cyclePill, { backgroundColor: scheme === 'dark' ? colors.surface : 'rgba(255,255,255,0.7)' }]}>
              <Icon name="focus" size={15} color={pastel.ink} strokeWidth={2.2} />
              <Text variant="subhead">{cycle}</Text>
            </View>
            <IconButton icon="chart" variant="circle" accessibilityLabel="Focus insights" onPress={() => router.push('/analytics')} />
          </View>
        }>
        <TimerDial
          size={dialSize}
          phase={timer.phase}
          status={timer.status}
          seconds={seconds}
          progress={progress}
          color={colors.accent}
          trackColor={ringTrack}
          caption={caption}
        />
      </FocusHero>

      {showCompletion ? (
        <View style={[styles.banner, { backgroundColor: colors.pastel.mint.bg }]} accessibilityLiveRegion="polite">
          <Doodle name={lastCompletion.phase === 'focus' ? 'agave' : 'cup'} size={44} />
          <View style={styles.flex}>
            <Text variant="calloutStrong">{lastCompletion.phase === 'focus' ? 'Focus session complete' : 'Break is over'}</Text>
            <Text variant="footnote" tone="secondary">
              {lastCompletion.phase === 'focus'
                ? `Nice work. Take a ${timer.phase === 'long_break' ? 'long' : 'short'} break before the next one.`
                : 'Ready for another focus session?'}
            </Text>
          </View>
          <IconButton icon="close" size={32} iconSize={16} accessibilityLabel="Dismiss" onPress={dismissCompletion} />
        </View>
      ) : null}

      <FocusTaskCard
        task={task}
        focusedMinutes={Math.round((focusedQuery.data ?? 0) / 60)}
        pomodorosToday={pomodorosOf(todaySessions)}
        onChoose={() => setPicking(true)}
        onToggleDone={(t) => void attempt('Could not update task', () => toggleTask(db, t))}
      />

      <View style={styles.controlsBlock}>
        <View style={[styles.controls, { borderColor: colors.border }]}>
          <ControlButton icon="reset" label="Reset" disabled={!canReset} onPress={() => void reset()} hint={timer.status === 'idle' ? 'Starts a new cycle' : 'Restarts this session'} />
          <PressableScale
            onPress={primary.onPress}
            activeScale={0.96}
            accessibilityRole="button"
            accessibilityLabel={primary.label}
            style={[styles.primary, { backgroundColor: pastel.bg }]}>
            <Icon name={primary.icon} size={19} color={colors.text} />
            <Text variant="bodyStrong" numberOfLines={1}>
              {primary.label}
            </Text>
          </PressableScale>
          <ControlButton
            icon="skip"
            label="Skip"
            onPress={() => void skip()}
            hint={timer.phase === 'focus' ? 'Ends focus early and moves to a break' : 'Ends the break and moves to focus'}
          />
        </View>
        <CycleDots completed={timer.completedFocusCount} total={settings.longBreakInterval} inFocus={timer.phase === 'focus' && timer.status !== 'idle'} color={colors.accent} />
      </View>

      {timerError ? (
        <Text variant="footnote" tone="danger" align="center">
          {timerError}
        </Text>
      ) : null}

      <QuickFocus
        suggestions={upNext}
        onPick={(t) => void selectTask(t.id)}
        onCreate={async (title) => {
          const created = await addTask(db, { title, dueDate: today });
          await selectTask(created.id);
        }}
      />

      <View style={styles.section}>
        <SectionHeader
          title="Recent sessions"
          actionLabel={recent.data && recent.data.length > 0 ? 'Insights' : undefined}
          onAction={() => router.push('/analytics')}
        />
        {recent.data && recent.data.length > 0 ? (
          <SessionHistory sessions={recent.data} today={today} />
        ) : recent.data ? (
          <EmptyState compact doodle="candle" title="No sessions yet" message="Finished focus sessions appear here, with the task you worked on." />
        ) : null}
      </View>

      <TaskPickerSheet
        visible={picking}
        tasks={(tasksQuery.data ?? []).filter((t) => t.completedAt === null)}
        today={today}
        selectedId={timer.taskId}
        title="Focus on"
        onSelect={(t) => void selectTask(t?.id ?? null)}
        onClose={() => setPicking(false)}
      />
    </Screen>
  );
}

function ControlButton({ icon, label, onPress, disabled, hint }: { icon: 'reset' | 'skip'; label: string; onPress: () => void; disabled?: boolean; hint: string }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      activeScale={0.92}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.secondary, { backgroundColor: colors.surface }]}>
      <Icon name={icon} size={20} color={colors.text} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cyclePill: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, height: 40, paddingHorizontal: space.lg, borderRadius: radius.pill },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md + 2, borderRadius: radius.lg },
  controlsBlock: { gap: space.lg },
  controls: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.xs + 2, borderRadius: radius.pill, borderWidth: 1 },
  primary: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, height: 52, borderRadius: radius.pill },
  secondary: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  section: { gap: space.md },
});
