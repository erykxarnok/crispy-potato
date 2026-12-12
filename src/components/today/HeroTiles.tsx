import { StyleSheet, View } from 'react-native';

import { PHASE_LABELS, formatCountdown, getDisplaySeconds, type TimerState } from '@/domain/timer';
import type { NowSuggestion } from '@/domain/today';
import { useTicker } from '@/hooks/useTicker';
import { formatClockRange } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Doodle } from '../ui/Doodle';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface HeroTilesProps {
  suggestion: NowSuggestion;
  timer: TimerState;
  onStartFocus: (taskId: string | null) => void;
  onOpenFocus: () => void;
  onToggleTimer: () => void;
  onAddTask: () => void;
}

/**
 * Two big tiles answering "what do I do first?": the pink tile is the one thing to work on now
 * (an active session, the current time block, or the top-ranked task); the teal tile is the timer.
 */
export function HeroTiles({ suggestion, timer, onStartFocus, onOpenFocus, onToggleTimer, onAddTask }: HeroTilesProps) {
  const { colors } = useTheme();
  const pink = colors.pastel.pink;

  let eyebrow: string;
  let title: string;
  let action: () => void;
  let hint: string;
  switch (suggestion.kind) {
    case 'session':
      eyebrow = 'Focusing on';
      title = suggestion.task?.title ?? 'Free focus';
      action = onOpenFocus;
      hint = 'Opens the focus timer';
      break;
    case 'block':
      eyebrow = `Now · ${formatClockRange(suggestion.block.startMinute, suggestion.block.endMinute)}`;
      title = suggestion.title;
      action = () => onStartFocus(suggestion.task?.id ?? null);
      hint = 'Starts a focus session for this block';
      break;
    case 'task':
      eyebrow = 'Do first';
      title = suggestion.task.title;
      action = () => onStartFocus(suggestion.task.id);
      hint = 'Starts a focus session on this task';
      break;
    default:
      eyebrow = 'All clear';
      title = 'Add what matters';
      action = onAddTask;
      hint = 'Opens a new task';
  }

  const active = timer.status !== 'idle';
  return (
    <View style={styles.row}>
      <PressableScale
        onPress={action}
        activeScale={0.97}
        accessibilityLabel={`${eyebrow}: ${title}`}
        accessibilityHint={hint}
        style={[styles.tile, { backgroundColor: pink.bg }]}>
        <View style={styles.top}>
          <Doodle name="faceBold" size={60} />
          <View style={[styles.arrow, { backgroundColor: colors.surface }]}>
            <Icon name={suggestion.kind === 'empty' ? 'plus' : 'arrowRight'} size={18} color={colors.text} strokeWidth={2} />
          </View>
        </View>
        <View style={styles.text}>
          <Text variant="caption" color={pink.ink} numberOfLines={1}>
            {eyebrow}
          </Text>
          <Text variant="bodyStrong" numberOfLines={2}>
            {title}
          </Text>
        </View>
      </PressableScale>

      <PressableScale
        onPress={onOpenFocus}
        activeScale={0.97}
        accessibilityLabel={active ? `${PHASE_LABELS[timer.phase]} ${timer.status === 'running' ? 'running' : 'paused'}` : 'Focus timer'}
        accessibilityHint="Opens the focus timer"
        style={[styles.tile, { backgroundColor: colors.hero.bg }]}>
        <View style={styles.top}>
          <Doodle name="faceCalm" size={60} />
          <PressableScale
            onPress={active ? onToggleTimer : () => onStartFocus(suggestion.kind === 'task' ? suggestion.task.id : null)}
            hitSlop={8}
            activeScale={0.9}
            accessibilityLabel={timer.status === 'running' ? 'Pause timer' : active ? 'Resume timer' : 'Start focus session'}
            style={[styles.arrow, { backgroundColor: colors.hero.soft }]}>
            <Icon name={timer.status === 'running' ? 'pause' : 'play'} size={17} color={colors.hero.fg} />
          </PressableScale>
        </View>
        <View style={styles.text}>
          <Text variant="caption" color={colors.hero.fg} style={styles.dim} numberOfLines={1}>
            {active ? `${PHASE_LABELS[timer.phase]}${timer.status === 'paused' ? ' · paused' : ''}` : 'Focus'}
          </Text>
          <Countdown timer={timer} color={colors.hero.fg} />
        </View>
      </PressableScale>
    </View>
  );
}

/** Live while running; the app clock only ticks every 30 seconds. */
function Countdown({ timer, color }: { timer: TimerState; color: string }) {
  const now = useTicker(timer.status === 'running', 1000);
  return (
    <Text variant="title2" color={color} style={styles.countdown} accessibilityRole="timer">
      {formatCountdown(getDisplaySeconds(timer, now))}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  tile: { flex: 1, minHeight: 176, borderRadius: radius.xl - 2, padding: space.lg, justifyContent: 'space-between' },
  // The action sits beside the doodle so the text below gets the tile's full width.
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.sm },
  text: { gap: 2 },
  arrow: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.8 },
  countdown: { fontVariant: ['tabular-nums'], fontWeight: '500' },
});
