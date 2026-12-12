import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  color?: string;
  size?: number;
}

/** Round completion control with an animated fill. */
export function Checkbox({ checked, onChange, label, color, size = 24 }: CheckboxProps) {
  const { colors } = useTheme();
  const tint = color ?? colors.accent;
  const progress = useSharedValue(checked ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(checked ? 1 : 0, { duration: 180 });
  }, [checked, progress]);

  const ring = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], ['transparent', tint]),
    borderColor: interpolateColor(progress.value, [0, 1], [colors.borderStrong, tint]),
  }));
  const mark = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: withSpring(progress.value > 0.5 ? 1 : 0.4, { damping: 14, stiffness: 300 }) }],
  }));

  return (
    <PressableScale
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      hitSlop={10}
      activeScale={0.88}
      onPress={() => {
        if (!checked) haptics.success();
        else haptics.selection();
        onChange(!checked);
      }}>
      <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, ring]}>
        <Animated.View style={mark}>
          <Icon name="check" size={size * 0.68} color={colors.onAccent} strokeWidth={2.6} />
        </Animated.View>
      </Animated.View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 1.75, alignItems: 'center', justifyContent: 'center' },
});
