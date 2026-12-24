import { codeProblem, emailProblem, passwordProblem, PASSWORD_MIN_LENGTH } from '@strikecode/core';
import { useState } from 'react';

import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Button, Notice, Text } from '@/components/ui';
import { auth } from '@/lib/auth';
import { useAction } from '@/lib/useAction';

export default function ResetPassword() {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [checked, setChecked] = useState(false);
  const { busy, error, run } = useAction();
  const problems = { email: emailProblem(email), code: codeProblem(code), password: passwordProblem(password, email) };

  const request = async () => {
    setChecked(true);
    if (problems.email) return;
    if (await run(() => auth.requestPasswordReset(email))) {
      setChecked(false);
      setCode('');
      setStep('code');
    }
  };
  const reset = () => {
    setChecked(true);
    if (!problems.code && !problems.password) void run(() => auth.resetPassword(email, code, password));
  };

  return (
    <Screen title="Reset password" back="/welcome">
      {step === 'email' ? (
        <>
          <Text tone="muted">Enter your account email and we&apos;ll send you a code.</Text>
          <Field label="Email" value={email} onChangeText={setEmail} autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} error={checked ? problems.email : null} onSubmitEditing={request} />
          {error ? <Notice tone="danger">{error}</Notice> : null}
          <Button title="Send code" busy={busy} onPress={request} />
        </>
      ) : (
        <>
          <Text tone="muted">If {email.trim()} has an account, a 6-digit code is on its way.</Text>
          <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} error={checked ? problems.code : null} />
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" autoCapitalize="none" hint={`At least ${PASSWORD_MIN_LENGTH} characters. You'll be signed out on your other devices.`} error={checked ? problems.password : null} onSubmitEditing={reset} />
          {error ? <Notice tone="danger">{error}</Notice> : null}
          <Button title="Set new password" busy={busy} onPress={reset} />
          <Button kind="quiet" title="Send another code" disabled={busy} onPress={() => setStep('email')} />
        </>
      )}
    </Screen>
  );
}
