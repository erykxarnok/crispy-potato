import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { elevation, radius, space } from '@/theme/tokens';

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

/** A white pill showing its current value (date, time), with an optional clear button. */
export function ValueButton({ icon, label, value, placeholder, onPress, onClear, tone = 'default' }: ValueButtonProps) {
  const { colors, scheme } = useTheme();
  const fg = value ? (tone === 'danger' ? colors.danger : colors.text) : colors.textTertiary;
  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.surface },
        scheme === 'light' ? elevation(colors, 1) : { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
      ]}>
      <PressableScale onPress={onPress} activeScale={0.99} style={styles.main} accessibilityLabel={`${label}: ${value ?? placeholder}`}>
        <View style={[styles.iconWrap, { backgroundColor: value ? colors.pastel.sky.bg : colors.surfaceMuted }]}>
          <Icon name={icon} size={16} color={value ? colors.pastel.sky.ink : colors.textSecondary} />
        </View>
        <Text variant="callout" color={fg} numberOfLines={1} style={styles.text}>
          {value ?? placeholder}
        </Text>
      </PressableScale>
      {value && onClear ? (
        <PressableScale onPress={onClear} hitSlop={10} accessibilityLabel={`Clear ${label}`} style={styles.clear}>
          <Icon name="close" size={16} color={colors.textSecondary} />
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, minHeight: 52 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm + 2, paddingLeft: space.sm, paddingRight: space.md, paddingVertical: space.sm },
  iconWrap: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  clear: { paddingRight: space.lg, paddingLeft: space.xs },
});
