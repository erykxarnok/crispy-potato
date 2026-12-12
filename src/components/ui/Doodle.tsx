import { memo, type ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Polygon } from 'react-native-svg';

/**
 * Hand-drawn doodles that give doFirst its warmth: ink outlines over flat pastel fills.
 * Every doodle is drawn on a 64×64 grid and is decorative (hidden from screen readers).
 * The ink stays dark in both themes, like a sticker, so light fills keep their outlines.
 */

export const DOODLE_INK = '#0F262D';

export type DoodleName =
  | 'candle'
  | 'brain'
  | 'starburst'
  | 'agave'
  | 'lotus'
  | 'lotusBowl'
  | 'stones'
  | 'plane'
  | 'blob'
  | 'faceBold'
  | 'faceCalm'
  | 'cup'
  | 'moon'
  | 'sprout';

export interface DoodleProps {
  name: DoodleName;
  size?: number;
  /** Outline colour (defaults to the dark doodle ink). */
  ink?: string;
  /** Mood for the blob face. */
  mood?: 'happy' | 'calm' | 'neutral';
}

/** Deterministic pseudo-random points inside an ellipse, for stipple texture. */
function stipple(seed: number, count: number, cx: number, cy: number, rx: number, ry: number): [number, number][] {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const points: [number, number][] = [];
  while (points.length < count) {
    const x = rand() * 2 - 1;
    const y = rand() * 2 - 1;
    if (x * x + y * y <= 0.92) points.push([+(cx + x * rx).toFixed(2), +(cy + y * ry).toFixed(2)]);
  }
  return points;
}

