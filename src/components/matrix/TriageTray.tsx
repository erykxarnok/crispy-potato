import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { QUADRANT_INFO, QUADRANTS, type Quadrant } from '@/domain/quadrants';
import type { Task } from '@/domain/tasks';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface TriageTrayProps {
  tasks: readonly Task[];
  onSort: (task: Task, quadrant: Quadrant) => void;
  onTaskPress: (task: Task) => void;
}

const COLLAPSED = 3;

/** Unsorted tasks with one-tap sorting into a quadrant. */
export function TriageTray({ tasks, onSort, onTaskPress }: TriageTrayProps) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? tasks : tasks.slice(0, COLLAPSED);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
          <Icon name="inbox" size={16} color={colors.accent} />
        </View>
        <View style={styles.flex}>
          <Text variant="calloutStrong">Needs sorting</Text>
          <Text variant="caption" tone="tertiary">
            Is it urgent? Is it important? Tap a quadrant.
          </Text>
        </View>
        <Text variant="calloutStrong" tone="accent" style={styles.tabular}>
          {tasks.length}
        </Text>
      </View>
      {shown.map((task) => (
        <View key={task.id} style={[styles.row, { borderTopColor: colors.border }]}>
          <PressableScale style={styles.flex} onPress={() => onTaskPress(task)} activeScale={0.99} activeOpacity={0.6} accessibilityLabel={task.title} accessibilityHint="More actions">
            <Text variant="callout" numberOfLines={2}>
              {task.title}
            </Text>
          </PressableScale>
          <View style={styles.buttons}>
            {QUADRANTS.map((q) => {
              const tone = colors.quadrant[q];
              const info = QUADRANT_INFO[q];
              return (
                <PressableScale
                  key={q}
                  activeScale={0.88}
                  hitSlop={4}
                  accessibilityLabel={`Move ${task.title} to ${info.label}`}
                  onPress={() => {
                    haptics.light();
                    onSort(task, q);
                  }}
                  style={[styles.qButton, { backgroundColor: tone.soft }]}>
                  <Text variant="caption" color={tone.fg} style={styles.qText}>
                    {info.code}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </View>
      ))}
      {tasks.length > COLLAPSED ? (
        <PressableScale onPress={() => setExpanded((e) => !e)} style={[styles.toggle, { borderTopColor: colors.border }]} accessibilityLabel={expanded ? 'Show fewer' : `Show all ${tasks.length}`}>
          <Text variant="subhead" tone="accent">
            {expanded ? 'Show fewer' : `Show all ${tasks.length}`}
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  badge: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  buttons: { flexDirection: 'row', gap: 6 },
  qButton: { width: 34, height: 30, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  qText: { fontWeight: '700' },
  toggle: { alignItems: 'center', paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
