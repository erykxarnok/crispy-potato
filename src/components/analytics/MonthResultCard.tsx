import { StyleSheet, View } from 'react-native';

import type { MonthlyVerdict } from '@/domain/insights';
import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { Doodle } from '../ui/Doodle';
import { Text } from '../ui/Text';

/** The sky-blue "Your result" card: one word for the month, the sentence behind it, and a face. */
export function MonthResultCard({ verdict, monthName }: { verdict: MonthlyVerdict; monthName: string }) {
  const { colors } = useTheme();
  const tile = colors.pastel.sky;
  return (
    <View
      style={[styles.card, { backgroundColor: tile.bg }]}
      accessible
      accessibilityLabel={`${monthName} summary: ${verdict.label}. ${verdict.message}`}>
      <View style={styles.text}>
        <Text variant="caption" color={tile.ink}>
          {monthName} summary
        </Text>
        <View style={styles.wordWrap}>
          <Text variant="display" color={colors.text} numberOfLines={1} adjustsFontSizeToFit>
            {verdict.label}
          </Text>
          <View style={[styles.underline, { backgroundColor: colors.text }]} />
        </View>
        <Text variant="footnote" color={tile.ink}>
          {verdict.message}
        </Text>
      </View>
      <Doodle name="blob" mood={verdict.mood} size={92} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: 26, padding: space.lg + 2, minHeight: 148 },
  text: { flex: 1, gap: space.xs },
  wordWrap: { alignSelf: 'flex-start', marginTop: space.xs, marginBottom: space.xs },
  underline: { height: 3, borderRadius: 2, marginTop: -2, width: '70%' },
});
