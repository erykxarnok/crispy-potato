import { StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { haptics } from '@/services/haptics';
import { useTimerStore } from '@/state/timerStore';
import { useTheme } from '@/theme/theme';
import { elevation, radius, space, TAB_BAR_HEIGHT } from '@/theme/tokens';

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

/** Floating white pill; the active tab expands into a teal pill with its label. */
export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors, scheme } = useTheme();
  const timerRunning = useTimerStore((s) => s.state.status === 'running');

  return (
    <View style={[styles.wrap, { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, space.md) }]}>
      <View
        accessibilityRole="tablist"
        style={[
          styles.bar,
          { backgroundColor: colors.surface },
          scheme === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border } : elevation(colors, 2),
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
  const tint = focused ? colors.onAccent : colors.textSecondary;
  return (
    <PressableScale
      onPress={onPress}
      activeScale={0.93}
      activeOpacity={1}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={`${label}${badge ? ', timer running' : ''}, tab ${position}`}
      style={[styles.item, focused && [styles.itemActive, { backgroundColor: colors.accent }]]}>
      <View>
        <Icon name={icon} size={22} color={tint} strokeWidth={focused ? 2 : 1.8} />
        {badge ? (
          <View style={[styles.badge, { backgroundColor: colors.highlight, borderColor: focused ? colors.accent : colors.surface }]} />
        ) : null}
      </View>
      {focused ? (
        <Text variant="subhead" color={tint} numberOfLines={1}>
          {label}
        </Text>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.lg, paddingTop: space.xs },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: TAB_BAR_HEIGHT,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
  },
  item: {
    height: 48,
    minWidth: 48,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  itemActive: { paddingHorizontal: space.lg },
  badge: { position: 'absolute', top: -2, right: -3, width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
});
