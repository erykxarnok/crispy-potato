import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Text } from './ui';
import { color, font, radius, space } from '@/theme';

export function Field({ label, error, hint, ...props }: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: space.xs + 2 }}>
      <Text variant="label">{label}</Text>
      <TextInput
        aria-label={label}
        placeholderTextColor={color.muted}
        selectionColor={color.accent}
        {...props}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, props.multiline && styles.multiline, focused && { borderColor: color.accent }, !!error && { borderColor: color.danger }]}
      />
      {error ? <Text variant="small" tone="danger" role="alert">{error}</Text> : hint ? <Text variant="small" tone="muted">{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 50, borderRadius: radius.m, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, color: color.text, fontFamily: font.body, fontSize: 16, paddingHorizontal: space.l, paddingVertical: space.m },
  multiline: { minHeight: 130, textAlignVertical: 'top' },
});
