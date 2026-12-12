import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Icon, type IconName } from '../ui/Icon';
import { Text } from '../ui/Text';

export interface StatTileProps {
  label: string;
  value: string;
  /** Small line under the value ("of 6 due", "best: 2h"). */
  detail?: string;
  /** Signed percent change vs a named period; null = no baseline to compare. */
  delta?: { percent: number | null; period: string } | null;
  icon?: IconName;
}

/** Label · value · optional delta, per the stat-tile contract. */
export function StatTile({ label, value, detail, delta, icon }: StatTileProps) {
  const { colors } = useTheme();
  const pct = delta?.percent ?? null;
  const up = pct !== null && pct > 0;
  const down = pct !== null && pct < 0;
  const deltaText =
    delta == null ? null : pct === null ? `No data ${delta.period}` : pct === 0 ? `Same as ${delta.period}` : `${up ? '+' : ''}${pct}% vs ${delta.period}`;
  return (
    <View
      style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessible
      accessibilityLabel={`${label}: ${value}${detail ? `, ${detail}` : ''}${deltaText ? `, ${deltaText}` : ''}`}>
      <View style={styles.labelRow}>
        {icon ? <Icon name={icon} size={14} color={colors.textTertiary} strokeWidth={2} /> : null}
        <Text variant="caption" tone="secondary" numberOfLines={1} style={styles.flex}>
          {label}
        </Text>
      </View>
      <Text variant="metric" style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {detail ? (
        <Text variant="caption" tone="tertiary" numberOfLines={1}>
          {detail}
        </Text>
      ) : null}
      {deltaText ? (
        <View style={styles.deltaRow}>
          {up || down ? (
            <Icon name={up ? 'chevronUp' : 'chevronDown'} size={12} color={up ? colors.success : colors.textSecondary} strokeWidth={2.6} />
          ) : null}
          <Text variant="caption" tone={up ? 'success' : 'tertiary'} numberOfLines={1}>
            {deltaText}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flexGrow: 1, flexBasis: '45%', minWidth: 140, padding: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, gap: 2 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  flex: { flex: 1 },
  // Big standalone values use proportional figures.
  value: { fontVariant: [], marginTop: space.xs },
  deltaRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 },
});
