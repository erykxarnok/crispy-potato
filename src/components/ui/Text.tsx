import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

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
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      style={[typography[variant], { color: color ?? toneColor[tone] }, align && { textAlign: align }, style]}
      {...rest}
    />
  );
}
