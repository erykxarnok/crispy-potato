import { StyleSheet, View } from 'react-native';

import { QUADRANT_INFO, QUADRANTS, type Quadrant } from '@/domain/quadrants';
import type { Task } from '@/domain/tasks';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Doodle } from '../ui/Doodle';
import { Icon, type IconName } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { QUADRANT_DOODLE } from './quadrantArt';

export interface TaskActionSheetProps {
  visible: boolean;
  /** The task to act on; kept after closing so the content holds still while the sheet slides out. */
  task: Task | null;
  onClose: () => void;
  onMove: (task: Task, quadrant: Quadrant | null) => void;
  onEdit: (task: Task) => void;
  onToggle: (task: Task) => void;
  onFocus: (task: Task) => void;
  onSchedule: (task: Task) => void;
  onDelegate: (task: Task) => void;
  onArchive: (task: Task) => void;
  /** A session is in progress: focusing only opens the timer, it never replaces the session. */
  timerBusy?: boolean;
}

/** Move a task between quadrants (the accessible alternative to dragging), or act on it. */
export function TaskActionSheet({ visible, task, onClose, onMove, onEdit, onToggle, onFocus, onSchedule, onDelegate, onArchive, timerBusy = false }: TaskActionSheetProps) {
  const { colors } = useTheme();
  const run = (fn: (t: Task) => void) => () => {
    if (!task) return;
    onClose();
    fn(task);
  };

  return (
    <Sheet visible={visible && task !== null} onClose={onClose} title={task?.title} subtitle="Move to quadrant">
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
              style={[styles.tile, { backgroundColor: tone.soft, borderColor: current ? colors.text : 'transparent' }]}>
              <View style={styles.tileText}>
                <Text variant="caption" color={tone.fg}>
                  {info.code}
                  {current ? ' · current' : ''}
                </Text>
                <Text variant="calloutStrong">{info.label}</Text>
                <Text variant="caption" tone="secondary" numberOfLines={2}>
                  {info.description}
                </Text>
              </View>
              <Doodle name={QUADRANT_DOODLE[q]} size={36} />
            </PressableScale>
          );
        })}
      </View>
      {task?.quadrant ? <Action icon="inbox" label="Move to Unsorted" onPress={run((t) => onMove(t, null))} /> : null}
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <Action icon="play" label={timerBusy ? 'Open focus timer' : 'Start focus'} onPress={run(onFocus)} />
      <Action icon="planner" label="Schedule a time block" onPress={run(onSchedule)} />
      <Action icon="send" label={task?.delegatedTo ? `Delegated to ${task.delegatedTo}` : 'Delegate…'} onPress={run(onDelegate)} />
      <Action icon="check" label={task?.completedAt ? 'Mark as not done' : 'Mark as done'} onPress={run(onToggle)} />
      <Action icon="edit" label="Edit details" onPress={run(onEdit)} />
      <Action icon="archive" label="Let go (archive)" onPress={run(onArchive)} />
    </Sheet>
  );
}

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} activeScale={0.99} activeOpacity={0.6} style={styles.action} accessibilityLabel={label}>
      <View style={[styles.actionIcon, { backgroundColor: colors.surfaceMuted }]}>
        <Icon name={icon} size={18} color={colors.text} />
      </View>
      <Text variant="callout">{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.xs },
  tile: { flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'flex-start', borderRadius: radius.md + 2, borderWidth: 1.5, padding: space.md, gap: space.xs },
  tileText: { flex: 1, gap: 2 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: space.xs },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  actionIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
