import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.center} accessible accessibilityLabel={label} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <Icon name="alert" size={26} color={colors.danger} />
      <Text variant="calloutStrong" align="center">
        Something went wrong
      </Text>
      <Text variant="footnote" tone="secondary" align="center" style={styles.message}>
        {message}
      </Text>
      {onRetry ? <Button label="Try again" onPress={onRetry} variant="secondary" size="sm" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.xl },
  message: { maxWidth: 300 },
});
