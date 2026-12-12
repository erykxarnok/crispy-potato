import { StyleSheet, View } from 'react-native';

import { QUADRANT_INFO, type Quadrant } from '@/domain/quadrants';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Text } from '../ui/Text';

export function QuadrantBadge({ quadrant, variant = 'short' }: { quadrant: Quadrant; variant?: 'short' | 'full' }) {
  const { colors } = useTheme();
  const info = QUADRANT_INFO[quadrant];
  const tone = colors.quadrant[quadrant];
  return (
    <View style={[styles.badge, { backgroundColor: tone.soft }]} accessibilityLabel={`${info.code}, ${info.label}`}>
      <Text variant="caption" color={tone.fg} style={styles.text}>
        {variant === 'full' ? `${info.code} · ${info.label}` : info.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: radius.xs, paddingHorizontal: space.sm - 2, paddingVertical: 2, alignSelf: 'flex-start' },
  text: { fontWeight: '600' },
});
