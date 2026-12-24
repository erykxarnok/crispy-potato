import { emailProblem, nameProblem, passwordProblem, PASSWORD_MIN_LENGTH } from '@strikecode/core';
import { router } from 'expo-router';
import { useState } from 'react';

import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Button, Notice } from '@/components/ui';
import { LegalLinks } from '@/features/LegalLinks';
import { auth } from '@/lib/auth';
import { useAction } from '@/lib/useAction';

export default function SignUp() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checked, setChecked] = useState(false);
  const { busy, error, run } = useAction();
  const problems = { name: nameProblem(name), email: emailProblem(email), password: passwordProblem(password, email) };

  const submit = () => {
    setChecked(true);
    if (problems.name || problems.email || problems.password) return;
    void run(async () => {
      if (await auth.signUp(name, email, password)) router.push({ pathname: '/verify', params: { email: email.trim() } });
    });
  };

  return (
    <Screen title="Create account" back="/welcome">
      <Field label="Name" value={name} onChangeText={setName} autoComplete="name" maxLength={60} error={checked ? problems.name : null} />
      <Field label="Email" value={email} onChangeText={setEmail} autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} error={checked ? problems.email : null} />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" autoCapitalize="none" hint={`At least ${PASSWORD_MIN_LENGTH} characters.`} error={checked ? problems.password : null} onSubmitEditing={submit} />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button title="Create account" busy={busy} onPress={submit} />
      <LegalLinks intro="By creating an account you accept our" />
    </Screen>
  );
}
