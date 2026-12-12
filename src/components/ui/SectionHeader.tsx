import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface SectionHeaderProps {
  title: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
  right?: ReactNode;
}

export function SectionHeader({ title, detail, actionLabel, onAction, right }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.titleRow}>
        <Text variant="title3" accessibilityRole="header">
          {title}
        </Text>
        {detail ? (
          <Text variant="subhead" tone="tertiary">
            {detail}
          </Text>
        ) : null}
      </View>
      {right}
      {actionLabel && onAction ? (
        <PressableScale onPress={onAction} accessibilityLabel={actionLabel} hitSlop={10}>
          <Text variant="subhead" tone="accent">
            {actionLabel}
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexShrink: 1 },
});
