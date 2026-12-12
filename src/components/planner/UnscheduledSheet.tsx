import { StyleSheet, View } from 'react-native';

import type { Task } from '@/domain/tasks';
import { formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { QuadrantBadge } from '../tasks/QuadrantBadge';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';

export const DEFAULT_BLOCK_MINUTES = 30;

export interface UnscheduledSheetProps {
  visible: boolean;
  /** Open tasks without a block, best candidates first. */
  tasks: readonly Task[];
  dayLabel: string;
  onClose: () => void;
  /** One tap: place the task in the next free slot of the selected day. */
  onQuickSchedule: (task: Task) => void;
  /** Open the block editor to choose a time. */
  onChooseTime: (task: Task) => void;
}

export function UnscheduledSheet({ visible, tasks, dayLabel, onClose, onQuickSchedule, onChooseTime }: UnscheduledSheetProps) {
  const { colors } = useTheme();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Unscheduled tasks"
      subtitle={tasks.length > 0 ? `Tap + to place a task in the next free slot ${dayLabel.toLowerCase()}.` : undefined}>
      {tasks.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="check" size={22} color={colors.success} strokeWidth={2.2} />
          <Text variant="callout" tone="secondary" align="center">
            Every open task has a time on your calendar.
          </Text>
        </View>
      ) : (
        tasks.map((task) => (
          <View key={task.id} style={[styles.row, { backgroundColor: colors.surfaceMuted }]}>
            <PressableScale
              style={styles.body}
              onPress={() => onChooseTime(task)}
              activeScale={0.99}
              activeOpacity={0.6}
              accessibilityLabel={`${task.title}. Choose a time`}>
              <Text variant="callout" numberOfLines={2}>
                {task.title}
              </Text>
              <View style={styles.meta}>
                {task.quadrant ? <QuadrantBadge quadrant={task.quadrant} /> : null}
                <Text variant="caption" tone="tertiary">
                  {formatDuration(task.estimatedMinutes ?? DEFAULT_BLOCK_MINUTES)}
                  {task.estimatedMinutes ? '' : ' · default length'}
                </Text>
              </View>
            </PressableScale>
            <PressableScale
              onPress={() => onQuickSchedule(task)}
              activeScale={0.9}
              hitSlop={6}
              accessibilityLabel={`Add ${task.title} to the next free slot`}
              style={[styles.add, { backgroundColor: colors.accentSoft }]}>
              <Icon name="plus" size={18} color={colors.accent} strokeWidth={2.2} />
            </PressableScale>
          </View>
        ))
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.md + 2, paddingRight: space.sm, paddingVertical: space.sm + 2, borderRadius: radius.md },
  body: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  add: { width: 38, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
