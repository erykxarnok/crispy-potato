import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ValueButtonProps {
  icon: IconName;
  label: string;
  value: string | null;
  placeholder: string;
  onPress: () => void;
  onClear?: () => void;
  tone?: 'default' | 'danger';
}

/** A tappable field showing its current value (date, time), with an optional clear button. */
export function ValueButton({ icon, label, value, placeholder, onPress, onClear, tone = 'default' }: ValueButtonProps) {
  const { colors } = useTheme();
  const fg = value ? (tone === 'danger' ? colors.danger : colors.text) : colors.textTertiary;
  return (
    <View style={[styles.wrap, { backgroundColor: colors.surfaceMuted }]}>
      <PressableScale onPress={onPress} activeScale={0.99} style={styles.main} accessibilityLabel={`${label}: ${value ?? placeholder}`}>
        <Icon name={icon} size={18} color={value ? colors.accent : colors.textTertiary} />
        <Text variant="callout" color={fg} numberOfLines={1} style={styles.text}>
          {value ?? placeholder}
        </Text>
      </PressableScale>
      {value && onClear ? (
        <PressableScale onPress={onClear} hitSlop={10} accessibilityLabel={`Clear ${label}`} style={styles.clear}>
          <Icon name="close" size={16} color={colors.textTertiary} />
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, minHeight: 46 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm + 2, paddingHorizontal: space.md + 2, paddingVertical: space.md },
  text: { flex: 1 },
  clear: { paddingHorizontal: space.md },
});
