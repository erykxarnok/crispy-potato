import { useState } from 'react';
import { View } from 'react-native';

import { Field } from '@/components/Field';
import { Button, Card, Notice, Section, Text } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { useSendSupportRequest, useSupportRequests } from '@/lib/queries';
import { space } from '@/theme';

const statusText = { open: 'Received', in_progress: 'Being looked at', resolved: 'Resolved' } as const;

export function SupportForm() {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [checked, setChecked] = useState(false);
  const send = useSendSupportRequest();
  const requests = useSupportRequests();
  const problems = {
    subject: subject.trim().length < 3 ? 'Add a short subject.' : null,
    message: message.trim().length < 10 ? 'Tell us a little more.' : null,
  };
  const submit = () => {
    setChecked(true);
    if (problems.subject || problems.message) return;
    send.mutate({ subject: subject.trim(), message: message.trim() }, {
      onSuccess: () => {
        setSubject('');
        setMessage('');
        setChecked(false);
      },
    });
  };
  return (
    <>
      <Field label="Subject" value={subject} onChangeText={setSubject} maxLength={120} error={checked ? problems.subject : null} />
      <Field label="Message" value={message} onChangeText={setMessage} multiline maxLength={4000} error={checked ? problems.message : null} />
      {send.isError ? <Notice tone="danger">{errorMessage(send.error)}</Notice> : null}
      {send.isSuccess ? <Notice tone="accent" icon="check">We received your message.</Notice> : null}
      <Button title="Send" busy={send.isPending} onPress={submit} />
      {requests.data?.length ? (
        <Section title="Your requests">
          <Card style={{ gap: space.l }}>
            {requests.data.map((request) => (
              <View key={request.id}>
                <Text variant="strong">{request.subject}</Text>
                <Text variant="small" tone="muted">{statusText[request.status]}, {new Date(request.created_at).toLocaleDateString()}</Text>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}
    </>
  );
}
