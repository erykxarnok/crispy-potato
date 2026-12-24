import Svg, { Path } from 'react-native-svg';

import { color as colors } from '@/theme';

// One stroke style on a 24-point grid. Decorative: the control around it carries the label.
const paths = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  explore: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  training: 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  profile: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM4 21c0-4 3.5-6 8-6s8 2 8 6',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  bookmark: 'M7 4h10v16l-5-4-5 4z',
  shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
  clock: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16zM12 8v4l3 2',
  flame: 'M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 1.5.5 2.500 1.500 3C10.500 9 10.500 6 12 3z',
  video: 'M4 6h11v12H4zM15 10.500l5-3v9l-5-3',
  alert: 'M12 4l9 16H3zM12 10v4M12 17v.5',
  play: 'M8 5l11 7-11 7z',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 22, color = colors.text, filled = false }: { name: IconName; size?: number; color?: string; filled?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <Path d={paths[name]} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill={filled ? color : 'none'} />
    </Svg>
  );
}
