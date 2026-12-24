import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Logo } from '@/components/Logo';
import { Text } from '@/components/ui';
import { color, space } from '@/theme';

/** Shown while the session and profile load. It starts exactly where the native splash image ends. */
export function LaunchScreen() {
  const [slow, setSlow] = useState(false);
  const strike = useSharedValue(0);
  useEffect(() => {
    void SplashScreen.hideAsync();
    strike.value = withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
    const timer = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(timer);
  }, [strike]);
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: strike.value }] }));

  return (
    <View style={styles.screen} aria-label="Loading STRIKECODE" aria-busy>
      <Logo size={144} />
      <Animated.View entering={FadeIn.duration(350)} style={{ alignItems: 'center', gap: space.s }}>
        <Text variant="display">STRIKECODE</Text>
        <Animated.View style={[styles.line, line]} />
        <Text variant="small" tone="muted">{slow ? 'Still connecting…' : 'Master the skill. Own the discipline.'}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl, backgroundColor: color.background },
  line: { width: 120, height: 3, backgroundColor: color.accent },
});
