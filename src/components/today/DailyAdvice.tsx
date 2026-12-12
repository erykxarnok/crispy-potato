import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { QUOTES, dailyQuoteIndex, wrapQuoteIndex } from '@/domain/quotes';
import type { DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Doodle } from '../ui/Doodle';
import { IconButton } from '../ui/IconButton';
import { Text } from '../ui/Text';

/** Quote of the day, with arrows to browse the others. */
export function DailyAdvice({ today }: { today: DayKey }) {
  const { colors } = useTheme();
  const [offset, setOffset] = useState(0);
  const quote = QUOTES[wrapQuoteIndex(dailyQuoteIndex(today) + offset)];
  const long = quote.text.length > 80;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={[styles.pill, { backgroundColor: colors.selected.bg }]}>
          <Text variant="subhead" color={colors.selected.ink}>
            {offset === 0 ? 'Daily advice' : 'More advice'}
          </Text>
        </View>
        <View style={styles.arrows}>
          <IconButton icon="arrowLeft" variant="soft" size={36} iconSize={17} accessibilityLabel="Previous quote" onPress={() => setOffset((o) => o - 1)} />
          <IconButton icon="arrowRight" variant="soft" size={36} iconSize={17} accessibilityLabel="Next quote" onPress={() => setOffset((o) => o + 1)} />
        </View>
      </View>
      <View style={styles.body} accessible accessibilityLabel={`${quote.text} ${quote.author}`} accessibilityLiveRegion="polite">
        <Text variant={long ? 'title3' : 'quote'} style={styles.quote}>
          “{quote.text}”
        </Text>
        <Doodle name="lotusBowl" size={long ? 72 : 88} />
      </View>
      <View style={[styles.rule, { backgroundColor: colors.borderStrong }]} />
      <Text variant="callout" tone="secondary">
        — {quote.author}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.md + 2, paddingVertical: space.xs + 2 },
  arrows: { flexDirection: 'row', gap: space.sm },
  body: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  quote: { flex: 1 },
  rule: { height: StyleSheet.hairlineWidth },
});
