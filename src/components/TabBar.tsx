import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { haptics } from '@/services/haptics';
import { useTimerStore } from '@/state/timerStore';
import { useTheme } from '@/theme/theme';
import { radius, space, TAB_BAR_HEIGHT } from '@/theme/tokens';

import { Icon, type IconName } from './ui/Icon';
import { PressableScale } from './ui/PressableScale';
import { Text } from './ui/Text';

const TAB_META: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Today', icon: 'today' },
  tasks: { label: 'Tasks', icon: 'tasks' },
  matrix: { label: 'Matrix', icon: 'matrix' },
  planner: { label: 'Planner', icon: 'planner' },
  focus: { label: 'Focus', icon: 'focus' },
};

export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  const timerRunning = useTimerStore((s) => s.state.status === 'running');

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, space.sm) },
      ]}>
      {state.routes.map((route, index) => {
        const meta = TAB_META[route.name];
        if (!meta) return null;
        const focused = index === state.index;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            haptics.selection();
            navigateToTab(route.key);
          }
        };
        return (
          <TabItem
            key={route.key}
            label={meta.label}
            icon={meta.icon}
            focused={focused}
            badge={route.name === 'focus' && timerRunning}
            onPress={onPress}
            position={`${index + 1} of ${state.routes.length}`}
          />
        );
      })}
    </View>
  );
}

function TabItem({
  label,
  icon,
  focused,
  badge,
  onPress,
  position,
}: {
  label: string;
  icon: IconName;
  focused: boolean;
  badge: boolean;
  onPress: () => void;
  position: string;
}) {
  const { colors } = useTheme();
  const active = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    active.value = withTiming(focused ? 1 : 0, { duration: 180 });
  }, [focused, active]);

  const pill = useAnimatedStyle(() => ({
    opacity: active.value,
    transform: [{ scaleX: withSpring(0.6 + 0.4 * active.value, { damping: 16, stiffness: 220 }) }],
  }));
  const tint = focused ? colors.accent : colors.textTertiary;

  return (
    <PressableScale
      onPress={onPress}
      activeScale={0.92}
      activeOpacity={1}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={`${label}${badge ? ', timer running' : ''}, tab ${position}`}
      style={styles.item}>
      <View style={styles.iconWrap}>
        <Animated.View style={[styles.pill, { backgroundColor: colors.accentSoft }, pill]} />
        <Icon name={icon} size={22} color={tint} strokeWidth={focused ? 2 : 1.8} />
        {badge ? <View style={[styles.badge, { backgroundColor: colors.accent, borderColor: colors.surface }]} /> : null}
      </View>
      <Text variant="caption" color={tint} style={focused ? styles.labelActive : undefined}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space.xs + 2,
    minHeight: TAB_BAR_HEIGHT,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 2 },
  iconWrap: { width: 54, height: 30, alignItems: 'center', justifyContent: 'center' },
  pill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: radius.pill },
  badge: { position: 'absolute', top: 2, right: 12, width: 9, height: 9, borderRadius: 5, borderWidth: 2 },
  labelActive: { fontWeight: '600' },
});
