import { useState } from 'react';

import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Button, Notice, Text } from '@/components/ui';
import { auth } from '@/lib/auth';
import { useUser } from '@/lib/session';
import { useAction } from '@/lib/useAction';

export default function DeleteAccount() {
  const { email } = useUser();
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Screen title="Delete account" back="/profile">
      <Notice tone="danger" title="This can't be undone">Your profile, progress, history, achievements, saved lessons and support requests will be deleted.</Notice>
      <Text tone="muted">A subscription bought in an app store is separate. Cancel it in the store, or it will keep renewing.</Text>
      <Field label="Your password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" autoCapitalize="none" />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button kind="danger" title="Delete my account" busy={busy} disabled={!password} onPress={() => void run(() => auth.deleteAccount(email, password))} />
    </Screen>
  );
}
