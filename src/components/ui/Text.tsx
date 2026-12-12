import { Text as RNText, StyleSheet, type TextProps as RNTextProps } from 'react-native';

import { applyFont } from '@/theme/fonts';
import { useTheme } from '@/theme/theme';
import { typography, type TypographyVariant } from '@/theme/tokens';

export type TextTone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'onAccent' | 'success' | 'warning' | 'danger';

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  tone?: TextTone;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

export function Text({ variant = 'body', tone = 'primary', color, align, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  const toneColor: Record<TextTone, string> = {
    primary: colors.text,
    secondary: colors.textSecondary,
    tertiary: colors.textTertiary,
    accent: colors.accent,
    onAccent: colors.onAccent,
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
  };
  const flat = StyleSheet.flatten([
    typography[variant],
    { color: color ?? toneColor[tone] },
    align && { textAlign: align },
    style,
  ]);
  return <RNText maxFontSizeMultiplier={1.6} style={applyFont(flat)} {...rest} />;
}
