import { nameProblem } from '@strikecode/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { QueryView } from '@/components/QueryView';
import { Screen } from '@/components/Screen';
import { Button, Card, Notice, Row, Text } from '@/components/ui';
import { auth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { useProfile, useUpdateProfile } from '@/lib/queries';
import { useUser } from '@/lib/session';
import { useAction } from '@/lib/useAction';
import { color, space } from '@/theme';

const links = [
  { title: 'Training preferences', href: '/settings/training' },
  { title: 'Subscription', href: '/settings/subscription' },
  { title: 'Privacy and legal', href: '/settings/privacy' },
  { title: 'Help and support', href: '/settings/help' },
] as const;

export default function Profile() {
  const profile = useProfile();
  const { email } = useUser();
  const signOut = useAction();
  return (
    <Screen title="Profile">
      <QueryView query={profile}>{(data) => <NameCard name={data.display_name ?? ''} email={email} />}</QueryView>
      <View>
        {links.map(({ title, href }) => (
          <Pressable key={href} role="link" onPress={() => router.push(href)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, borderBottomWidth: 1, borderBottomColor: color.line })}>
            <Row style={{ justifyContent: 'space-between', minHeight: 56 }}>
              <Text variant="strong">{title}</Text>
              <Icon name="forward" size={18} color={color.muted} />
            </Row>
          </Pressable>
        ))}
      </View>
      {signOut.error ? <Notice tone="danger">{signOut.error}</Notice> : null}
      <Button kind="secondary" title="Sign out" busy={signOut.busy} onPress={() => void signOut.run(auth.signOut)} />
    </Screen>
  );
}

function NameCard({ name, email }: { name: string; email: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const update = useUpdateProfile();
  if (draft === null) {
    return (
      <Card>
        <View>
          <Text variant="heading">{name || 'No name set'}</Text>
          <Text variant="small" tone="muted">{email}</Text>
        </View>
        <Button kind="secondary" title="Change name" onPress={() => setDraft(name)} />
      </Card>
    );
  }
  const problem = nameProblem(draft);
  return (
    <Card style={{ gap: space.m }}>
      <Field label="Name" value={draft} onChangeText={setDraft} maxLength={60} autoFocus error={problem ?? (update.isError ? errorMessage(update.error) : null)} />
      <Button title="Save" busy={update.isPending} disabled={!!problem} onPress={() => update.mutate({ display_name: draft.trim() }, { onSuccess: () => setDraft(null) })} />
      <Button kind="quiet" title="Cancel" disabled={update.isPending} onPress={() => setDraft(null)} />
    </Card>
  );
}
