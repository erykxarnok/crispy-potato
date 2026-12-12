import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/theme';
import { elevation, radius, space, type PastelName } from '@/theme/tokens';

export interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  raised?: boolean;
  /** Fill the card with a pastel instead of the white surface. */
  pastel?: PastelName;
}

/** White rounded card (or a pastel tile). Light mode floats on a soft shadow; dark mode uses a hairline. */
export function Card({ children, style, padded = true, raised = false, pastel }: CardProps) {
  const { colors, scheme } = useTheme();
  const bg = pastel ? colors.pastel[pastel].bg : colors.surface;
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: bg },
        scheme === 'dark' && !pastel && { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
        scheme === 'light' && !pastel && elevation(colors, raised ? 2 : 1),
        padded && styles.padded,
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg },
  padded: { padding: space.lg + 2 },
});
