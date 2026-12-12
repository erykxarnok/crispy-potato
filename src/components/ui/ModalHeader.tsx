import { StyleSheet, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { IconButton } from './IconButton';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ModalHeaderProps {
  title: string;
  onCancel: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  confirmDisabled?: boolean;
}

/** Close · Title · Save bar used by editor sheets. */
export function ModalHeader({ title, onCancel, onConfirm, confirmLabel = 'Save', confirmDisabled }: ModalHeaderProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.bar}>
      <View style={styles.side}>
        <IconButton icon="close" variant="soft" size={42} accessibilityLabel="Cancel" onPress={onCancel} />
      </View>
      <Text variant="bodyStrong" accessibilityRole="header" numberOfLines={1} style={styles.title} align="center">
        {title}
      </Text>
      <View style={[styles.side, styles.right]}>
        {onConfirm ? (
          <PressableScale
            onPress={() => {
              haptics.selection();
              onConfirm();
            }}
            disabled={confirmDisabled}
            hitSlop={10}
            accessibilityLabel={confirmLabel}
            style={[styles.confirm, { backgroundColor: colors.accent }]}>
            <Text variant="subhead" color={colors.onAccent}>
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
    height: 66,
    paddingHorizontal: space.lg,
  },
  side: { width: 84 },
  right: { alignItems: 'flex-end' },
  title: { flex: 1 },
  confirm: { height: 40, paddingHorizontal: space.lg + 2, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
