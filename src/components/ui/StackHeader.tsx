import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { IconButton } from './IconButton';
import { Text } from './Text';

/** Round back button + centered title for pushed (non-tab) screens. */
export function StackHeader({ title, right }: { title: string; right?: ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + space.sm, backgroundColor: colors.background }]}>
      <View style={styles.side}>
        <IconButton
          icon="chevronLeft"
          variant="circle"
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </View>
      <Text variant="bodyStrong" accessibilityRole="header" style={styles.title} align="center" numberOfLines={1}>
        {title}
      </Text>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xl, paddingBottom: space.sm, minHeight: 64 },
  side: { width: 56 },
  right: { alignItems: 'flex-end' },
  title: { flex: 1, paddingVertical: space.md },
});
