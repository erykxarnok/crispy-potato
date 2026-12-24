import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from './Icon';
import { Row, Text } from './ui';
import { MAX_WIDTH, color, space } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  title?: string;
  /** Shows a back button that goes here when there is no earlier screen (for example after a web refresh). */
  back?: '/' | '/explore' | '/training' | '/profile' | '/welcome';
  headerAction?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function Screen({ children, title, back, headerAction, refreshing = false, onRefresh }: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.l, paddingBottom: insets.bottom + space.xxl }]}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.accent} colors={[color.accent]} progressBackgroundColor={color.surface} /> : undefined}
      >
        {back || headerAction ? (
          <Row style={{ justifyContent: 'space-between', marginHorizontal: -space.m }}>
            {back ? (
              <Pressable role="button" aria-label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace(back))} style={styles.iconButton}>
                <Icon name="back" />
              </Pressable>
            ) : <View />}
            {headerAction}
          </Row>
        ) : null}
        {title ? <Text variant="display">{title}</Text> : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.background },
  content: { flexGrow: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.l + 4, gap: space.xl },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
