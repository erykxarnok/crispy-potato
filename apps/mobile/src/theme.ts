import type { TextStyle } from 'react-native';

export const color = {
  background: '#0E0F11',
  surface: '#17191C',
  raised: '#202327',
  line: '#30343A',
  text: '#F6F7F4',
  muted: '#A6ACB3',
  accent: '#C6F135',
  onAccent: '#14180A',
  danger: '#FF7A6B',
  caution: '#FFB454',
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36 } as const;
export const radius = { s: 6, m: 12, pill: 999 } as const;

/** Screens stop growing here, so lines stay readable on tablets and the web. */
export const MAX_WIDTH = 640;

const heading = 'BarlowCondensed_700Bold';
const body = 'Inter_400Regular';
const bold = 'Inter_600SemiBold';
export const font = { heading, body, bold };

export const type = {
  display: { fontFamily: heading, fontSize: 40, lineHeight: 42, textTransform: 'uppercase' },
  title: { fontFamily: heading, fontSize: 28, lineHeight: 32 },
  heading: { fontFamily: heading, fontSize: 21, lineHeight: 26 },
  body: { fontFamily: body, fontSize: 16, lineHeight: 24 },
  strong: { fontFamily: bold, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: body, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: bold, fontSize: 13, lineHeight: 18 },
} as const satisfies Record<string, TextStyle>;
