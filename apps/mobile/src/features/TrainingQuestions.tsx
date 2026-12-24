import { DIFFICULTIES, difficultyLabel, objectiveLabel, plural, type Objective } from '@strikecode/core';
import { View } from 'react-native';

import { QueryView } from '@/components/QueryView';
import { Choice, Text } from '@/components/ui';
import { useCatalogue, type TrainingAnswers } from '@/lib/queries';
import { space } from '@/theme';

export const NO_ANSWERS: TrainingAnswers = { level: null, objective: null, minutes: null, days: null, categoryIds: [] };

export const QUESTIONS = [
  { key: 'level', title: 'What is your experience?' },
  { key: 'objective', title: 'What do you want to learn?' },
  { key: 'categoryIds', title: 'Which disciplines interest you?' },
  { key: 'minutes', title: 'How long can you train in a day?' },
  { key: 'days', title: 'How many days a week?' },
] as const;
export type QuestionKey = (typeof QUESTIONS)[number]['key'];

const MINUTES = [10, 20, 30, 45, 60];
const DAYS = [2, 3, 4, 5, 7];

export function Question({ name, answers, onChange }: { name: QuestionKey; answers: TrainingAnswers; onChange: (answers: TrainingAnswers) => void }) {
  const catalogue = useCatalogue();
  // Tapping the selected answer again clears it: every question is optional.
  const toggle = <K extends keyof TrainingAnswers>(key: K, value: TrainingAnswers[K]) =>
    onChange({ ...answers, [key]: answers[key] === value ? null : value });

  switch (name) {
    case 'level':
      return <Group>{DIFFICULTIES.map((level) => <Choice key={level} label={difficultyLabel[level]} selected={answers.level === level} onPress={() => toggle('level', level)} />)}</Group>;
    case 'objective':
      return <Group>{(Object.keys(objectiveLabel) as Objective[]).map((o) => <Choice key={o} label={objectiveLabel[o]} selected={answers.objective === o} onPress={() => toggle('objective', o)} />)}</Group>;
    case 'minutes':
      return <Group>{MINUTES.map((n) => <Choice key={n} label={`${n} minutes`} selected={answers.minutes === n} onPress={() => toggle('minutes', n)} />)}</Group>;
    case 'days':
      return <Group>{DAYS.map((n) => <Choice key={n} label={plural(n, 'day')} selected={answers.days === n} onPress={() => toggle('days', n)} />)}</Group>;
    case 'categoryIds':
      return (
        <QueryView query={catalogue}>
          {({ categories }) => (
            <View style={{ gap: space.s }}>
              <Text variant="small" tone="muted">Choose as many as you like.</Text>
              {categories.map((category) => {
                const selected = answers.categoryIds.includes(category.id);
                return (
                  <Choice
                    key={category.id}
                    multiple
                    label={category.name}
                    selected={selected}
                    onPress={() => onChange({ ...answers, categoryIds: selected ? answers.categoryIds.filter((id) => id !== category.id) : [...answers.categoryIds, category.id] })}
                  />
                );
              })}
            </View>
          )}
        </QueryView>
      );
  }
}

const Group = ({ children }: { children: React.ReactNode }) => <View role="radiogroup" style={{ gap: space.s }}>{children}</View>;
