import type { ReactNode } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { elevation, radius, space, type PastelName } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  /** Pastel tile behind the icon (defaults to a quiet grey tile). */
  pastel?: PastelName;
  value?: string;
  onPress?: () => void;
  right?: ReactNode;
  destructive?: boolean;
  showChevron?: boolean;
  /** Puts `right` on its own line below the title (wide controls such as steppers on narrow phones). */
  stackRight?: boolean;
  accessibilityHint?: string;
}

export function ListRow({ title, subtitle, icon, pastel, value, onPress, right, destructive, showChevron, stackRight, accessibilityHint }: ListRowProps) {
  const { colors } = useTheme();
  const tile = destructive
    ? { bg: colors.dangerSoft, ink: colors.danger }
    : pastel
      ? colors.pastel[pastel]
      : { bg: colors.surfaceMuted, ink: colors.text };
  const body = (
    <View style={[styles.row, stackRight && styles.rowWrap]}>
      {icon ? (
        <View style={[styles.iconWrap, { backgroundColor: tile.bg }]}>
          <Icon name={icon} size={19} color={tile.ink} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Text variant="callout" tone={destructive ? 'danger' : 'primary'} style={styles.title}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="footnote" tone="secondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="callout" tone="secondary" numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {stackRight ? null : right}
      {showChevron ?? !!onPress ? <Icon name="chevronRight" size={18} color={colors.textTertiary} /> : null}
      {stackRight && right ? <View style={styles.below}>{right}</View> : null}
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
  pastel,
  value,
  onValueChange,
  disabled,
}: {
  title: string;
  subtitle?: string;
  icon?: IconName;
  pastel?: PastelName;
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
      pastel={pastel}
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

/** Groups rows into a rounded white card with hairline separators. */
export function ListGroup({ children, title, footer }: { children: ReactNode; title?: string; footer?: string }) {
  const { colors, scheme } = useTheme();
  const items = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return (
    <View style={styles.group}>
      {title ? (
        <Text variant="title3" accessibilityRole="header" style={styles.groupTitle}>
          {title}
        </Text>
      ) : null}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface },
          scheme === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border } : elevation(colors, 1),
        ]}>
        {items.map((child, i) => (
          <View key={i}>
            {i > 0 ? <View style={[styles.separator, { backgroundColor: colors.border }]} /> : null}
            {child}
          </View>
        ))}
      </View>
      {footer ? (
        <Text variant="footnote" tone="secondary" style={styles.groupTitle}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingHorizontal: space.lg, paddingVertical: space.sm + 2 },
  iconWrap: { width: 38, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  rowWrap: { flexWrap: 'wrap' },
  text: { flex: 1, gap: 1 },
  title: { fontWeight: '500' },
  below: { width: '100%', alignItems: 'flex-end' },
  group: { gap: space.sm + 2 },
  groupTitle: { paddingHorizontal: space.xs },
  card: { borderRadius: radius.lg, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: space.lg + 38 + space.md },
});
