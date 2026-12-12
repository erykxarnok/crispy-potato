import type { ReactNode } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  iconColor?: string;
  value?: string;
  onPress?: () => void;
  right?: ReactNode;
  destructive?: boolean;
  showChevron?: boolean;
  accessibilityHint?: string;
}

export function ListRow({ title, subtitle, icon, iconColor, value, onPress, right, destructive, showChevron, accessibilityHint }: ListRowProps) {
  const { colors } = useTheme();
  const tint = destructive ? colors.danger : (iconColor ?? colors.accent);
  const body = (
    <View style={styles.row}>
      {icon ? (
        <View style={[styles.iconWrap, { backgroundColor: destructive ? colors.dangerSoft : colors.surfaceMuted }]}>
          <Icon name={icon} size={18} color={tint} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Text variant="callout" tone={destructive ? 'danger' : 'primary'}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="footnote" tone="tertiary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="callout" tone="secondary" numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {right}
      {showChevron ?? !!onPress ? <Icon name="chevronRight" size={18} color={colors.textTertiary} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <PressableScale
      onPress={onPress}
      activeScale={0.99}
      activeOpacity={0.6}
      accessibilityLabel={value ? `${title}, ${value}` : title}
      accessibilityHint={accessibilityHint}>
      {body}
    </PressableScale>
  );
}

export function ToggleRow({
  title,
  subtitle,
  icon,
  value,
  onValueChange,
  disabled,
}: {
  title: string;
  subtitle?: string;
  icon?: IconName;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      icon={icon}
      showChevron={false}
      right={
        <Switch
          value={value}
          disabled={disabled}
          accessibilityLabel={title}
          onValueChange={(v) => {
            haptics.selection();
            onValueChange(v);
          }}
          trackColor={{ false: colors.surfacePressed, true: colors.accent }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={colors.surfacePressed}
        />
      }
    />
  );
}

/** Groups rows into an inset card with hairline separators. */
export function ListGroup({ children, title, footer }: { children: ReactNode; title?: string; footer?: string }) {
  const { colors } = useTheme();
  const items = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return (
    <View style={styles.group}>
      {title ? (
        <Text variant="overline" tone="tertiary" style={styles.groupTitle}>
          {title}
        </Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {items.map((child, i) => (
          <View key={i}>
            {i > 0 ? <View style={[styles.separator, { backgroundColor: colors.border }]} /> : null}
            {child}
          </View>
        ))}
      </View>
      {footer ? (
        <Text variant="footnote" tone="tertiary" style={styles.groupTitle}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 54, paddingHorizontal: space.lg, paddingVertical: space.sm },
  iconWrap: { width: 32, height: 32, borderRadius: radius.sm + 1, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 1 },
  group: { gap: space.sm },
  groupTitle: { paddingHorizontal: space.xs },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: space.lg },
});
