import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';

import { Text } from './Text';

export function FormSection({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <View style={styles.wrap}>
      <Text variant="overline" tone="tertiary">
        {label}
      </Text>
      {children}
      {hint ? (
        <Text variant="caption" tone="tertiary">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm + 2 },
});
