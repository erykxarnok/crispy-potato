import { memo, type ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * doFirst icon set: 24px grid, 1.8px rounded strokes, drawn from simple primitives so every icon
 * shares the same optical weight.
 */

type Draw = (color: string) => ReactNode;

function gearPath(cx = 12, cy = 12, teeth = 8, outer = 9.6, inner = 7.4): string {
  const step = (Math.PI * 2) / teeth;
  const top = step * 0.16;
  const base = step * 0.26;
  const pt = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const mid = i * step - Math.PI / 2;
    d += `${i === 0 ? 'M' : 'L'}${pt(inner, mid - base)} L${pt(outer, mid - top)} L${pt(outer, mid + top)} L${pt(inner, mid + base)} `;
    d += `A${inner} ${inner} 0 0 1 ${pt(inner, mid + step - base)} `;
  }
  return `${d}Z`;
}

const GEAR = gearPath();

const icons = {
  today: (c) => (
    <>
      <Circle cx={12} cy={12} r={4} />
      <Path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke={c} />
    </>
  ),
  tasks: () => (
    <>
      <Path d="M3.5 6.5l1.6 1.6 3-3.2M3.5 12.5l1.6 1.6 3-3.2" />
      <Path d="M11 6.5h9.5M11 12.5h9.5M11 18.5h9.5" />
      <Circle cx={5.6} cy={18.5} r={1.5} />
    </>
  ),
  matrix: () => (
    <>
      <Rect x={3.5} y={3.5} width={7} height={7} rx={1.8} />
      <Rect x={13.5} y={3.5} width={7} height={7} rx={1.8} />
      <Rect x={3.5} y={13.5} width={7} height={7} rx={1.8} />
      <Rect x={13.5} y={13.5} width={7} height={7} rx={1.8} />
    </>
  ),
  planner: () => (
    <>
      <Rect x={3.5} y={4.5} width={17} height={16} rx={2.6} />
      <Path d="M3.5 9.5h17M8 2.8v3.4M16 2.8v3.4M7.5 13.5h5M7.5 17h8" />
    </>
  ),
  focus: () => (
    <>
      <Circle cx={12} cy={13.5} r={7.5} />
      <Path d="M12 13.5V10M9.5 2.8h5M12 2.8V6M18.3 6.6l1.3-1.3" />
    </>
  ),
  plus: () => <Path d="M12 5v14M5 12h14" />,
  check: () => <Path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: () => <Path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  chevronRight: () => <Path d="M9.5 5.5L16 12l-6.5 6.5" />,
  chevronLeft: () => <Path d="M14.5 5.5L8 12l6.5 6.5" />,
  chevronDown: () => <Path d="M5.5 9.5L12 16l6.5-6.5" />,
  chevronUp: () => <Path d="M5.5 14.5L12 8l6.5 6.5" />,
  search: () => (
    <>
      <Circle cx={11} cy={11} r={6.5} />
      <Path d="M16 16l4.5 4.5" />
    </>
  ),
  settings: () => (
    <>
      <Path d={GEAR} />
      <Circle cx={12} cy={12} r={3} />
    </>
  ),
  filter: () => <Path d="M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z" />,
  sort: () => <Path d="M8 4v16M4.5 7.5L8 4l3.5 3.5M16 20V4M12.5 16.5L16 20l3.5-3.5" />,
  trash: () => (
    <>
      <Path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" />
      <Path d="M10 10.5v6M14 10.5v6" />
    </>
  ),
  edit: () => <Path d="M15.5 4.5l4 4L9 19H5v-4L15.5 4.5zM13.5 6.5l4 4" />,
  clock: () => (
    <>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M12 7.5V12l3 2" />
    </>
  ),
  flag: () => <Path d="M5.5 21V4M5.5 4.5h11l-2 4 2 4h-11" />,
  play: (c) => <Path d="M8 5.5v13l10.5-6.5L8 5.5z" fill={c} />,
  pause: (c) => (
    <>
      <Rect x={6.8} y={5.5} width={3.4} height={13} rx={1.2} fill={c} />
      <Rect x={13.8} y={5.5} width={3.4} height={13} rx={1.2} fill={c} />
    </>
  ),
  reset: () => <Path d="M4 4.5v5h5M5.1 14.5a7.5 7.5 0 1 0 1.6-7.6L4 9.5" />,
  skip: (c) => (
    <>
      <Path d="M6 5.5l9 6.5-9 6.5V5.5z" fill={c} />
      <Path d="M18 5.5v13" />
    </>
  ),
  chart: () => <Path d="M6 20v-6M12 20V5M18 20v-9M3.5 20.5h17" />,
  more: (c) => (
    <>
      <Circle cx={6} cy={12} r={1.6} fill={c} />
      <Circle cx={12} cy={12} r={1.6} fill={c} />
      <Circle cx={18} cy={12} r={1.6} fill={c} />
    </>
  ),
  tag: () => (
    <>
      <Path d="M3.5 12.5v-8a1 1 0 0 1 1-1h8l8 8-9 9-8-8z" />
      <Circle cx={8} cy={8} r={1.4} />
    </>
  ),
  bell: () => <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2zM10 20.5a2 2 0 0 0 4 0" />,
  moon: () => <Path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.6 6.6 0 0 0 9.7 9.7z" />,
  share: () => <Path d="M12 3.5v12M8 7.5l4-4 4 4M5.5 12v7a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-7" />,
  alert: (c) => (
    <>
      <Path d="M12 4l9 16H3L12 4zM12 10v4" />
      <Circle cx={12} cy={17} r={0.9} fill={c} />
    </>
  ),
  inbox: () => (
    <Path d="M3.5 13.5l2.5-8h12l2.5 8v5a1.5 1.5 0 0 1-1.5 1.5h-14a1.5 1.5 0 0 1-1.5-1.5v-5zM3.5 13.5h5l1.5 2.5h4l1.5-2.5h5" />
  ),
  arrowRight: () => <Path d="M5 12h14M13 6l6 6-6 6" />,
  arrowLeft: () => <Path d="M19 12H5M11 6l-6 6 6 6" />,
  minus: () => <Path d="M5 12h14" />,
  playLine: () => <Path d="M9 6.8v10.4c0 0.6 0.7 1 1.2 0.7l8-5.2c0.5-0.3 0.5-1.1 0-1.4l-8-5.2C9.7 5.8 9 6.2 9 6.8z" />,
  archive: () => (
    <>
      <Path d="M3.5 4.5h17v4h-17zM5 8.5v10a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-10" />
      <Path d="M10 12.5h4" />
    </>
  ),
  restore: () => <Path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4M12 8.5V12l2.5 1.5" />,
  send: () => <Path d="M20.5 3.5L3.5 10l7 3 3 7 7-16.5zM10.5 13l4.2-4.2" />,
  sparkle: () => <Path d="M12 3.5l1.9 5.2 5.1 1.9-5.1 1.9L12 17.7l-1.9-5.2L5 10.6l5.1-1.9L12 3.5zM18.5 16l0.7 1.8 1.8 0.7-1.8 0.7-0.7 1.8-0.7-1.8-1.8-0.7 1.8-0.7z" />,
  quote: () => <Path d="M5 17.5c2.6-1 3.8-3 3.8-6V7H5v5h3.8M14 17.5c2.6-1 3.8-3 3.8-6V7H14v5h3.8" />,
  target: (c) => (
    <>
      <Circle cx={12} cy={12} r={8.5} />
      <Circle cx={12} cy={12} r={4.8} />
      <Circle cx={12} cy={12} r={1.4} fill={c} />
    </>
  ),
  coffee: () => <Path d="M5 9.5h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-5zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8.5 4v2.5M12.5 4v2.5" />,
  info: (c) => (
    <>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M12 11v5" />
      <Circle cx={12} cy={8} r={0.9} fill={c} />
    </>
  ),
  bolt: () => <Path d="M13 3L5 13.5h6L10 21l8-10.5h-6L13 3z" />,
  calendar: () => (
    <>
      <Rect x={3.5} y={4.5} width={17} height={16} rx={2.6} />
      <Path d="M3.5 9.5h17M8 2.8v3.4M16 2.8v3.4" />
    </>
  ),
  hourglass: () => <Path d="M6.5 3.5h11M6.5 20.5h11M7.5 3.5c0 5 9 6 9 8.5s-9 3.5-9 8.5M16.5 3.5c0 5-9 6-9 8.5s9 3.5 9 8.5" />,
  database: () => (
    <>
      <Path d="M4.5 6c0-1.7 3.4-3 7.5-3s7.5 1.3 7.5 3-3.4 3-7.5 3-7.5-1.3-7.5-3z" />
      <Path d="M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3" />
    </>
  ),
} satisfies Record<string, Draw>;

export type IconName = keyof typeof icons;

export interface IconProps {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}

export const Icon = memo(function Icon({ name, size = 22, color, strokeWidth = 1.8 }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      pointerEvents="none">
      {icons[name](color)}
    </Svg>
  );
});
