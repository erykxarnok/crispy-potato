import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { reportActionError } from '@/state/actionErrors';
import { useTheme } from '@/theme/theme';
import { elevation, radius, space, typography } from '@/theme/tokens';

import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { inputStyle } from '../ui/TextField';

export interface QuickAddProps {
  placeholder: string;
  onSubmit: (title: string) => Promise<void>;
}

/** One-line capture pill: type, press return, keep typing. */
export function QuickAdd({ placeholder, onSubmit }: QuickAddProps) {
  const { colors, scheme } = useTheme();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const trimmed = value.trim();

  const submit = async () => {
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await onSubmit(trimmed);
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
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.surface },
        scheme === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border } : elevation(colors, 1),
      ]}>
      <TextInput
        value={value}
        onChangeText={setValue}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={submit}
        maxLength={200}
        accessibilityLabel={placeholder}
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
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.pill,
    paddingLeft: space.lg + 2,
    paddingRight: space.xs + 2,
    minHeight: 52,
  },
  input: { flex: 1, paddingVertical: space.sm },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
