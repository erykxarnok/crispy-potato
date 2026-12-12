import { ScrollView, StyleSheet, View } from 'react-native';

import { QUADRANT_INFO, QUADRANTS, type Quadrant } from '@/domain/quadrants';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { QUADRANT_DOODLE } from '../matrix/quadrantArt';
import { Doodle } from '../ui/Doodle';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

/** Horizontal strip of pastel quadrant tiles with their open-task counts. */
export function MatrixTiles({ counts, onOpen }: { counts: Record<Quadrant, number>; onOpen: (quadrant: Quadrant) => void }) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.bleed}>
      {QUADRANTS.map((q) => {
        const tone = colors.quadrant[q];
        const n = counts[q];
        return (
          <PressableScale
            key={q}
            onPress={() => onOpen(q)}
            activeScale={0.96}
            accessibilityLabel={`${QUADRANT_INFO[q].label}, ${n} open ${n === 1 ? 'task' : 'tasks'}`}
            accessibilityHint="Opens the matrix"
            style={[styles.tile, { backgroundColor: tone.soft }]}>
            <View style={styles.text}>
              <Text variant="calloutStrong">{QUADRANT_INFO[q].label}</Text>
              <Text variant="caption" color={tone.fg}>
                {n === 0 ? 'Clear' : `${n} ${n === 1 ? 'task' : 'tasks'}`}
              </Text>
            </View>
            <View style={styles.art}>
              <Doodle name={QUADRANT_DOODLE[q]} size={66} />
            </View>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -space.xl },
  row: { gap: space.md, paddingHorizontal: space.xl },
  tile: { width: 132, height: 156, borderRadius: radius.lg + 2, padding: space.md + 2, justifyContent: 'space-between' },
  text: { gap: 2 },
  art: { alignItems: 'center' },
});
