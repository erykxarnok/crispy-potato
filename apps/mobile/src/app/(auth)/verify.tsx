import { codeProblem } from '@strikecode/core';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Button, Notice, Text } from '@/components/ui';
import { auth } from '@/lib/auth';
import { useAction } from '@/lib/useAction';

export default function Verify() {
  const { email = '' } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const [checked, setChecked] = useState(false);
  const [sent, setSent] = useState(false);
  const verify = useAction();
  const resend = useAction();
  const problem = codeProblem(code);

  const submit = () => {
    setChecked(true);
    // Signing in moves the app on by itself.
    if (!problem) void verify.run(() => auth.confirmEmail(email, code));
  };

  return (
    <Screen title="Check your email" back="/welcome">
      <Text tone="muted">If {email} is new here, we sent it a 6-digit code. Enter it to finish creating your account.</Text>
      <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} error={checked ? problem : null} onSubmitEditing={submit} />
      {verify.error ?? resend.error ? <Notice tone="danger">{(verify.error ?? resend.error)!}</Notice> : null}
      {sent && !resend.error ? <Notice tone="accent" icon="check">We sent a new code.</Notice> : null}
      <Button title="Confirm" busy={verify.busy} onPress={submit} />
      <Button kind="quiet" title="Send a new code" busy={resend.busy} onPress={async () => setSent(await resend.run(() => auth.resendCode(email)))} />
    </Screen>
  );
}