function starPoints(cx: number, cy: number, spikes: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / spikes - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

const STAR = starPoints(32, 33, 13, 22, 9.5);
const BLOB_DOTS = stipple(7, 46, 32, 35, 21, 20);
const FACE_DOTS = stipple(19, 40, 32, 34, 15, 19);

const W = 2.2;

const draw: Record<DoodleName, (ink: string, mood: DoodleProps['mood']) => ReactNode> = {
  candle: (ink) => (
    <>
      <Ellipse cx={32} cy={59} rx={14} ry={2.6} fill={ink} opacity={0.12} />
      <Circle cx={32} cy={41} r={17} fill="#E7A8DD" stroke={ink} strokeWidth={W} />
      <Path d="M17.6 35.5c3.6 3.2 8.8 4.6 14.4 4.6s10.8-1.4 14.4-4.6" stroke={ink} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <Path d="M22 45c0.6 3.2 2.4 5.6 5 7" stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.8} />
      <Path d="M32 24v-4" stroke={ink} strokeWidth={W} strokeLinecap="round" />
      <Path d="M32 5c4.4 5 6.2 9.4 3.6 12.8-1.7 2.2-5.5 2.2-7.2 0C25.8 14.4 27.6 10 32 5z" fill="#F6C443" stroke={ink} strokeWidth={1.8} strokeLinejoin="round" />
      <Path d="M32 11.5c1.7 2.2 2.2 3.9 1.1 5.2-0.6 0.7-1.6 0.7-2.2 0-1.1-1.3-0.6-3 1.1-5.2z" fill="#F08A3C" />
    </>
  ),
  brain: (ink) => (
    <>
      <Path
        d="M20 45c-7.6 0-10-8-6-12-4.4-4.6-0.6-12 5.6-11.2 1-6 8.4-8.4 12.4-4.4 4-4 11.4-1.6 12.4 4.4 6.2-0.8 10 6.6 5.6 11.2 4 4 1.6 12-6 12-2 5.6-9.8 6.6-12 1.6-2.2 5-10 4-12-1.6z"
        fill="#6F4FC0"
        stroke={ink}
        strokeWidth={W}
        strokeLinejoin="round"
      />
      <G stroke="#D9CCFF" strokeWidth={1.7} fill="none" strokeLinecap="round">
        <Path d="M32 18.5V46" />
        <Path d="M19.5 28c4 0 5.2 3.6 3.2 6.6" />
        <Path d="M44.5 28c-4 0-5.2 3.6-3.2 6.6" />
        <Path d="M25.5 21.5c2 2.6 1.6 4.8-0.6 6.2" />
        <Path d="M38.5 21.5c-2 2.6-1.6 4.8 0.6 6.2" />
        <Path d="M22.5 40.5c2.8-2.4 5.6-1.4 6.4 1.4" />
        <Path d="M41.5 40.5c-2.8-2.4-5.6-1.4-6.4 1.4" />
      </G>
    </>
  ),
  starburst: (ink) => (
    <>
      <Ellipse cx={32} cy={59} rx={13} ry={2.4} fill={ink} opacity={0.1} />
      {/* Mid teal: at least 3:1 against light and dark cards and pastel tiles. */}
      <Polygon points={STAR} fill="#2A8CA3" stroke={ink} strokeWidth={1.6} strokeLinejoin="round" />
      <Circle cx={32} cy={33} r={4} fill="#A9E0EB" />
    </>
  ),
  agave: (ink) => (
    <G stroke={ink} strokeWidth={1.8} strokeLinejoin="round">
      <Path d="M32 52C22 52 13 48 6 41c9.6 0.6 18.6 3.8 26 11z" fill="#3E7D45" />
      <Path d="M32 52c10 0 19-4 26-11-9.6 0.6-18.6 3.8-26 11z" fill="#3E7D45" />
      <Path d="M32 52C23.6 46 17 37.6 11.6 26.4 21.2 31.4 28.4 39.6 32 52z" fill="#2F6B37" />
      <Path d="M32 52c8.4-6 15-14.4 20.4-25.6-9.6 5-16.8 13.2-20.4 25.6z" fill="#2F6B37" />
      <Path d="M32 52c-4.8-8.4-6.8-18.4-7-30 5.6 8.4 7.6 18.4 7 30z" fill="#4C8C4F" />
      <Path d="M32 52c4.8-8.4 6.8-18.4 7-30-5.6 8.4-7.6 18.4-7 30z" fill="#4C8C4F" />
      <Path d="M32 52c-3.2-12-3.2-24.6 0-38 3.2 13.4 3.2 26 0 38z" fill="#5FA05C" />
    </G>
  ),
  lotus: (ink) => (
    <G stroke={ink} strokeWidth={1.8} strokeLinejoin="round">
      <Path d="M32 44c-10 2.4-19 0.2-25-6.4 8.6-2.6 17.4-0.6 25 6.4z" fill="#E7799C" />
      <Path d="M32 44c10 2.4 19 0.2 25-6.4-8.6-2.6-17.4-0.6-25 6.4z" fill="#E7799C" />
      <Path d="M32 43c-10.4-3.6-15-11.6-14-23 7.6 3.4 12.4 11.2 14 23z" fill="#F08FAF" />
      <Path d="M32 43c10.4-3.6 15-11.6 14-23-7.6 3.4-12.4 11.2-14 23z" fill="#F08FAF" />
      <Path d="M32 13c6.8 8 8 18 0 30-8-12-6.8-22 0-30z" fill="#F7B2C9" />
    </G>
  ),
  lotusBowl: (ink) => (
    <>
      <Ellipse cx={32} cy={60} rx={17} ry={2.4} fill={ink} opacity={0.1} />
      <G stroke={ink} strokeWidth={1.6} strokeLinejoin="round">
        <Path d="M32 30c-6.4 1.6-12 0-15.6-4.2 5.4-1.6 11 0 15.6 4.2z" fill="#E7799C" />
        <Path d="M32 30c6.4 1.6 12 0 15.6-4.2-5.4-1.6-11 0-15.6 4.2z" fill="#E7799C" />
        <Path d="M32 29.4c-6.6-2.2-9.4-7.2-8.8-14.4 4.8 2.2 7.8 7 8.8 14.4z" fill="#F08FAF" />
        <Path d="M32 29.4c6.6-2.2 9.4-7.2 8.8-14.4-4.8 2.2-7.8 7-8.8 14.4z" fill="#F08FAF" />
        <Path d="M32 9.6c4.4 5.2 5.2 11.6 0 19.8-5.2-8.2-4.4-14.6 0-19.8z" fill="#F7B2C9" />
      </G>
      <Path d="M8 33h48c0 12.6-10.8 22.4-24 22.4S8 45.6 8 33z" fill="#F4B48E" stroke={ink} strokeWidth={W} strokeLinejoin="round" />
      <Ellipse cx={32} cy={33} rx={24} ry={5} fill="#7DCFD3" stroke={ink} strokeWidth={W} />
      <Path d="M15 41.5c2.4 5 6.4 8.2 11.6 9.4" stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.7} />
    </>
  ),
  stones: (ink) => (
    <G stroke={ink} strokeWidth={1.8}>
      <Ellipse cx={32} cy={59} rx={20} ry={2.6} fill={ink} opacity={0.1} stroke="none" />
      <Ellipse cx={32} cy={50} rx={18} ry={6.6} fill="#566062" />
      <Ellipse cx={32} cy={39.5} rx={14} ry={5.6} fill="#6F7A7C" />
      <Ellipse cx={32} cy={30.5} rx={10} ry={4.6} fill="#525C5E" />
      <Ellipse cx={32} cy={23} rx={6} ry={3.4} fill="#808B8D" />
    </G>
  ),
  plane: (ink) => (
    <>
      <Path d="M6 50c5-1 8 1.6 12-1.6" stroke={ink} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeDasharray="3 4" />
      <G stroke={ink} strokeWidth={W} strokeLinejoin="round">
        <Path d="M8 30L56 10 42 52 30 37z" fill="#FFFFFF" />
        <Path d="M30 37l2 12 6-8" fill="#C9DCE3" />
        <Path d="M30 37L56 10" fill="none" />
      </G>
    </>
  ),
  blob: (ink, mood = 'happy') => (
    <>
      <Path
        d="M33 13c11.6 0 20.6 8.4 20.6 21.2S45 56 32.4 56 10.6 48.4 10.6 35.6 20.8 13 33 13z"
        fill="#5DB7DC"
        stroke={ink}
        strokeWidth={W}
      />
      {BLOB_DOTS.map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r={0.75} fill="#FFFFFF" opacity={0.85} />
      ))}
      <G stroke={ink} strokeWidth={1.9} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M36 13c-1.6-4.4 2.4-6.6 3.6-3.2 0.2-4.2 5.4-3.6 4.4 0.4 2.6-2.6 6-0.2 3 3" />
        {mood === 'calm' ? (
          <>
            <Path d="M22 33.5c1.8 1.6 4.2 1.6 6 0" />
            <Path d="M37 33.5c1.8 1.6 4.2 1.6 6 0" />
          </>
        ) : (
          <>
            <Path d="M22 34c1.8-1.8 4.2-1.8 6 0" />
            <Path d="M37 34c1.8-1.8 4.2-1.8 6 0" />
          </>
        )}
        <Path d="M32.4 36v6.4h-2.4" />
        {mood === 'neutral' ? <Path d="M26.6 48h12" /> : <Path d="M25 46.4c4.4 4.8 11 4.8 15 0" />}
      </G>
    </>
  ),
  faceBold: (ink) => (
    <>
      <Path d="M32 14c9.6 0 15.6 8.6 15.6 19.6S41.6 54 32 54 16.4 44.6 16.4 33.6 22.4 14 32 14z" fill="#FFFFFF" stroke={ink} strokeWidth={W} />
      {FACE_DOTS.map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r={0.7} fill={ink} opacity={0.45} />
      ))}
      <G stroke={ink} strokeWidth={1.9} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M20 17.6c2-5 6.6-7.6 12-7.6s10 2.6 12 7.6" />
        <Path d="M18.6 17.8h26.8" />
        <Path d="M23 28.6l5.4 1.4" />
        <Path d="M41 28.6l-5.4 1.4" />
        <Circle cx={26} cy={33.4} r={1.3} fill={ink} />
        <Circle cx={38} cy={33.4} r={1.3} fill={ink} />
        <Path d="M32 34.6l-1.6 6.6h3.6" />
        <Path d="M26.6 46c3.6 2.6 7.2 2.6 10.8 0" />
      </G>
    </>
  ),
  faceCalm: (ink) => (
    <>
      <Path d="M32 13c9.8 0 16 8.4 16 19.6S41.4 54 32 54 16 44 16 32.6 22.2 13 32 13z" fill="#FFFFFF" stroke={ink} strokeWidth={W} />
      {FACE_DOTS.map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y + 1} r={0.7} fill={ink} opacity={0.45} />
      ))}
      <G stroke={ink} strokeWidth={1.9} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M24 15.6c-1.6-3.4 1.6-5.6 3.6-3 0.8-3.6 5.6-3.4 5.6 0.4 1.8-3 6.2-1.6 5 1.8 3.2-1.4 5.4 2.2 2.4 4" />
        <Path d="M22.6 32.6c1.8 1.8 4.4 1.8 6.2 0" />
        <Path d="M35.2 32.6c1.8 1.8 4.4 1.8 6.2 0" />
        <Path d="M32 34.6l-1.4 6.2h3.2" />
        <Path d="M27 45.4c3.4 2.2 6.6 2.2 10 0" />
      </G>
    </>
  ),
  cup: (ink) => (
    <>
      <G stroke={ink} strokeWidth={1.8} fill="none" strokeLinecap="round">
        <Path d="M25 21c-2.6-3.6 2.6-5.6 0-9.6" />
        <Path d="M33 21c-2.6-3.6 2.6-5.6 0-9.6" />
      </G>
      <Ellipse cx={30} cy={55.5} rx={21} ry={4} fill="#FFFFFF" stroke={ink} strokeWidth={W} />
      <Path d="M44 31.5c7.6-0.4 7.6 10.4 0 10" stroke={ink} strokeWidth={W} fill="none" />
      <Path d="M15 27h30v11c0 8.4-6.6 14.6-15 14.6S15 46.4 15 38z" fill="#F4B48E" stroke={ink} strokeWidth={W} strokeLinejoin="round" />
      <Ellipse cx={30} cy={27} rx={15} ry={3.2} fill="#8A5A3C" stroke={ink} strokeWidth={1.8} />
    </>
  ),
  moon: (ink) => (
    <>
      <Path d="M38 10c-11.6 2-19.6 12.4-18 24.4 1.8 12.4 13.6 21 26 18.6 3.6-0.6 7-2.2 9.6-4.6C40.6 49 29 37.6 31.2 23c0.8-5.2 3.4-9.8 6.8-13z" fill="#E9F09A" stroke={ink} strokeWidth={W} strokeLinejoin="round" />
      <G fill={ink}>
        <Path d="M50 14l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" />
        <Path d="M12 18l0.9 2.2 2.2 0.9-2.2 0.9-0.9 2.2-0.9-2.2-2.2-0.9 2.2-0.9z" />
        <Circle cx={54} cy={30} r={1.3} />
      </G>
    </>
  ),
  sprout: (ink) => (
    <G stroke={ink} strokeWidth={W} strokeLinejoin="round" strokeLinecap="round">
      <Path d="M32 40V24" fill="none" />
      <Path d="M32 28c-1.6-8.4-8.4-12.4-17-11.4 0.4 8.2 7.6 12.8 17 11.4z" fill="#6BB06A" />
      <Path d="M32 25c1.4-7.6 7.6-11.6 15.4-10.6-0.4 7.6-6.8 11.6-15.4 10.6z" fill="#8FCB7E" />
      <Path d="M18 40h28l-3.4 16.6H21.4z" fill="#F4B48E" />
      <Path d="M16 40h32" fill="none" />
    </G>
  ),
};

/** Decorative doodle illustration. */
export const Doodle = memo(function Doodle({ name, size = 64, ink = DOODLE_INK, mood }: DoodleProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false} pointerEvents="none">
      {draw[name](ink, mood)}
    </Svg>
  );
});
