import { useState, type ComponentRef, type Ref } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius, space, typography } from '@/theme/tokens';

import { Text } from './Text';

export interface TextFieldProps extends TextInputProps {
  label?: string;
  error?: string;
  variant?: 'boxed' | 'bare';
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

// Browsers draw an `outline-style: auto` ring that ignores outline width; RN's types omit 'none'.
const WEB_NO_OUTLINE = { outlineStyle: 'none' } as unknown as TextStyle;

export function TextField({ label, error, variant = 'boxed', style, multiline, ref, onFocus, onBlur, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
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
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          multiline ? typography.callout : typography.body,
          { color: colors.text },
          variant === 'boxed' && [
            styles.boxed,
            { backgroundColor: colors.surfaceMuted, borderColor: error ? colors.danger : focused ? colors.accent : 'transparent' },
          ],
          // The focused border (boxed) or the caret (bare) shows focus; drop the browser outline.
          Platform.OS === 'web' && WEB_NO_OUTLINE,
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
