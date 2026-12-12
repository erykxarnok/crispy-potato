import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space, typography } from '@/theme/tokens';

import { IconButton } from '../ui/IconButton';

export interface QuickAddProps {
  placeholder: string;
  onSubmit: (title: string) => Promise<void>;
}

/** One-line capture: type, press return, keep typing. */
export function QuickAdd({ placeholder, onSubmit }: QuickAddProps) {
  const { colors } = useTheme();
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
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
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
        style={[typography.callout, styles.input, { color: colors.text }]}
      />
      <IconButton
        icon="plus"
        variant={trimmed ? 'accent' : 'filled'}
        size={34}
        iconSize={18}
        color={trimmed ? undefined : colors.textTertiary}
        disabled={!trimmed || busy}
        onPress={submit}
        accessibilityLabel="Add task"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    minHeight: 52,
  },
  input: { flex: 1, paddingVertical: space.sm },
});
