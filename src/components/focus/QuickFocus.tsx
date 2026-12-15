import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import type { Task } from '@/domain/tasks';
import { haptics } from '@/services/haptics';
import { reportActionError } from '@/state/actionErrors';
import { useTheme } from '@/theme/theme';
import { elevation, radius, space, typography } from '@/theme/tokens';

import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { inputStyle } from '../ui/TextField';

export interface QuickFocusProps {
  /** Ranked open tasks to offer as one-tap choices. */
  suggestions: readonly Task[];
  onPick: (task: Task) => void;
  /** Creates a task (due today) and focuses on it. */
  onCreate: (title: string) => Promise<void>;
}

/** "Up next" task chips and a message-style input to focus on something new. */
export function QuickFocus({ suggestions, onPick, onCreate }: QuickFocusProps) {
  const { colors, scheme } = useTheme();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const trimmed = value.trim();

  const submit = async () => {
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await onCreate(trimmed);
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
    <View style={styles.root}>
      {suggestions.length > 0 ? (
        <>
          <Text variant="calloutStrong">Up next</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
            {suggestions.map((t) => (
              <Chip key={t.id} label={t.title.length > 28 ? `${t.title.slice(0, 27)}…` : t.title} onPress={() => onPick(t)} accessibilityLabel={`Focus on ${t.title}`} />
            ))}
          </ScrollView>
        </>
      ) : null}
      <View
        style={[
          styles.input,
          { backgroundColor: colors.surface },
          scheme === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border } : elevation(colors, 1),
        ]}>
        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder="Focus on something new…"
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          returnKeyType="send"
          submitBehavior="submit"
          onSubmitEditing={submit}
          maxLength={200}
          accessibilityLabel="New task to focus on"
          style={inputStyle(typography.callout, styles.field, { color: colors.text })}
        />
        <PressableScale
          onPress={submit}
          disabled={!trimmed || busy}
          activeScale={0.9}
          hitSlop={6}
          accessibilityLabel="Add and focus"
          style={[styles.send, { backgroundColor: colors.text }]}>
          <Icon name="send" size={17} color={colors.background} strokeWidth={2} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  bleed: { marginHorizontal: -space.xl },
  chips: { gap: space.sm, paddingHorizontal: space.xl },
  input: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.pill, paddingLeft: space.lg + 2, paddingRight: space.xs + 2, minHeight: 56 },
  field: { flex: 1, paddingVertical: space.sm },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
