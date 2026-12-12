import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { niceScale } from '@/lib/chart';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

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

export interface ChartReference {
  value: number;
  /** Name and number, shown at the line's end ("Avg 42m"). */
  label: string;
  /** Spoken description ("Daily average: 42 minutes"). */
  accessibilityLabel: string;
}

export interface ColumnChartProps {
  data: readonly ColumnDatum[];
  /** Formats a value for the readout. */
  format: (value: number) => string;
  /** Short form for the label above the emphasised column (defaults to `format`). */
  shortFormat?: (value: number) => string;
  /** Unit word for screen readers ("of focus"). */
  unit: string;
  /** Index emphasised before the user taps (usually the latest day). */
  defaultIndex?: number;
  /** Height of the bar area. */
  height?: number;
  /** Fixed scale top (e.g. 100 for percentages). */
  maxValue?: number;
  /** Optional dashed reference line (average, overall rate). */
  reference?: ChartReference | null;
}

/** Room above the tallest bar for its value label. */
const LABEL_ROOM = 24;
const MAX_BAR = 24;
const PILL_LABELS_MAX = 7;

/**
 * Single-series column chart in the app's soft style. One column is emphasised (the latest by
 * default, or the one the user taps): it takes the accent mark colour and a direct value label;
 * the rest stay in the context grey. A labelled dashed line can mark an average. Every column is a
 * separate accessible element, and screens pair this with a table of the same numbers.
 */
export function ColumnChart({ data, format, shortFormat = format, unit, defaultIndex, height = 140, maxValue, reference }: ColumnChartProps) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const selected = Math.min(picked ?? defaultIndex ?? data.length - 1, data.length - 1);
  const max = Math.max(0, ...data.map((d) => d.value), reference?.value ?? 0);
  const scaleMax = maxValue !== undefined ? maxValue : niceScale(max).max;
  const current = data[selected];
  const slot = width > 0 ? width / Math.max(1, data.length) : 0;
  const barWidth = Math.max(3, Math.min(MAX_BAR, Math.floor(slot * 0.62)));
  const pillLabels = data.length <= PILL_LABELS_MAX && data.every((d) => d.showLabel !== false);
  const barHeight = (value: number) => (value > 0 ? Math.max(4, (value / scaleMax) * height) : 0);
  const refBottom = reference && reference.value > 0 ? Math.min(height, (reference.value / scaleMax) * height) : null;

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={styles.wrap}>
      {current ? (
        <View style={styles.readout} accessibilityLiveRegion="polite">
          <Text variant="title3" style={styles.tabular}>
            {current.valueLabel ?? format(current.value)}
          </Text>
          <Text variant="footnote" tone="secondary" numberOfLines={1} style={styles.flex}>
            {current.longLabel}
          </Text>
        </View>
      ) : null}

      <View style={{ height: height + LABEL_ROOM }} onLayout={onLayout}>
        {/* Baseline: one solid hairline, recessive. */}
        <View pointerEvents="none" style={[styles.baseline, { backgroundColor: colors.border }]} />

        <View style={styles.columns}>
          {data.map((d, i) => {
            const isSelected = i === selected;
            const h = barHeight(d.value);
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
                {isSelected && d.value > 0 && d.valueLabel === undefined ? (
                  <View style={[styles.barLabel, { bottom: h + 4 }]}>
                    <Text variant="caption" style={styles.barLabelText} numberOfLines={1}>
                      {shortFormat(d.value)}
                    </Text>
                  </View>
                ) : null}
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

        {reference && refBottom !== null ? (
          <View
            pointerEvents="none"
            style={[styles.refRow, { bottom: refBottom - 9 }]}
            accessible
            accessibilityLabel={reference.accessibilityLabel}>
            <View style={[styles.refTag, { backgroundColor: colors.text }]}>
              <Text variant="caption" color={colors.background} style={styles.refText} numberOfLines={1}>
                {reference.label}
              </Text>
            </View>
            <View style={[styles.refArrow, { borderLeftColor: colors.text }]} />
            <Svg height={2} style={styles.flex} accessible={false}>
              <Line x1="0" y1="1" x2="100%" y2="1" stroke={colors.textSecondary} strokeWidth={1.5} strokeDasharray="6 4" />
            </Svg>
          </View>
        ) : null}
      </View>

      <View style={[styles.labels, pillLabels && styles.pillRow]} importantForAccessibility="no-hide-descendants">
        {data.map((d, i) => {
          const isSelected = i === selected;
          if (pillLabels) {
            return (
              <View key={d.key} style={styles.pillSlot}>
                <View
                  style={[
                    styles.pill,
                    isSelected
                      ? { backgroundColor: colors.pastel.sky.bg, borderColor: colors.pastel.sky.bg }
                      : { borderColor: colors.border },
                  ]}>
                  <Text variant="caption" color={isSelected ? colors.pastel.sky.ink : colors.textSecondary} numberOfLines={1} style={styles.pillText}>
                    {d.label}
                  </Text>
                </View>
              </View>
            );
          }
          const edge = i === 0 ? styles.labelStart : i === data.length - 1 ? styles.labelEnd : null;
          return (
            <View key={d.key} style={styles.labelSlot}>
              {d.showLabel !== false ? (
                <View style={[styles.label, edge]}>
                  <Text variant="caption" tone={isSelected ? 'primary' : 'tertiary'} numberOfLines={1} style={[styles.labelText, edge && styles.labelTextEdge]}>
                    {d.label}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  flex: { flex: 1 },
  readout: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  tabular: { fontVariant: ['tabular-nums'] },
  baseline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  columns: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end' },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  // 4px rounded data-end, square at the baseline.
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  // Labels can be wider than their column (hour charts): a fixed-width box centred on the column
  // lets them overflow it, which a one-line Text alone does not do on web.
  barLabel: { position: 'absolute', width: 64, alignItems: 'center' },
  barLabelText: { textAlign: 'center', fontWeight: '600', fontVariant: ['tabular-nums'] },
  refRow: { position: 'absolute', left: 0, right: 0, height: 18, flexDirection: 'row', alignItems: 'center' },
  refTag: { height: 18, paddingHorizontal: 7, borderRadius: radius.xs - 3, justifyContent: 'center' },
  refText: { fontSize: 11, lineHeight: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  refArrow: {
    width: 0,
    height: 0,
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderLeftWidth: 6,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    marginRight: 2,
  },
  labels: { flexDirection: 'row', height: 16 },
  pillRow: { height: 26 },
  pillSlot: { flex: 1, paddingHorizontal: 2 },
  pill: { height: 26, paddingHorizontal: 2, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 11 },
  labelSlot: { flex: 1, alignItems: 'center', overflow: 'visible' },
  label: { position: 'absolute', width: 56, alignItems: 'center' },
  // The first and last labels stay inside the chart instead of centring past its edges.
  labelStart: { left: 0, alignItems: 'flex-start' },
  labelEnd: { right: 0, alignItems: 'flex-end' },
  labelText: { fontSize: 11, textAlign: 'center' },
  labelTextEdge: { textAlign: 'auto' },
});
