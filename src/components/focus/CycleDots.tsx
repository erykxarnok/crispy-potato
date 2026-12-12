import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { Text } from '../ui/Text';

export interface CycleDotsProps {
  /** Focus sessions completed since the last long break. */
  completed: number;
  /** Focus sessions per cycle (long break after this many). */
  total: number;
  /** A focus session is currently in progress. */
  inFocus: boolean;
  color: string;
}

export function CycleDots({ completed, total, inFocus, color }: CycleDotsProps) {
  const { colors } = useTheme();
  const done = Math.min(completed, total);
  const left = Math.max(0, total - done);
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`${done} of ${total} focus sessions done this cycle. Long break after ${left === 0 ? 'this break' : `${left} more`}.`}>
      <View style={styles.row}>
        {Array.from({ length: total }, (_, i) => {
          const filled = i < done;
          const current = inFocus && i === done;
          return (
            <View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: filled ? color : 'transparent', borderColor: filled || current ? color : colors.borderStrong },
                current && styles.current,
              ]}
            />
          );
        })}
      </View>
      <Text variant="caption" tone="tertiary">
        {left === 0 ? 'Long break earned' : `Long break in ${left}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.xs + 2 },
  row: { flexDirection: 'row', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  current: { width: 22 },
});
