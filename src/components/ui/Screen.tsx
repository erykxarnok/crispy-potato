import type { ComponentRef, ReactNode, RefObject } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

export interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView (default true). */
  scroll?: boolean;
  /** The tab bar below already handles the bottom safe-area inset. */
  withTabBar?: boolean;
  /** Apply the top safe-area inset (false for modals that render their own header). */
  safeTop?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  header?: ReactNode;
  footer?: ReactNode;
  scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null>;
  scrollProps?: Omit<ScrollViewProps, 'children' | 'contentContainerStyle'>;
}

export const SCREEN_GUTTER = space.xl;

export function Screen({
  children,
  scroll = true,
  withTabBar = false,
  safeTop = true,
  contentStyle,
  header,
  footer,
  scrollRef,
  scrollProps,
}: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = withTabBar ? space.xxl : insets.bottom + space.xxl;
  const content = [styles.content, { paddingBottom: footer ? space.lg : bottom }, contentStyle];

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: safeTop ? insets.top : 0 }]}>
      {header}
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
          {...scrollProps}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, content]}>{children}</View>
      )}
      {footer ? <View style={{ paddingBottom: withTabBar ? 0 : insets.bottom }}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: space.xxl },
});
