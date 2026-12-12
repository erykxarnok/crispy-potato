import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { elevation, hitSlop, radius } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

/**
 * plain: icon only. circle: the white round button that sits on the canvas (back, bell).
 * soft: a quiet round button for use on white cards. accent: teal. pink: the pastel "+" button.
 * outline: a bordered ring (the "play" buttons in lists).
 */
export type IconButtonVariant = 'plain' | 'circle' | 'soft' | 'accent' | 'pink' | 'outline';

export interface IconButtonProps {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  variant?: IconButtonVariant;
  size?: number;
  iconSize?: number;
  color?: string;
  disabled?: boolean;
  /** Small attention dot in the top-right corner. */
  dot?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  variant = 'plain',
  size,
  iconSize,
  color,
  disabled,
  dot,
  style,
}: IconButtonProps) {
  const { colors, scheme } = useTheme();
  const box = size ?? (variant === 'circle' ? 50 : 40);
  const glyph = iconSize ?? Math.round(box * (variant === 'plain' ? 0.52 : 0.42));
  const look = {
    plain: { bg: 'transparent', fg: colors.text, border: 'transparent' },
    circle: { bg: colors.surface, fg: colors.text, border: scheme === 'dark' ? colors.border : colors.surface },
    soft: { bg: colors.surfaceMuted, fg: colors.text, border: colors.surfaceMuted },
    accent: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    pink: { bg: colors.selected.bg, fg: colors.selected.ink, border: colors.selected.bg },
    outline: { bg: 'transparent', fg: colors.text, border: colors.text },
  }[variant];
  return (
    <PressableScale
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      activeScale={0.92}
      style={[
        styles.base,
        {
          width: box,
          height: box,
          backgroundColor: look.bg,
          borderColor: look.border,
          borderWidth: variant === 'outline' ? 1.5 : variant === 'plain' ? 0 : 1,
        },
        variant === 'circle' && scheme === 'light' && elevation(colors, 1),
        style,
      ]}>
      <Icon name={icon} size={glyph} color={color ?? look.fg} strokeWidth={variant === 'accent' ? 2.2 : 1.9} />
      {dot ? <View style={[styles.dot, { backgroundColor: colors.highlight, borderColor: look.bg === 'transparent' ? colors.background : look.bg }]} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  dot: { position: 'absolute', top: 2, right: 2, width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
});
