import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { compactNumber, niceScale } from '@/lib/chart';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { Text } from '../ui/Text';

export interface ColumnDatum {
  key: string;
  /** Axis label (shown only where `showLabel` is true). */
  label: string;
  /** Long label for the readout and screen readers ("Mon, 7 Dec"). */
  longLabel: string;
  value: number;
  /** Replaces the formatted value in the readout (e.g. "No tasks due" for an empty day). */
  valueLabel?: string;
  showLabel?: boolean;
}

export interface ColumnChartProps {
  data: readonly ColumnDatum[];
  /** Formats a value for the readout, ticks use compact numbers. */
  format: (value: number) => string;
  /** Unit word for screen readers ("focus minutes"). */
  unit: string;
  /** Index emphasised before the user taps (usually the latest day). */
  defaultIndex?: number;
  height?: number;
  /** Fixed scale top (e.g. 100 for percentages). */
  maxValue?: number;
  tickFormat?: (value: number) => string;
}

const AXIS_WIDTH = 34;

/**
 * Single-series column chart. One column is emphasised (the latest by default, or the one the user
 * taps) and the readout above names it; the rest stay in the context grey. Every column is a
 * separate accessible element, and screens pair this with a table of the same numbers.
 */
export function ColumnChart({ data, format, unit, defaultIndex, height = 140, maxValue, tickFormat = compactNumber }: ColumnChartProps) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState<number | null>(null);
  const selected = Math.min(picked ?? defaultIndex ?? data.length - 1, data.length - 1);
  const max = Math.max(0, ...data.map((d) => d.value));
  const scale = maxValue !== undefined ? niceScale(maxValue, 2, maxValue) : niceScale(max);
  const current = data[selected];
  const barWidth = Math.min(24, Math.max(4, Math.floor(260 / Math.max(1, data.length)) - 2));

  return (
    <View style={styles.wrap}>
      {current ? (
        <View style={styles.readout} accessibilityLiveRegion="polite">
          <Text variant="title3" style={styles.readoutValue}>
            {current.valueLabel ?? format(current.value)}
          </Text>
          <Text variant="footnote" tone="secondary">
            {current.longLabel}
          </Text>
        </View>
      ) : null}

      <View style={[styles.plot, { height }]}>
        {/* Gridlines and ticks: solid hairlines, recessive. */}
        {scale.ticks.map((t) => (
          <View key={t} pointerEvents="none" style={[styles.gridRow, { bottom: (t / scale.max) * height - 7 }]}>
            <View style={[styles.gridLine, { backgroundColor: t === 0 ? colors.borderStrong : colors.border }]} />
            <Text variant="caption" tone="tertiary" style={styles.tick}>
              {tickFormat(t)}
            </Text>
          </View>
        ))}

        <View style={styles.columns}>
          {data.map((d, i) => {
            const isSelected = i === selected;
            const h = d.value > 0 ? Math.max(3, (d.value / scale.max) * height) : 0;
            return (
              <Pressable
                key={d.key}
                style={styles.slot}
                onPress={() => {
                  haptics.selection();
                  setPicked(i);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${d.longLabel}: ${d.valueLabel ?? `${format(d.value)} ${unit}`}`}>
                <View
                  style={[
                    styles.bar,
                    { height: h, width: barWidth, backgroundColor: isSelected ? colors.chart.mark : colors.chart.context },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.labels} importantForAccessibility="no-hide-descendants">
        {data.map((d, i) => (
          <View key={d.key} style={styles.labelSlot}>
            {d.showLabel !== false ? (
              <Text variant="caption" tone={i === selected ? 'primary' : 'tertiary'} numberOfLines={1} style={styles.label}>
                {d.label}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  readout: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  readoutValue: { fontVariant: ['tabular-nums'] },
  plot: { marginRight: AXIS_WIDTH, marginTop: space.sm },
  gridRow: { position: 'absolute', left: 0, right: -AXIS_WIDTH, height: 14, flexDirection: 'row', alignItems: 'center' },
  gridLine: { flex: 1, height: StyleSheet.hairlineWidth },
  tick: { width: AXIS_WIDTH, textAlign: 'right', fontVariant: ['tabular-nums'], fontSize: 11 },
  columns: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end' },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  // 4px rounded data-end, square at the baseline.
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  labels: { flexDirection: 'row', marginRight: AXIS_WIDTH, height: 16 },
  // Labels may be wider than their column (hour charts): centre them on the column and let them overflow.
  labelSlot: { flex: 1, alignItems: 'center', overflow: 'visible' },
  label: { position: 'absolute', width: 56, fontSize: 11, textAlign: 'center' },
});
