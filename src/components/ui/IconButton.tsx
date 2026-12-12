import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { hitSlop, radius } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

export interface IconButtonProps {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  variant?: 'plain' | 'filled' | 'accent';
  size?: number;
  iconSize?: number;
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  variant = 'plain',
  size = 40,
  iconSize = 21,
  color,
  disabled,
  style,
}: IconButtonProps) {
  const { colors } = useTheme();
  const bg = variant === 'filled' ? colors.surfaceMuted : variant === 'accent' ? colors.accent : 'transparent';
  const fg = color ?? (variant === 'accent' ? colors.onAccent : colors.text);
  return (
    <PressableScale
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      activeScale={0.92}
      style={[styles.base, { width: size, height: size, borderRadius: radius.pill, backgroundColor: bg }, style]}>
      <Icon name={icon} size={iconSize} color={fg} strokeWidth={variant === 'accent' ? 2.2 : 1.8} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
});
