import { Platform, type TextStyle } from 'react-native';

/**
 * doFirst design tokens.
 *
 * A calm, pastel system: a cool mint-grey canvas, white rounded cards, one deep-teal accent, and a
 * family of soft pastel tiles (pink, lavender, sky, mint, lime, peach) that each carry their own
 * ink colour. Every text pair was checked for WCAG contrast (body text >= 4.5:1 on its own
 * background, pastel inks >= 4.5:1 on their tile and on white).
 */

export type ColorScheme = 'light' | 'dark';

export type PastelName = 'pink' | 'lavender' | 'sky' | 'mint' | 'lime' | 'peach';

export interface Pastel {
  /** Tile / pill fill. */
  bg: string;
  /** Text and doodle ink drawn on the fill (also readable on the surface). */
  ink: string;
}

export interface Palette {
  /** App canvas behind cards. */
  background: string;
  /** Cards, sheets, the tab bar. */
  surface: string;
  /** Inset fills: inputs, idle pills, tracks. */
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
  /** Small attention dot (unread / live). */
  highlight: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  /** Scrim behind sheets and dialogs. */
  overlay: string;
  shadow: string;
  /** The deep tile used for the focus hero (white text on teal in light mode). */
  hero: { bg: string; fg: string; soft: string };
  pastel: Record<PastelName, Pastel>;
  /** Selected pills and segments. */
  selected: Pastel;
  quadrant: Record<'do' | 'schedule' | 'delegate' | 'eliminate', { fg: string; soft: string }>;
  /** Single-series chart marks: the emphasised mark and the context (de-emphasised) marks. */
  chart: { mark: string; context: string; grid: string };
}

const lightPastel: Record<PastelName, Pastel> = {
  pink: { bg: '#F3CEEA', ink: '#842A6F' },
  lavender: { bg: '#DAD5F8', ink: '#4637A3' },
  sky: { bg: '#CDE7F1', ink: '#145A6E' },
  mint: { bg: '#D6F1CC', ink: '#28652F' },
  lime: { bg: '#EAF4AE', ink: '#525E00' },
  peach: { bg: '#F9DFCB', ink: '#874714' },
};

const light: Palette = {
  background: '#E8EFEE',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F4',
  surfacePressed: '#E2EAE9',
  border: '#DCE5E4',
  borderStrong: '#BCCACA',
  text: '#0F262D',
  textSecondary: '#4B6168',
  textTertiary: '#576C72',
  accent: '#0C4F62',
  accentPressed: '#093E4D',
  accentSoft: 'rgba(12, 79, 98, 0.09)',
  onAccent: '#FFFFFF',
  highlight: '#E0379B',
  success: '#26703F',
  successSoft: '#D6F1CC',
  warning: '#835A00',
  warningSoft: '#F7EDBA',
  danger: '#B0304B',
  dangerSoft: '#F8D7DF',
  overlay: 'rgba(9, 30, 36, 0.38)',
  shadow: '#0F262D',
  hero: { bg: '#0C4F62', fg: '#FFFFFF', soft: 'rgba(255, 255, 255, 0.18)' },
  pastel: lightPastel,
  selected: { bg: '#F3CEEA', ink: '#0F262D' },
  quadrant: {
    do: { fg: lightPastel.pink.ink, soft: lightPastel.pink.bg },
    schedule: { fg: lightPastel.lavender.ink, soft: lightPastel.lavender.bg },
    delegate: { fg: lightPastel.sky.ink, soft: lightPastel.sky.bg },
    eliminate: { fg: '#4F6268', soft: '#E1E8E7' },
  },
  // Mark validated against the white card: in-band lightness, chroma >= 0.10, 4.8:1 contrast.
  // The context grey is intentionally quiet (< 3:1), so every chart ships a readout and a table.
  chart: { mark: '#007D9C', context: '#C5D1D1', grid: '#E3EAE9' },
};

