import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { QUADRANT_INFO, QUADRANTS, type Quadrant } from '@/domain/quadrants';
import { addDays, type DayKey } from '@/lib/dates';
import { haptics } from '@/services/haptics';
import { reportActionError } from '@/state/actionErrors';
import { useTheme } from '@/theme/theme';
import { radius, space, typography } from '@/theme/tokens';

import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { inputStyle } from '../ui/TextField';

type When = 'today' | 'tomorrow' | 'someday';

const WHEN: { value: When; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'someday', label: 'Someday' },
];

export interface QuickAddCardProps {
  today: DayKey;
  openCount: number;
  onSubmit: (input: { title: string; dueDate: DayKey | null; quadrant: Quadrant | null }) => Promise<void>;
}

/** Pink capture card: type a task, pick when and (optionally) where it sits in the matrix. */
export function QuickAddCard({ today, openCount, onSubmit }: QuickAddCardProps) {
  const { colors } = useTheme();
  const pink = colors.pastel.pink;
  const [value, setValue] = useState('');
  const [when, setWhen] = useState<When>('today');
  const [quadrant, setQuadrant] = useState<Quadrant | null>(null);
  const [busy, setBusy] = useState(false);
  const trimmed = value.trim();
  const selectedTint = { bg: colors.accent, ink: colors.onAccent };

  const submit = async () => {
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      const dueDate = when === 'today' ? today : when === 'tomorrow' ? addDays(today, 1) : null;
      await onSubmit({ title: trimmed, dueDate, quadrant });
      haptics.success();
      setValue('');
    } catch (error) {
      // Keep the typed title so nothing is lost; the user can simply try again.
      reportActionError('Could not add task', error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: pink.bg }]}>
      <View style={styles.header}>
        <View style={styles.eyebrow}>
          <Icon name="sparkle" size={16} color={pink.ink} />
          <Text variant="subhead" color={colors.text}>
            Quick add
          </Text>
        </View>
        <Text variant="caption" color={colors.textSecondary}>
          {openCount === 0 ? 'Nothing open today' : `${openCount} open today`}
        </Text>
      </View>
      <Text variant="title3" accessibilityRole="header" style={styles.padded}>
        What needs doing?
      </Text>
      <View style={[styles.inputWrap, { backgroundColor: colors.surface }]}>
        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder="Write a task…"
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={submit}
          maxLength={200}
          accessibilityLabel="New task title"
          style={inputStyle(typography.callout, styles.input, { color: colors.text })}
        />
        <PressableScale
          onPress={submit}
          disabled={!trimmed || busy}
          activeScale={0.9}
          hitSlop={6}
          accessibilityLabel="Add task"
          style={[styles.send, { backgroundColor: trimmed ? colors.accent : colors.surfaceMuted }]}>
          <Icon name="plus" size={18} color={trimmed ? colors.onAccent : colors.textTertiary} strokeWidth={2.2} />
        </PressableScale>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
        {WHEN.map((w) => (
          <Chip
            key={w.value}
            label={w.label}
            selected={when === w.value}
            tint={selectedTint}
            onTint
            onPress={() => setWhen(w.value)}
            accessibilityLabel={`Due ${w.label.toLowerCase()}`}
          />
        ))}
        <View style={[styles.divider, { backgroundColor: colors.textTertiary }]} />
        {QUADRANTS.map((q) => (
          <Chip
            key={q}
            label={QUADRANT_INFO[q].label}
            selected={quadrant === q}
            tint={selectedTint}
            onTint
            onPress={() => setQuadrant(quadrant === q ? null : q)}
            accessibilityLabel={`${QUADRANT_INFO[q].code}, ${QUADRANT_INFO[q].label}`}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl - 2, paddingTop: space.lg + 2, paddingBottom: space.lg, gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg + 2 },
  padded: { paddingHorizontal: space.lg + 2 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.pill,
    paddingLeft: space.lg + 2,
    paddingRight: space.xs + 2,
    minHeight: 50,
    marginHorizontal: space.lg,
  },
  input: { flex: 1, paddingVertical: space.sm },
  send: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: space.sm, paddingHorizontal: space.lg, alignItems: 'center' },
  divider: { width: 4, height: 4, borderRadius: 2, opacity: 0.6 },
});
