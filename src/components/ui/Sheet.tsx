import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Text } from './Text';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
}

/** Lightweight bottom sheet for quick choices (move to quadrant, pick a task, sort). */
export function Sheet({ visible, onClose, title, subtitle, children }: SheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // True from opening until the closing animation ends, so the panel can slide out before unmounting.
  const [open, setOpen] = useState(visible);
  const progress = useSharedValue(0);

  if (visible && !open) setOpen(true);

  useEffect(() => {
    if (visible) {
      progress.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
    } else if (open) {
      // Only after a real open: a redundant setOpen(false) left queued from mount can make React
      // drop the render-time setOpen(true) above, and the sheet would never appear.
      progress.value = withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) }, (finished) => {
        if (finished) scheduleOnRN(setOpen, false);
      });
    }
  }, [visible, open, progress]);

  const backdrop = useAnimatedStyle(() => ({ opacity: progress.value }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * 420 }] }));

  if (!visible && !open) return null;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      <View style={styles.anchor} pointerEvents="box-none">
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.panel,
            { backgroundColor: colors.surface, paddingBottom: insets.bottom + space.lg, maxHeight: height * 0.82 },
            panel,
          ]}>
          <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
          {title ? (
            <View style={styles.header}>
              <Text variant="title2" accessibilityRole="header">
                {title}
              </Text>
              {subtitle ? (
                <Text variant="footnote" tone="secondary">
                  {subtitle}
                </Text>
              ) : null}
            </View>
          ) : null}
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  anchor: { flex: 1, justifyContent: 'flex-end' },
  panel: { borderTopLeftRadius: radius.xl + 2, borderTopRightRadius: radius.xl + 2, paddingTop: space.sm + 2 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: space.lg },
  header: { paddingHorizontal: space.xl + 2, gap: space.xs, marginBottom: space.lg },
  body: { paddingHorizontal: space.xl + 2, gap: space.sm },
});
