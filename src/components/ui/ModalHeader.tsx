import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ModalHeaderProps {
  title: string;
  onCancel: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  confirmDisabled?: boolean;
}

/** Cancel · Title · Save bar used by editor sheets. */
export function ModalHeader({ title, onCancel, onConfirm, confirmLabel = 'Save', confirmDisabled }: ModalHeaderProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.bar, { borderBottomColor: colors.border }]}>
      <PressableScale onPress={onCancel} hitSlop={12} accessibilityLabel="Cancel" style={styles.side}>
        <Text variant="callout" tone="secondary">
          Cancel
        </Text>
      </PressableScale>
      <Text variant="calloutStrong" accessibilityRole="header" numberOfLines={1} style={styles.title} align="center">
        {title}
      </Text>
      <View style={[styles.side, styles.right]}>
        {onConfirm ? (
          <PressableScale onPress={onConfirm} disabled={confirmDisabled} hitSlop={12} accessibilityLabel={confirmLabel}>
            <Text variant="calloutStrong" color={colors.accent}>
              {confirmLabel}
            </Text>
          </PressableScale>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    paddingHorizontal: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  side: { width: 76 },
  right: { alignItems: 'flex-end' },
  title: { flex: 1 },
});
