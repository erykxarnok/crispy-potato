import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';

import { Text } from './Text';

/** The doFirst wordmark: "do" set light, "First" set heavy, with an ember full stop. */
export function Wordmark({ size = 22 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="doFirst">
      <Text style={{ fontSize: size, lineHeight: size * 1.2, fontWeight: '400', letterSpacing: -0.4 }} tone="secondary">
        do
      </Text>
      <Text style={{ fontSize: size, lineHeight: size * 1.2, fontWeight: '800', letterSpacing: -0.6 }}>First</Text>
      <View style={[styles.dot, { width: size * 0.22, height: size * 0.22, borderRadius: size, backgroundColor: colors.accent, marginBottom: size * 0.2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  dot: { marginLeft: 2 },
});