const darkPastel: Record<PastelName, Pastel> = {
  pink: { bg: '#3D2A3B', ink: '#F4BCE5' },
  lavender: { bg: '#2E2C50', ink: '#CAC3FF' },
  sky: { bg: '#17384A', ink: '#A2DAED' },
  mint: { bg: '#1F3A27', ink: '#B3E6A2' },
  lime: { bg: '#33381A', ink: '#DCE98C' },
  peach: { bg: '#422F20', ink: '#F5CBA6' },
};

const dark: Palette = {
  background: '#0B171B',
  surface: '#13232A',
  surfaceMuted: '#1A2E35',
  surfacePressed: '#22383F',
  border: '#21363D',
  borderStrong: '#35505A',
  text: '#E8F1F0',
  textSecondary: '#A6B9BD',
  textTertiary: '#8A9EA3',
  accent: '#6CC4D6',
  accentPressed: '#58B3C6',
  accentSoft: 'rgba(108, 196, 214, 0.14)',
  onAccent: '#062229',
  highlight: '#F062B5',
  success: '#7AD394',
  successSoft: 'rgba(122, 211, 148, 0.14)',
  warning: '#EAC35E',
  warningSoft: 'rgba(234, 195, 94, 0.14)',
  danger: '#FF8397',
  dangerSoft: 'rgba(255, 131, 151, 0.14)',
  overlay: 'rgba(0, 0, 0, 0.58)',
  shadow: '#000000',
  hero: { bg: '#1B5566', fg: '#F1FAF9', soft: 'rgba(255, 255, 255, 0.14)' },
  pastel: darkPastel,
  selected: { bg: '#4A3047', ink: '#FADDF1' },
  quadrant: {
    do: { fg: darkPastel.pink.ink, soft: darkPastel.pink.bg },
    schedule: { fg: darkPastel.lavender.ink, soft: darkPastel.lavender.bg },
    delegate: { fg: darkPastel.sky.ink, soft: darkPastel.sky.bg },
    eliminate: { fg: '#B4C4C7', soft: '#22343A' },
  },
  // In the dark lightness band (0.48-0.70) with >= 3:1 against the dark card.
  chart: { mark: '#2F9DB4', context: '#2F474E', grid: '#1E3239' },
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

/** Soft, generous corners: pills and 24-30pt cards. */
export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 30,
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

/**
 * Type scale, set in Jost (a geometric sans). `fontWeight` picks the Jost face at render time
 * (see `fonts.ts`); if the font failed to load, the system font renders the same weights.
 */
export const typography = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '600', letterSpacing: -0.4 },
  title1: { fontSize: 26, lineHeight: 32, fontWeight: '600', letterSpacing: -0.3 },
  title2: { fontSize: 21, lineHeight: 27, fontWeight: '600', letterSpacing: -0.2 },
  title3: { fontSize: 18, lineHeight: 24, fontWeight: '600', letterSpacing: -0.1 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  calloutStrong: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  subhead: { fontSize: 14, lineHeight: 19, fontWeight: '500' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.1 },
  quote: { fontSize: 25, lineHeight: 31, fontWeight: '600', letterSpacing: -0.3 },
  metric: { fontSize: 30, lineHeight: 34, fontWeight: '600', letterSpacing: -0.4, fontVariant: tabular },
  timer: {
    fontSize: 66,
    lineHeight: 72,
    fontWeight: '300',
    letterSpacing: -1,
    fontVariant: tabular,
  },
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

export const motion = {
  fast: 140,
  base: 220,
  slow: 360,
} as const;

/** Height of the floating tab bar pill (excluding its margins and the bottom safe-area inset). */
export const TAB_BAR_HEIGHT = 64;

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;

export function elevation(palette: Palette, level: 1 | 2 = 1) {
  return Platform.select({
    ios: {
      shadowColor: palette.shadow,
      shadowOpacity: level === 1 ? 0.05 : 0.12,
      shadowRadius: level === 1 ? 14 : 24,
      shadowOffset: { width: 0, height: level === 1 ? 4 : 10 },
    },
    android: { elevation: level === 1 ? 1 : 6 },
    default: {
      boxShadow:
        level === 1 ? '0 4px 16px rgba(15, 38, 45, 0.05)' : '0 12px 32px rgba(15, 38, 45, 0.14)',
    },
  });
}
