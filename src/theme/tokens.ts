import { Platform, type TextStyle } from 'react-native';

/**
 * doFirst design tokens.
 *
 * One accent ("ember"), warm neutrals, and four quadrant hues. Every colour pair used for
 * text was checked for WCAG contrast (body text >= 4.5:1, accent fills >= 4.5:1 against
 * their foreground).
 */

export type ColorScheme = 'light' | 'dark';

export interface Palette {
  /** App canvas behind cards. */
  background: string;
  /** Cards, sheets, the tab bar. */
  surface: string;
  /** Inset fills: inputs, segmented controls, chips. */
  surfaceMuted: string;
  /** Pressed state for rows and chips. */
  surfacePressed: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentPressed: string;
  accentSoft: string;
  onAccent: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  /** Scrim behind sheets and dialogs. */
  overlay: string;
  shadow: string;
  quadrant: Record<'do' | 'schedule' | 'delegate' | 'eliminate', { fg: string; soft: string }>;
  /** Single-series chart marks: the emphasised mark and the context (de-emphasised) marks. */
  chart: { mark: string; context: string };
}

const light: Palette = {
  background: '#F7F6F3',
  surface: '#FFFFFF',
  surfaceMuted: '#F0EEEA',
  surfacePressed: '#E8E5DF',
  border: '#E7E4DE',
  borderStrong: '#D3CFC7',
  text: '#17161A',
  textSecondary: '#5F5C66',
  textTertiary: '#8C8993',
  accent: '#CF4A22',
  accentPressed: '#B53E1A',
  accentSoft: 'rgba(207, 74, 34, 0.10)',
  onAccent: '#FFFFFF',
  success: '#23855A',
  successSoft: 'rgba(35, 133, 90, 0.12)',
  warning: '#A86F0C',
  warningSoft: 'rgba(201, 138, 18, 0.14)',
  danger: '#C8352F',
  dangerSoft: 'rgba(200, 53, 47, 0.10)',
  overlay: 'rgba(16, 14, 12, 0.36)',
  shadow: '#1B140F',
  quadrant: {
    do: { fg: '#CF4A22', soft: 'rgba(207, 74, 34, 0.09)' },
    schedule: { fg: '#3460C4', soft: 'rgba(52, 96, 196, 0.09)' },
    delegate: { fg: '#A86F0C', soft: 'rgba(201, 138, 18, 0.11)' },
    eliminate: { fg: '#6E6B75', soft: 'rgba(110, 107, 117, 0.10)' },
  },
  // Validated against the light surface: in-band lightness, >= 3:1 contrast, distinct pair.
  chart: { mark: '#CF4A22', context: '#8E8A95' },
};

const dark: Palette = {
  background: '#0D0D0F',
  surface: '#17171A',
  surfaceMuted: '#1F1F23',
  surfacePressed: '#2A2A2F',
  border: '#26262B',
  borderStrong: '#3A3A41',
  text: '#F3F2F5',
  textSecondary: '#A9A6B0',
  textTertiary: '#77747E',
  accent: '#FF6B3D',
  accentPressed: '#F25A2B',
  accentSoft: 'rgba(255, 107, 61, 0.14)',
  onAccent: '#1A0B05',
  success: '#45C08A',
  successSoft: 'rgba(69, 192, 138, 0.14)',
  warning: '#E8B04A',
  warningSoft: 'rgba(232, 176, 74, 0.14)',
  danger: '#FF6B66',
  dangerSoft: 'rgba(255, 107, 102, 0.14)',
  overlay: 'rgba(0, 0, 0, 0.55)',
  shadow: '#000000',
  quadrant: {
    do: { fg: '#FF6B3D', soft: 'rgba(255, 107, 61, 0.13)' },
    schedule: { fg: '#7EA2FF', soft: 'rgba(126, 162, 255, 0.13)' },
    delegate: { fg: '#E8B04A', soft: 'rgba(232, 176, 74, 0.13)' },
    eliminate: { fg: '#A09DA8', soft: 'rgba(160, 157, 168, 0.12)' },
  },
  // A step deeper than the dark accent so chart marks stay inside the lightness band.
  chart: { mark: '#F25A2B', context: '#6A6772' },
};

export const palettes: Record<ColorScheme, Palette> = { light, dark };

/** 4-point spacing scale. */
export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radius = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

/** Category swatches offered when creating a category. */
export const categoryColors = [
  '#3460C4',
  '#23855A',
  '#C2457A',
  '#7A55D6',
  '#CF4A22',
  '#A86F0C',
  '#14879A',
  '#6E6B75',
] as const;

const tabular: TextStyle['fontVariant'] = ['tabular-nums'];

export const typography = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.7 },
  title1: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.5 },
  title2: { fontSize: 21, lineHeight: 27, fontWeight: '600', letterSpacing: -0.3 },
  title3: { fontSize: 17, lineHeight: 23, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400', letterSpacing: -0.1 },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: -0.1 },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '400', letterSpacing: -0.1 },
  calloutStrong: { fontSize: 15, lineHeight: 20, fontWeight: '600', letterSpacing: -0.1 },
  subhead: { fontSize: 14, lineHeight: 19, fontWeight: '500' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.1 },
  overline: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  metric: { fontSize: 28, lineHeight: 32, fontWeight: '700', letterSpacing: -0.6, fontVariant: tabular },
  timer: {
    fontSize: 76,
    lineHeight: 84,
    fontWeight: Platform.select({ ios: '200', default: '300' }),
    letterSpacing: -2,
    fontVariant: tabular,
  },
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

export const motion = {
  fast: 140,
  base: 220,
  slow: 360,
} as const;

/** Height of the custom tab bar content (excluding the bottom safe-area inset). */
export const TAB_BAR_HEIGHT = 58;

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;

export function elevation(palette: Palette, level: 1 | 2 = 1) {
  return Platform.select({
    ios: {
      shadowColor: palette.shadow,
      shadowOpacity: level === 1 ? 0.06 : 0.12,
      shadowRadius: level === 1 ? 10 : 22,
      shadowOffset: { width: 0, height: level === 1 ? 3 : 10 },
    },
    android: { elevation: level === 1 ? 1 : 6 },
    default: {
      boxShadow:
        level === 1 ? '0 2px 10px rgba(20, 14, 10, 0.06)' : '0 12px 32px rgba(20, 14, 10, 0.14)',
    },
  });
}
