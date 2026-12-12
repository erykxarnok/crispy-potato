import { StyleSheet, View } from 'react-native';

import { QUADRANT_INFO, QUADRANTS, type Quadrant } from '@/domain/quadrants';
import type { Task } from '@/domain/tasks';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Icon, type IconName } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';

export interface TaskActionSheetProps {
  task: Task | null;
  onClose: () => void;
  onMove: (task: Task, quadrant: Quadrant | null) => void;
  onEdit: (task: Task) => void;
  onToggle: (task: Task) => void;
  onFocus: (task: Task) => void;
  onSchedule: (task: Task) => void;
}

/** Move a task between quadrants (the accessible alternative to dragging), or act on it. */
export function TaskActionSheet({ task, onClose, onMove, onEdit, onToggle, onFocus, onSchedule }: TaskActionSheetProps) {
  const { colors } = useTheme();
  const run = (fn: (t: Task) => void) => () => {
    if (!task) return;
    onClose();
    fn(task);
  };

  return (
    <Sheet visible={task !== null} onClose={onClose} title={task?.title} subtitle="Move to quadrant">
      <View style={styles.grid}>
        {QUADRANTS.map((q) => {
          const info = QUADRANT_INFO[q];
          const tone = colors.quadrant[q];
          const current = task?.quadrant === q;
          return (
            <PressableScale
              key={q}
              accessibilityRole="button"
              accessibilityState={{ selected: current }}
              accessibilityLabel={`${current ? 'Currently in' : 'Move to'} ${info.code} ${info.label}`}
              disabled={current}
              onPress={run((t) => onMove(t, q))}
              style={[styles.tile, { backgroundColor: tone.soft, borderColor: current ? tone.fg : 'transparent' }]}>
              <Text variant="caption" color={tone.fg} style={styles.code}>
                {info.code}
                {current ? ' · current' : ''}
              </Text>
              <Text variant="calloutStrong" color={tone.fg}>
                {info.label}
              </Text>
              <Text variant="caption" tone="secondary" numberOfLines={1}>
                {info.description}
              </Text>
            </PressableScale>
          );
        })}
      </View>
      {task?.quadrant ? <Action icon="inbox" label="Move to Unsorted" onPress={run((t) => onMove(t, null))} /> : null}
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <Action icon="play" label="Start focus" onPress={run(onFocus)} />
      <Action icon="planner" label="Schedule a time block" onPress={run(onSchedule)} />
      <Action icon="check" label={task?.completedAt ? 'Mark as not done' : 'Mark as done'} onPress={run(onToggle)} />
      <Action icon="edit" label="Edit details" onPress={run(onEdit)} />
    </Sheet>
  );
}

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} activeScale={0.99} activeOpacity={0.6} style={styles.action} accessibilityLabel={label}>
      <Icon name={icon} size={20} color={colors.textSecondary} />
      <Text variant="callout">{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.xs },
  tile: { flexBasis: '47%', flexGrow: 1, borderRadius: radius.md, borderWidth: 1.5, padding: space.md, gap: 2 },
  code: { fontWeight: '700', letterSpacing: 0.5 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: space.xs },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
