import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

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

/** ← value → in a bordered pill. */
export function Stepper({ value, onChange, min, max, step = 1, format, label }: StepperProps) {
  const { colors } = useTheme();
  const text = format ? format(value) : String(value);
  return (
    <View
      style={[styles.wrap, { borderColor: colors.border }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + step));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - step));
      }}>
      <IconButton icon="minus" variant="soft" size={32} iconSize={16} accessibilityLabel={`Decrease ${label}`} disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} />
      <Text variant="calloutStrong" style={styles.value} align="center">
        {text}
      </Text>
      <IconButton icon="plus" variant="soft" size={32} iconSize={16} accessibilityLabel={`Increase ${label}`} disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, borderWidth: 1, padding: 3 },
  value: { minWidth: 62, fontVariant: ['tabular-nums'] },
});
