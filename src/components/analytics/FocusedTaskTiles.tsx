import { StyleSheet, View } from 'react-native';

import type { FocusedTask } from '@/domain/insights';
import { formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { space, type PastelName } from '@/theme/tokens';

import { Doodle, type DoodleName } from '../ui/Doodle';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

const LOOKS: readonly { pastel: PastelName; doodle: DoodleName }[] = [
  { pastel: 'lavender', doodle: 'brain' },
  { pastel: 'sky', doodle: 'starburst' },
  { pastel: 'mint', doodle: 'agave' },
];

/** Up to three pastel tiles for the tasks with the most focus time; tapping one opens the task. */
export function FocusedTaskTiles({ tasks, onOpen }: { tasks: readonly FocusedTask[]; onOpen: (taskId: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {LOOKS.map((look, i) => {
        const task = tasks[i];
        if (!task) return <View key={`spacer-${i}`} style={styles.tile} />;
        const tile = colors.pastel[look.pastel];
        return (
          <PressableScale
            key={task.taskId}
            onPress={() => onOpen(task.taskId)}
            accessibilityRole="button"
            accessibilityLabel={`${task.title}: ${formatDuration(task.minutes)} of focus in ${task.sessions} ${task.sessions === 1 ? 'session' : 'sessions'}`}
            accessibilityHint="Opens the task"
            style={[styles.tile, styles.filled, { backgroundColor: tile.bg }]}>
            <Text variant="subhead" color={tile.ink} numberOfLines={3}>
              {task.title}
            </Text>
            <View style={styles.meta}>
              <Icon name="clock" size={13} color={tile.ink} />
              <Text variant="caption" color={tile.ink} style={styles.tabular}>
                {formatDuration(task.minutes)}
              </Text>
            </View>
            <View style={styles.art} pointerEvents="none">
              <Doodle name={look.doodle} size={42} />
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm + 2 },
  tile: { flex: 1, minHeight: 132 },
  filled: { borderRadius: 26, padding: space.md, gap: 4, overflow: 'hidden' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tabular: { fontVariant: ['tabular-nums'] },
  art: { position: 'absolute', right: 8, bottom: 6 },
});
