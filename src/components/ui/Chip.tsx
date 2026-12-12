import { StyleSheet, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** Coloured dot before the label (categories). */
  dotColor?: string;
  /** Selected tint (defaults to accent). */
  tint?: string;
  accessibilityLabel?: string;
}

export function Chip({ label, selected = false, onPress, icon, dotColor, tint, accessibilityLabel }: ChipProps) {
  const { colors } = useTheme();
  const active = tint ?? colors.text;
  const fg = selected ? colors.surface : colors.textSecondary;
  const content = (
    <View
      style={[
        styles.chip,
        selected
          ? { backgroundColor: active, borderColor: active }
          : { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      {icon ? <Icon name={icon} size={15} color={fg} strokeWidth={2} /> : null}
      <Text variant="subhead" color={fg} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
  if (!onPress) return content;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      activeScale={0.95}
      onPress={() => {
        haptics.selection();
        onPress();
      }}>
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    height: 34,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
