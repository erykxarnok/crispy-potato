import { useFocusEffect, useRouter } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { CycleDots } from '@/components/focus/CycleDots';
import { FocusTaskCard } from '@/components/focus/FocusTaskCard';
import { SessionHistory } from '@/components/focus/SessionHistory';
import { TimerDial } from '@/components/focus/TimerDial';
import { TaskPickerSheet } from '@/components/planner/TaskPickerSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { focusSecondsForTask } from '@/data/sessionsRepo';
import { focusMinutesOf, pomodorosOf } from '@/domain/analytics';
import { PHASE_LABELS, getDisplaySeconds, getProgress, type Phase } from '@/domain/timer';
import { useTicker } from '@/hooks/useTicker';
import { useLookup } from '@/hooks/useLookup';
import { endOfDayMs, formatClock, formatDuration, minuteOfDay, startOfDayMs } from '@/lib/dates';
import { toggleTask } from '@/state/actions';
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
  const { colors } = useTheme();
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
  const recent = useRecentFocusSessions(8);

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

  const phaseColor = (phase: Phase) => (phase === 'focus' ? colors.accent : colors.success);
  const color = phaseColor(timer.phase);
  const dialSize = Math.min(300, width - space.xl * 2 - space.xxxl);

  const caption =
    timer.status === 'running' && timer.endsAt !== null
      ? `Ends at ${formatClock(minuteOfDay(timer.endsAt))}`
      : timer.status === 'paused'
        ? 'Paused'
        : timer.phase === 'focus'
          ? 'Ready when you are'
          : 'Time to recharge';

  const primary =
    timer.status === 'running'
      ? { label: 'Pause', icon: 'pause' as const, onPress: () => void pause() }
      : timer.status === 'paused'
        ? { label: 'Resume', icon: 'play' as const, onPress: () => void resume() }
        : { label: timer.phase === 'focus' ? 'Start focus' : `Start ${PHASE_LABELS[timer.phase].toLowerCase()}`, icon: 'play' as const, onPress: () => void start() };

  const canReset = timer.status !== 'idle' || timer.completedFocusCount > 0;
  const showCompletion = lastCompletion !== null && timer.status === 'idle';
  const todayFocus = focusMinutesOf(todaySessions);
  const todayPomodoros = pomodorosOf(todaySessions);

  return (
    <Screen withTabBar>
      <ScreenHeader
        title="Focus"
        subtitle={
          todayPomodoros > 0 || todayFocus > 0
            ? `${todayPomodoros} ${todayPomodoros === 1 ? 'pomodoro' : 'pomodoros'} · ${formatDuration(todayFocus)} today`
            : `${settings.focusMinutes} min focus · ${settings.shortBreakMinutes} min break`
        }
        right={<IconButton icon="chart" variant="filled" accessibilityLabel="Focus insights" onPress={() => router.push('/analytics')} />}
      />

      {showCompletion ? (
        <View style={[styles.banner, { backgroundColor: lastCompletion.phase === 'focus' ? colors.successSoft : colors.accentSoft }]} accessibilityLiveRegion="polite">
          <Icon name={lastCompletion.phase === 'focus' ? 'check' : 'bolt'} size={20} color={lastCompletion.phase === 'focus' ? colors.success : colors.accent} strokeWidth={2.2} />
          <View style={styles.flex}>
            <Text variant="calloutStrong">
              {lastCompletion.phase === 'focus' ? 'Focus session complete' : 'Break is over'}
            </Text>
            <Text variant="footnote" tone="secondary">
              {lastCompletion.phase === 'focus'
                ? `Nice work. Take a ${timer.phase === 'long_break' ? 'long' : 'short'} break before the next one.`
                : 'Ready for another focus session?'}
            </Text>
          </View>
          <IconButton icon="close" size={32} iconSize={16} accessibilityLabel="Dismiss" onPress={dismissCompletion} />
        </View>
      ) : null}

      <View style={styles.dialArea}>
        <TimerDial size={dialSize} phase={timer.phase} status={timer.status} seconds={seconds} progress={progress} color={color} caption={caption} />
        <CycleDots completed={timer.completedFocusCount} total={settings.longBreakInterval} inFocus={timer.phase === 'focus' && timer.status !== 'idle'} color={colors.accent} />
      </View>

      <View style={styles.controls}>
        <ControlButton icon="reset" label="Reset" disabled={!canReset} onPress={() => void reset()} hint={timer.status === 'idle' ? 'Starts a new cycle' : 'Restarts this session'} />
        <PressableScale
          onPress={primary.onPress}
          activeScale={0.95}
          accessibilityRole="button"
          accessibilityLabel={primary.label}
          style={[styles.primary, { backgroundColor: color }]}>
          <Icon name={primary.icon} size={22} color={colors.onAccent} strokeWidth={2.2} />
          <Text variant="bodyStrong" color={colors.onAccent}>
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

      {timerError ? (
        <Text variant="footnote" tone="danger" align="center">
          {timerError}
        </Text>
      ) : null}

      <FocusTaskCard
        task={task}
        focusedMinutes={Math.round((focusedQuery.data ?? 0) / 60)}
        onChoose={() => setPicking(true)}
        onToggleDone={(t) => void toggleTask(db, t)}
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
          <EmptyState compact icon="hourglass" title="No sessions yet" message="Finished focus sessions appear here, with the task you worked on." />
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
      style={[styles.secondary, { backgroundColor: colors.surfaceMuted, opacity: disabled ? 0.4 : 1 }]}>
      <Icon name={icon} size={20} color={colors.text} />
      <Text variant="caption" tone="secondary">
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  dialArea: { alignItems: 'center', gap: space.lg, paddingTop: space.sm },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, height: 60, minWidth: 150, paddingHorizontal: space.xxl, borderRadius: radius.pill },
  secondary: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', gap: 1 },
  section: { gap: space.md },
});
