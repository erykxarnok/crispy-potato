import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { IconButton } from './IconButton';
import { Text } from './Text';

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
  label: string;
}

export function Stepper({ value, onChange, min, max, step = 1, format, label }: StepperProps) {
  const { colors } = useTheme();
  const text = format ? format(value) : String(value);
  return (
    <View
      style={[styles.wrap, { backgroundColor: colors.surfaceMuted }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + step));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - step));
      }}>
      <IconButton icon="chevronLeft" size={32} iconSize={17} accessibilityLabel={`Decrease ${label}`} disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} />
      <Text variant="calloutStrong" style={styles.value} align="center">
        {text}
      </Text>
      <IconButton icon="chevronRight" size={32} iconSize={17} accessibilityLabel={`Increase ${label}`} disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, paddingHorizontal: space.xxs },
  value: { minWidth: 64, fontVariant: ['tabular-nums'] },
});
