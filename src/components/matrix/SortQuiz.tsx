import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { QUADRANT_INFO, QUADRANTS, quadrantFromFlags, type Quadrant } from '@/domain/quadrants';
import type { Task } from '@/domain/tasks';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface SortQuizProps {
  tasks: readonly Task[];
  onSort: (task: Task, quadrant: Quadrant) => void;
  onTaskPress: (task: Task) => void;
}

/**
 * A yes/no quiz that sorts unsorted tasks one at a time: "Is it important?", then "Is it urgent?".
 * Each answer pair maps onto a quadrant; the chips below sort directly.
 */
export function SortQuiz({ tasks, onSort, onTaskPress }: SortQuizProps) {
  const { colors } = useTheme();
  const pink = colors.pastel.pink;
  const [position, setPosition] = useState(0);
  // The importance answer, remembered for the task it was given for.
  const [answer, setAnswer] = useState<{ taskId: string; important: boolean } | null>(null);

  if (tasks.length === 0) return null;
  const index = Math.min(position, tasks.length - 1);
  const task = tasks[index];
  const important = answer?.taskId === task.id ? answer.important : null;
  const step = important === null ? 1 : 2;

  const sort = (quadrant: Quadrant) => {
    haptics.success();
    setAnswer(null);
    onSort(task, quadrant);
    // The sorted task leaves the list, so the same position now holds the next one.
    if (index >= tasks.length - 1) setPosition(0);
  };

  const reply = (yes: boolean) => {
    haptics.selection();
    if (important === null) setAnswer({ taskId: task.id, important: yes });
    else sort(quadrantFromFlags(important, yes));
  };

  const skip = () => {
    haptics.selection();
    setAnswer(null);
    setPosition((index + 1) % tasks.length);
  };

  return (
    <View style={[styles.card, { backgroundColor: pink.bg }]}>
      <View style={styles.header}>
        <View style={styles.eyebrow}>
          <Icon name="matrix" size={16} color={pink.ink} />
          <Text variant="subhead">Sort your tasks</Text>
        </View>
        <Text variant="caption" tone="secondary" style={styles.tabular}>
          Task {index + 1} of {tasks.length}
        </Text>
      </View>

      <PressableScale onPress={() => onTaskPress(task)} activeScale={0.99} activeOpacity={0.7} accessibilityLabel={task.title} accessibilityHint="More actions" style={styles.padded}>
        <Text variant="title3" numberOfLines={3}>
          {task.title}
        </Text>
      </PressableScale>

      <View style={[styles.question, { backgroundColor: colors.surface }]}>
        <View style={styles.flex}>
          <Text variant="caption" color={pink.ink}>
            Question {step} of 2
          </Text>
          <Text variant="calloutStrong" accessibilityLiveRegion="polite">
            {step === 1 ? 'Is it important?' : 'Is it urgent?'}
          </Text>
        </View>
        <PressableScale onPress={() => reply(true)} activeScale={0.94} accessibilityLabel={`Yes, ${step === 1 ? 'important' : 'urgent'}`} style={[styles.answer, { backgroundColor: colors.accent }]}>
          <Text variant="subhead" color={colors.onAccent}>
            Yes
          </Text>
        </PressableScale>
        <PressableScale onPress={() => reply(false)} activeScale={0.94} accessibilityLabel={`No, not ${step === 1 ? 'important' : 'urgent'}`} style={[styles.answer, { backgroundColor: colors.surfaceMuted }]}>
          <Text variant="subhead">No</Text>
        </PressableScale>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {QUADRANTS.map((q) => (
          <Chip key={q} label={QUADRANT_INFO[q].label} onTint onPress={() => sort(q)} accessibilityLabel={`Move ${task.title} to ${QUADRANT_INFO[q].label}`} />
        ))}
        {tasks.length > 1 ? <Chip label="Skip" icon="skip" onTint onPress={skip} accessibilityLabel="Skip to the next unsorted task" /> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl - 2, paddingVertical: space.lg + 2, gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg + 2 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  tabular: { fontVariant: ['tabular-nums'] },
  padded: { paddingHorizontal: space.lg + 2 },
  question: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.lg,
    borderRadius: radius.pill,
    paddingLeft: space.lg + 2,
    paddingRight: space.xs + 2,
    paddingVertical: space.xs + 2,
  },
  flex: { flex: 1 },
  answer: { height: 40, minWidth: 56, paddingHorizontal: space.md + 2, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: space.sm, paddingHorizontal: space.lg },
});
