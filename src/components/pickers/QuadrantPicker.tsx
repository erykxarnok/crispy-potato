import { StyleSheet, View } from 'react-native';

import { QUADRANT_INFO, QUADRANTS, type Quadrant } from '@/domain/quadrants';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

export interface QuadrantPickerProps {
  value: Quadrant | null;
  onChange: (value: Quadrant | null) => void;
}

/** 2×2 Eisenhower selector with axis hints; tapping the selected quadrant clears it. */
export function QuadrantPicker({ value, onChange }: QuadrantPickerProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Eisenhower quadrant">
      <View style={styles.axisRow}>
        <Text variant="caption" tone="tertiary" style={styles.axisCell}>
          Urgent
        </Text>
        <Text variant="caption" tone="tertiary" style={styles.axisCell}>
          Not urgent
        </Text>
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
              style={[
                styles.tile,
                { backgroundColor: selected ? tone.soft : colors.surfaceMuted, borderColor: selected ? tone.fg : 'transparent' },
              ]}>
              <View style={styles.tileTop}>
                <Text variant="caption" color={tone.fg} style={styles.code}>
                  {info.code}
                </Text>
                {selected ? <Icon name="check" size={16} color={tone.fg} strokeWidth={2.4} /> : null}
              </View>
              <Text variant="calloutStrong" color={selected ? tone.fg : colors.text}>
                {info.label}
              </Text>
              <Text variant="caption" tone="tertiary" numberOfLines={1}>
                {info.description}
              </Text>
            </PressableScale>
          );
        })}
      </View>
      <Text variant="caption" tone="tertiary">
        {value ? QUADRANT_INFO[value].guidance : 'Not sorted yet. Tap a quadrant to prioritize.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  axisRow: { flexDirection: 'row', gap: space.sm },
  axisCell: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: radius.md,
    borderWidth: 1.5,
    padding: space.md,
    gap: 2,
    minHeight: 84,
  },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontWeight: '700', letterSpacing: 0.6 },
});
