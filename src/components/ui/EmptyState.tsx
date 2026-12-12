import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { Button } from './Button';
import { Doodle, type DoodleName } from './Doodle';
import type { IconName } from './Icon';
import { Text } from './Text';

export interface EmptyStateProps {
  doodle: DoodleName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Icon on the action button (defaults to plus, for "add" actions). */
  actionIcon?: IconName;
  compact?: boolean;
}

export function EmptyState({ doodle, title, message, actionLabel, onAction, actionIcon = 'plus', compact }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, compact && styles.compact]}>
      <View
        style={[styles.badge, compact && styles.badgeCompact, { backgroundColor: colors.surface }]}
        accessible={false}
        importantForAccessibility="no-hide-descendants">
        <Doodle name={doodle} size={compact ? 44 : 60} />
      </View>
      <View style={styles.text} accessible accessibilityLabel={`${title}. ${message}`}>
        <Text variant={compact ? 'bodyStrong' : 'title3'} align="center">
          {title}
        </Text>
        <Text variant="footnote" tone="secondary" align="center">
          {message}
        </Text>
      </View>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} size="sm" variant="soft" icon={actionIcon} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: space.md, paddingVertical: space.xxxl, paddingHorizontal: space.xl },
  compact: { paddingVertical: space.xl, gap: space.sm + 2 },
  badge: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' },
  badgeCompact: { width: 68, height: 68, borderRadius: 34 },
  text: { gap: space.xs, maxWidth: 300 },
});
