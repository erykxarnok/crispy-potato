import { useState } from 'react';
import { View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Button, Notice, ProgressBar, Text } from '@/components/ui';
import { NO_ANSWERS, QUESTIONS, Question } from '@/features/TrainingQuestions';
import { errorMessage } from '@/lib/errors';
import { useSaveTrainingAnswers, type TrainingAnswers } from '@/lib/queries';
import { space } from '@/theme';

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<TrainingAnswers>(NO_ANSWERS);
  const save = useSaveTrainingAnswers();

  const question = QUESTIONS[step]!;
  const answer = answers[question.key];
  const answered = Array.isArray(answer) ? answer.length > 0 : answer !== null;
  const isLast = step === QUESTIONS.length - 1;
  const next = () => (isLast ? save.mutate(answers) : setStep(step + 1));

  return (
    <Screen>
      <View style={{ gap: space.m }}>
        <ProgressBar value={(step + 1) / QUESTIONS.length} label="Setup progress" />
        <Text variant="small" tone="muted">Question {step + 1} of {QUESTIONS.length}. You can change this later.</Text>
        <Text variant="title">{question.title}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Question name={question.key} answers={answers} onChange={setAnswers} />
      </View>
      {save.isError ? <Notice tone="danger">{errorMessage(save.error)}</Notice> : null}
      <View style={{ gap: space.s }}>
        <Button title={isLast ? 'Finish' : answered ? 'Continue' : 'Skip'} kind={answered || isLast ? 'primary' : 'secondary'} busy={save.isPending} onPress={next} />
        {step > 0 ? <Button kind="quiet" title="Back" disabled={save.isPending} onPress={() => setStep(step - 1)} /> : null}
      </View>
    </Screen>
  );
}
