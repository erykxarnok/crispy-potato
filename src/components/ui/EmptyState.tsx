import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function EmptyState({ icon, title, message, actionLabel, onAction, compact }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, compact && styles.compact]} accessible accessibilityLabel={`${title}. ${message}`}>
      <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
        <Icon name={icon} size={compact ? 20 : 24} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <Text variant={compact ? 'calloutStrong' : 'title3'} align="center">
          {title}
        </Text>
        <Text variant="footnote" tone="secondary" align="center">
          {message}
        </Text>
      </View>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} size="sm" variant="secondary" icon="plus" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: space.md, paddingVertical: space.xxxl, paddingHorizontal: space.xl },
  compact: { paddingVertical: space.xl, gap: space.sm },
  badge: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  text: { gap: space.xs, maxWidth: 300 },
});
