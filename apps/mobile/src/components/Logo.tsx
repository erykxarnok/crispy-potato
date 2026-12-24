import Svg, { Path } from 'react-native-svg';

import { color } from '@/theme';

/** Same drawing as assets/logo.svg. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="STRIKECODE logo" role="img">
      <Path fill={color.accent} transform="translate(37 5) skewX(-18)" d="M0 0H58L52 19H20V35H58V90H0L6 71H38V55H0Z" />
    </Svg>
  );
}
