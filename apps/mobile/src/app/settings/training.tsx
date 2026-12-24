import { router } from 'expo-router';
import { useState } from 'react';

import { QueryView } from '@/components/QueryView';
import { Screen } from '@/components/Screen';
import { Button, Notice, Section } from '@/components/ui';
import { QUESTIONS, Question } from '@/features/TrainingQuestions';
import { errorMessage } from '@/lib/errors';
import { useProfile, useSaveTrainingAnswers, type TrainingAnswers } from '@/lib/queries';

export default function TrainingSettings() {
  const profile = useProfile();
  return (
    <Screen title="Training preferences" back="/profile">
      <QueryView query={profile}>
        {(data) => <Editor initial={{ level: data.experience_level, objective: data.objective, minutes: data.minutes_per_day, days: data.days_per_week, categoryIds: data.categoryIds }} />}
      </QueryView>
    </Screen>
  );
}

function Editor({ initial }: { initial: TrainingAnswers }) {
  const [answers, setAnswers] = useState(initial);
  const save = useSaveTrainingAnswers();
  return (
    <>
      {QUESTIONS.map(({ key, title }) => <Section key={key} title={title}><Question name={key} answers={answers} onChange={setAnswers} /></Section>)}
      {save.isError ? <Notice tone="danger">{errorMessage(save.error)}</Notice> : null}
      <Button title="Save" busy={save.isPending} onPress={() => save.mutate(answers, { onSuccess: () => (router.canGoBack() ? router.back() : router.replace('/profile')) })} />
    </>
  );
}
