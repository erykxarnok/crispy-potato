import { router } from 'expo-router';
import { Linking } from 'react-native';

import { Screen } from '@/components/Screen';
import { Button, Section, Text } from '@/components/ui';
import { BulletList } from '@/features/BulletList';
import { config } from '@/lib/config';

export default function Privacy() {
  const documents = [
    ['Terms of service', config.termsUrl],
    ['Privacy policy', config.privacyUrl],
  ] as const;
  return (
    <Screen title="Privacy and legal" back="/profile">
      <Section title="What we store">
        <BulletList items={['Your name, email address and time zone', 'Your training preferences', 'Lessons you start, complete and save, and your practice time', 'Support requests you send us']} />
        <Text tone="muted">Other learners can&apos;t see any of this. This version of the app has no analytics or advertising trackers.</Text>
      </Section>
      <Section title="Legal documents">
        {documents.map(([title, url]) => (url ? (
          <Button key={title} kind="secondary" title={title} onPress={() => void Linking.openURL(url)} />
        ) : <Text key={title} tone="muted">{title}: not published yet.</Text>))}
      </Section>
      <Section title="Your account">
        <Button kind="danger" title="Delete account" onPress={() => router.push('/settings/delete-account')} />
      </Section>
    </Screen>
  );
}
