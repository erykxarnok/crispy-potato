import { StyleSheet, View } from 'react-native';

import { ENERGY_INFO, RATING_LABELS, type DailyCheckin, type DailyReflection, type RhythmPrompt } from '@/domain/daily';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Doodle } from '../ui/Doodle';
import { Icon } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
import { Text } from '../ui/Text';

export interface RhythmCardProps {
  prompt: RhythmPrompt;
  checkin: DailyCheckin | null;
  reflection: DailyReflection | null;
  onCheckIn: () => void;
  onReflect: () => void;
}

/**
 * The day's rhythm on Today: a morning check-in invitation, then a reminder of how you started
 * the day; in the evening, an invitation to reflect, then how the day went.
 */
export function RhythmCard({ prompt, checkin, reflection, onCheckIn, onReflect }: RhythmCardProps) {
  const { colors } = useTheme();

  if (prompt === 'checkin') {
    return (
      <Card pastel="lavender" style={styles.card}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Eyebrow icon="sparkle" label="Morning check-in" color={colors.pastel.lavender.ink} />
            <Text variant="title3">How are you starting the day?</Text>
            <Text variant="footnote" tone="secondary">
              Rate your energy, set an intention and pick your top three. About a minute.
            </Text>
          </View>
          <Doodle name="blob" mood="calm" size={64} />
        </View>
        <Button label="Check in" icon="arrowRight" size="sm" onPress={onCheckIn} style={styles.action} />
      </Card>
    );
  }

  if (prompt === 'reflect') {
    return (
      <Card pastel="sky" style={styles.card}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Eyebrow icon="moon" label="Evening reflection" color={colors.pastel.sky.ink} />
            <Text variant="title3">How did today go?</Text>
            <Text variant="footnote" tone="secondary">
              Look back on your day, decide what moves to tomorrow, and note one lesson.
            </Text>
          </View>
          <Doodle name="moon" size={64} />
        </View>
        <Button label="Reflect" icon="arrowRight" size="sm" onPress={onReflect} style={styles.action} />
      </Card>
    );
  }

  if (reflection) {
    return (
      <Card style={styles.card}>
        <View style={styles.row}>
          <Doodle name="blob" mood={reflection.rating >= 4 ? 'happy' : reflection.rating === 3 ? 'calm' : 'neutral'} size={56} />
          <View style={styles.flex}>
            <Text variant="caption" tone="secondary">
              Day reviewed · {RATING_LABELS[reflection.rating]}
            </Text>
            <Text variant="callout" numberOfLines={2}>
              {reflection.wentWell || reflection.toImprove || 'Rest well. Tomorrow starts with a check-in.'}
            </Text>
          </View>
          <IconButton icon="edit" variant="soft" size={38} iconSize={16} accessibilityLabel="Edit reflection" onPress={onReflect} />
        </View>
      </Card>
    );
  }

  if (checkin) {
    const energy = ENERGY_INFO[checkin.energy];
    return (
      <Card style={styles.card}>
        <View style={styles.row}>
          <Doodle name="blob" mood={energy.mood} size={56} />
          <View style={styles.flex}>
            <Text variant="caption" tone="secondary">
              Energy · {energy.label}
            </Text>
            {checkin.intention ? (
              <Text variant="callout" numberOfLines={2} accessibilityLabel={`Intention: ${checkin.intention}`}>
                “{checkin.intention}”
              </Text>
            ) : null}
            <Text variant="footnote" tone="secondary">
              {energy.advice}
            </Text>
          </View>
          <IconButton icon="edit" variant="soft" size={38} iconSize={16} accessibilityLabel="Edit check-in" onPress={onCheckIn} />
        </View>
      </Card>
    );
  }

  return null;
}

function Eyebrow({ icon, label, color }: { icon: 'sparkle' | 'moon'; label: string; color: string }) {
  return (
    <View style={styles.eyebrow}>
      <Icon name={icon} size={15} color={color} />
      <Text variant="subhead" color={color}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, gap: space.xs },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  action: { alignSelf: 'flex-start' },
});
