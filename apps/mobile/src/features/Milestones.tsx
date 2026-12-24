import { View } from 'react-native';

import type { Training } from './useTraining';
import { Card, ProgressBar, Row, Text } from '@/components/ui';
import { space } from '@/theme';

export function Milestones({ items }: { items: Training['milestones'] }) {
  return (
    <Card style={{ gap: space.l }}>
      {items.map(({ milestone, current }) => (
        <View key={milestone.id} style={{ gap: space.s }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="strong">{milestone.title}</Text>
            <Text variant="small" tone="muted">{current} / {milestone.threshold}</Text>
          </Row>
          <ProgressBar value={current / milestone.threshold} label={milestone.title} />
          <Text variant="small" tone="muted">{milestone.description}</Text>
        </View>
      ))}
    </Card>
  );
}
