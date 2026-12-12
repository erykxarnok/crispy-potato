import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Scale while pressed (1 disables the effect). */
  activeScale?: number;
  /** Opacity while pressed. */
  activeOpacity?: number;
}

/** Pressable with a subtle spring scale and fade, the base of every tappable surface. */
export function PressableScale({
  style,
  children,
  activeScale = 0.97,
  activeOpacity = 0.85,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableScaleProps) {
  const pressed = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - activeScale) * pressed.value }],
    opacity: 1 - (1 - activeOpacity) * pressed.value,
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={(e) => {
        pressed.value = withTiming(1, { duration: 90 });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.value = withSpring(0, { damping: 18, stiffness: 260 });
        onPressOut?.(e);
      }}
      style={[style, animatedStyle, disabled && { opacity: 0.45 }]}
      {...rest}>
      {children}
    </AnimatedPressable>
  );
}
