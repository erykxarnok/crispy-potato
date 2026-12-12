import {
  Jost_300Light,
  Jost_400Regular,
  Jost_500Medium,
  Jost_600SemiBold,
  Jost_700Bold,
} from '@expo-google-fonts/jost';
import * as Font from 'expo-font';
import type { TextStyle } from 'react-native';

/**
 * Jost, loaded at boot. Custom fonts on Android need one family per weight, so styles keep using
 * `fontWeight` and `applyFont` swaps it for the matching face. Until (or unless) the font loads,
 * styles pass through untouched and the system font renders the same weights.
 */

const FACES = {
  'Jost-Light': Jost_300Light,
  'Jost-Regular': Jost_400Regular,
  'Jost-Medium': Jost_500Medium,
  'Jost-SemiBold': Jost_600SemiBold,
  'Jost-Bold': Jost_700Bold,
} as const;

type Face = keyof typeof FACES;

const FACE_BY_WEIGHT: Record<string, Face> = {
  '100': 'Jost-Light',
  '200': 'Jost-Light',
  '300': 'Jost-Light',
  '400': 'Jost-Regular',
  normal: 'Jost-Regular',
  '500': 'Jost-Medium',
  '600': 'Jost-SemiBold',
  '700': 'Jost-Bold',
  bold: 'Jost-Bold',
  '800': 'Jost-Bold',
  '900': 'Jost-Bold',
};

let ready = false;

/** Loads the Jost faces. Resolves either way: a failure falls back to the system font. */
export async function loadAppFonts(): Promise<boolean> {
  try {
    await Font.loadAsync(FACES);
    ready = true;
  } catch (error) {
    console.warn('Jost failed to load; using the system font', error);
    ready = false;
  }
  return ready;
}

export function fontsReady(): boolean {
  return ready;
}

/** Maps `fontWeight` onto the matching Jost face (no-op until the font is loaded). */
export function applyFont(style: TextStyle | null | undefined): TextStyle {
  const base: TextStyle = style ?? {};
  if (!ready || base.fontFamily) return base;
  const face = FACE_BY_WEIGHT[String(base.fontWeight ?? '400')] ?? 'Jost-Regular';
  // The weight lives in the face; leaving fontWeight set would make browsers fake-bold it.
  return { ...base, fontFamily: face, fontWeight: undefined };
}
