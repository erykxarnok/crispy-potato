import { useState, type ComponentRef, type Ref } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';

import { applyFont } from '@/theme/fonts';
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
export const WEB_NO_OUTLINE = { outlineStyle: 'none' } as unknown as TextStyle;

/** Resolves a text-input style (typography + overrides) onto the app font. */
export function inputStyle(...styles: (TextStyle | false | null | undefined)[]): TextStyle {
  return applyFont(StyleSheet.flatten([...styles, Platform.OS === 'web' && WEB_NO_OUTLINE]));
}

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
        style={inputStyle(
          multiline ? typography.callout : typography.body,
          { color: colors.text },
          variant === 'boxed' && {
            ...styles.boxed,
            backgroundColor: colors.surfaceMuted,
            borderColor: error ? colors.danger : focused ? colors.accent : 'transparent',
          },
          multiline && styles.multiline,
          StyleSheet.flatten(style),
        )}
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
    minHeight: 50,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderWidth: 1,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
});
