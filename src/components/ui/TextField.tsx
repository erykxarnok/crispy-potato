import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius, space, typography } from '@/theme/tokens';

import { Text } from './Text';

export interface TextFieldProps extends TextInputProps {
  label?: string;
  error?: string;
  variant?: 'boxed' | 'bare';
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function TextField({ label, error, variant = 'boxed', style, multiline, ref, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      {label ? (
        <Text variant="caption" tone="secondary">
          {label}
        </Text>
      ) : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textTertiary}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        accessibilityLabel={rest.accessibilityLabel ?? label ?? rest.placeholder}
        multiline={multiline}
        style={[
          multiline ? typography.callout : typography.body,
          { color: colors.text },
          variant === 'boxed' && [
            styles.boxed,
            { backgroundColor: colors.surfaceMuted, borderColor: error ? colors.danger : 'transparent' },
          ],
          multiline && styles.multiline,
          style,
        ]}
        {...rest}
      />
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs + 2 },
  boxed: {
    minHeight: 46,
    borderRadius: radius.md,
    paddingHorizontal: space.md + 2,
    paddingVertical: space.md - 1,
    borderWidth: 1,
  },
  multiline: { minHeight: 92, textAlignVertical: 'top' },
});
