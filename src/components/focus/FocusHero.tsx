import { useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Phase } from '@/domain/timer';
import { useTheme } from '@/theme/theme';
import { space, type PastelName } from '@/theme/tokens';

import { SCREEN_GUTTER } from '../ui/Screen';

/** Each phase gets its own pastel: pink for focus, mint for a short break, sky for a long one. */
export const PHASE_PASTEL: Record<Phase, PastelName> = {
  focus: 'pink',
  short_break: 'mint',
  long_break: 'sky',
};

const CURVE = 34;

/**
 * Edge-to-edge pastel panel with a curved bottom edge and a soft brushed ring behind the dial.
 * `top` holds the header row; `children` is the dial.
 */
export function FocusHero({ phase, top, dialSize, children }: { phase: Phase; top: ReactNode; dialSize: number; children: ReactNode }) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [height, setHeight] = useState(0);
  const fill = colors.pastel[PHASE_PASTEL[phase]].bg;
  const brush = scheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.45)';
  const ring = dialSize + 56;

  return (
    <View style={[styles.root, { paddingTop: insets.top + space.sm }]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {height > 0 ? (
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path d={`M0 0H${width}V${height - CURVE * 1.6}Q${width / 2} ${height + CURVE * 0.4} 0 ${height - CURVE * 1.6}Z`} fill={fill} />
        </Svg>
      ) : null}
      {top}
      <View style={styles.dialArea}>
        <Svg width={ring} height={ring} style={styles.brush} pointerEvents="none">
          <Circle
            cx={ring / 2}
            cy={ring / 2}
            r={ring / 2 - 10}
            stroke={brush}
            strokeWidth={16}
            fill="none"
          />
        </Svg>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginHorizontal: -SCREEN_GUTTER, paddingHorizontal: SCREEN_GUTTER, paddingBottom: CURVE + space.xxl, gap: space.lg },
  dialArea: { alignItems: 'center', justifyContent: 'center', paddingVertical: space.lg },
  brush: { position: 'absolute' },
});
