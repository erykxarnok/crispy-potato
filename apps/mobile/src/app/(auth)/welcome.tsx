import { router } from 'expo-router';
import { View } from 'react-native';

import { Logo } from '@/components/Logo';
import { Screen } from '@/components/Screen';
import { Button, Text } from '@/components/ui';
import { space } from '@/theme';

export default function Welcome() {
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.l }}>
        <Logo size={72} />
        <Text variant="display">Master the skill.{'\n'}Own the discipline.</Text>
        <Text tone="muted">Structured self-defence and martial arts training, from your first stance onward. Safety comes first in every lesson.</Text>
      </View>
      <View style={{ gap: space.m }}>
        <Button title="Create account" onPress={() => router.push('/sign-up')} />
        <Button kind="secondary" title="Sign in" onPress={() => router.push('/sign-in')} />
      </View>
    </Screen>
  );
}
