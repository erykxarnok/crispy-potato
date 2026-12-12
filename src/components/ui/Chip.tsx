import { StyleSheet, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space, type Pastel } from '@/theme/tokens';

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
  /** Pastel fill used when selected (defaults to the pink "selected" pastel). */
  tint?: Pastel;
  /** Always filled with the tint (category-style chips), outlined only when no tint. */
  filled?: boolean;
  /** Chip drawn on a pastel tile: idle chips get a translucent white fill instead of a border. */
  onTint?: boolean;
  accessibilityLabel?: string;
}

/** Pill chip: outlined when idle, pastel-filled when selected. */
export function Chip({ label, selected = false, onPress, icon, dotColor, tint, filled, onTint, accessibilityLabel }: ChipProps) {
  const { colors, scheme } = useTheme();
  const fill = tint ?? colors.selected;
  const solid = selected || (filled && !!tint);
  const idleOnTint = scheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.55)';
  const fg = solid ? fill.ink : colors.text;
  const content = (
    <View
      style={[
        styles.chip,
        solid
          ? { backgroundColor: fill.bg, borderColor: fill.bg }
          : onTint
            ? { backgroundColor: idleOnTint, borderColor: 'transparent' }
            : { backgroundColor: 'transparent', borderColor: colors.borderStrong },
      ]}>
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      {icon ? <Icon name={icon} size={15} color={fg} strokeWidth={2} /> : null}
      <Text variant="subhead" color={fg} numberOfLines={1} style={styles.label}>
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
    height: 36,
    paddingHorizontal: space.md + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  label: { fontWeight: '400' },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
