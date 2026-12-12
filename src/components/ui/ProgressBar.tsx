import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

export function ProgressBar({ progress, color, height = 6, label }: { progress: number; color?: string; height?: number; label?: string }) {
  const { colors } = useTheme();
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={[styles.track, { height, backgroundColor: colors.surfaceMuted }]}>
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color ?? colors.accent }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { borderRadius: radius.pill, overflow: 'hidden', width: '100%' },
  fill: { height: '100%', borderRadius: radius.pill },
});
