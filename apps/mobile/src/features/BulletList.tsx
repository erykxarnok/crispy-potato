import { View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Row, Text } from '@/components/ui';
import { color, space } from '@/theme';

export function BulletList({ items, icon = 'check', tint = color.accent }: { items: readonly string[]; icon?: IconName; tint?: string }) {
  return (
    <View role="list" style={{ gap: space.s }}>
      {items.map((item) => (
        <Row key={item} role="listitem" style={{ alignItems: 'flex-start', gap: space.m }}>
          <View style={{ paddingTop: 3 }}><Icon name={icon} size={18} color={tint} /></View>
          <Text style={{ flex: 1 }}>{item}</Text>
        </Row>
      ))}
    </View>
  );
}
