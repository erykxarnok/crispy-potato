import { StyleSheet, View } from 'react-native';

import { QUADRANT_INFO, QUADRANTS, type Quadrant } from '@/domain/quadrants';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { QUADRANT_DOODLE } from '../matrix/quadrantArt';
import { Doodle } from '../ui/Doodle';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface QuadrantPickerProps {
  value: Quadrant | null;
  onChange: (value: Quadrant | null) => void;
}

/** 2×2 Eisenhower selector of pastel tiles with axis hints; tapping the selected quadrant clears it. */
export function QuadrantPicker({ value, onChange }: QuadrantPickerProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Eisenhower quadrant">
      <View style={styles.axisRow} importantForAccessibility="no-hide-descendants">
        {['Urgent', 'Not urgent'].map((axis) => (
          <View key={axis} style={styles.axisCell}>
            <View style={[styles.axisPill, { borderColor: colors.border }]}>
              <Text variant="caption" tone="secondary">
                {axis}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.grid}>
        {QUADRANTS.map((q) => {
          const info = QUADRANT_INFO[q];
          const tone = colors.quadrant[q];
          const selected = value === q;
          return (
            <PressableScale
              key={q}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${info.code} ${info.label}: ${info.description}`}
              activeScale={0.97}
              onPress={() => {
                haptics.selection();
                onChange(selected ? null : q);
              }}
              style={[styles.tile, { backgroundColor: tone.soft, borderColor: selected ? colors.text : 'transparent' }]}>
              <View style={styles.tileTop}>
                <Text variant="caption" color={tone.fg} style={styles.code}>
                  {info.code}
                </Text>
                {selected ? (
                  <View style={[styles.check, { backgroundColor: colors.text }]}>
                    <Icon name="check" size={13} color={colors.background} strokeWidth={2.8} />
                  </View>
                ) : null}
              </View>
              <Text variant="calloutStrong" color={colors.text}>
                {info.label}
              </Text>
              <Text variant="caption" color={tone.fg} numberOfLines={2} style={styles.description}>
                {info.description}
              </Text>
              <View style={styles.art} pointerEvents="none">
                <Doodle name={QUADRANT_DOODLE[q]} size={40} />
              </View>
            </PressableScale>
          );
        })}
      </View>
      <Text variant="footnote" tone="secondary">
        {value ? QUADRANT_INFO[value].guidance : 'Not sorted yet. Tap a quadrant to prioritize.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm + 2 },
  axisRow: { flexDirection: 'row', gap: space.sm },
  axisCell: { flex: 1, alignItems: 'center' },
  axisPill: { height: 26, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: radius.lg,
    borderWidth: 2,
    padding: space.md,
    gap: 2,
    minHeight: 112,
    overflow: 'hidden',
  },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 20 },
  code: { fontWeight: '700', letterSpacing: 0.4 },
  check: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  description: { paddingRight: 40 },
  art: { position: 'absolute', right: 6, bottom: 4 },
});
