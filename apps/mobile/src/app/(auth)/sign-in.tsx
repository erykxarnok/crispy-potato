import { emailProblem } from '@strikecode/core';
import { router } from 'expo-router';
import { useState } from 'react';

import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Button, Notice } from '@/components/ui';
import { auth } from '@/lib/auth';
import { useAction } from '@/lib/useAction';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checked, setChecked] = useState(false);
  const { busy, error, run } = useAction();
  const problems = { email: emailProblem(email), password: password ? null : 'Enter your password.' };

  const submit = () => {
    setChecked(true);
    if (problems.email || problems.password) return;
    void run(async () => {
      try {
        await auth.signIn(email, password);
      } catch (caught) {
        if ((caught as { code?: string }).code !== 'email_not_confirmed') throw caught;
        await auth.resendCode(email);
        router.push({ pathname: '/verify', params: { email: email.trim() } });
      }
    });
  };

  return (
    <Screen title="Sign in" back="/welcome">
      <Field label="Email" value={email} onChangeText={setEmail} autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} error={checked ? problems.email : null} />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" autoCapitalize="none" error={checked ? problems.password : null} onSubmitEditing={submit} />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button title="Sign in" busy={busy} onPress={submit} />
      <Button kind="quiet" title="Forgot your password?" onPress={() => router.push('/reset-password')} />
    </Screen>
  );
}
