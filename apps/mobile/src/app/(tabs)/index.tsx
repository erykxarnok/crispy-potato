import { formatMinutes, plural } from '@strikecode/core';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Button, Card, Loading, Message, ProgressBar, Row, Section, Text } from '@/components/ui';
import { CourseCard, LessonRow } from '@/features/cards';
import { Milestones } from '@/features/Milestones';
import { useTraining, type Training } from '@/features/useTraining';
import { errorMessage } from '@/lib/errors';
import { color, space } from '@/theme';

function greeting(name: string | null) {
  const hour = new Date().getHours();
  const words = hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${words}, ${name}` : words;
}

export default function Home() {
  const training = useTraining();
  return (
    <Screen refreshing={training.isRefreshing} onRefresh={() => void training.refresh()}>
      <Text variant="title">{greeting(training.name)}</Text>
      {training.failed ? (
        <Message title="Couldn't load your training" body={errorMessage(training.failed.error)} action={<Button kind="secondary" title="Try again" onPress={() => void training.refresh()} />} />
      ) : training.isPending ? <Loading /> : <HomeContent training={training} />}
    </Screen>
  );
}

function HomeContent({ training }: { training: Training }) {
  const { plan, active, recommended, milestones, summary, daysGoal, minutes } = training;
  const done = plan.filter((item) => item.done).length;
  const first = plan.find((item) => !item.done);
  const total = plan.reduce((sum, item) => sum + item.lesson.estimated_minutes, 0);
  const current = active.find((item) => item.next);

  return (
    <>
      <Row style={{ gap: space.xl, flexWrap: 'wrap' }}>
        <Row>
          <Icon name="flame" color={summary?.streak_days ? color.accent : color.muted} />
          <Text variant="strong">{summary?.streak_days ?? 0}-day streak</Text>
        </Row>
        <Text tone="muted">
          {daysGoal ? `${summary?.days_trained_this_week ?? 0} of ${daysGoal} days this week` : `${plural(summary?.days_trained_this_week ?? 0, 'day')} trained this week`}
        </Text>
      </Row>

      <Section title="Today's training">
        {plan.length === 0 ? (
          <Message title="Nothing planned" body="There are no lessons ready for you right now. Look through the courses to choose one." action={<Button kind="secondary" title="Explore courses" onPress={() => router.navigate('/explore')} />} />
        ) : (
          <Card>
            <Text variant="small" tone="muted">{done} of {plural(plan.length, 'lesson')} done. About {formatMinutes(total)}, for your {minutes}-minute day.</Text>
            <ProgressBar value={done / plan.length} label="Today's progress" />
            <View>
              {plan.map(({ lesson, done: isDone }) => (
                <LessonRow key={lesson.id} id={lesson.id} title={lesson.title} detail={formatMinutes(lesson.estimated_minutes)} state={isDone ? 'done' : 'open'} />
              ))}
            </View>
            {first ? (
              <Button title={done ? 'Continue training' : 'Start training'} onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: first.lesson.id } })} />
            ) : (
              <Text variant="strong" tone="accent">You finished today&apos;s plan. Rest well.</Text>
            )}
          </Card>
        )}
      </Section>

      {current ? (
        <Section title="Continue learning">
          <CourseCard course={current.course} completed={current.completed} />
        </Section>
      ) : null}
      {recommended.length > 0 ? (
        <Section title="Recommended for you">
          {recommended.slice(0, 3).map((course) => <CourseCard key={course.id} course={course} />)}
        </Section>
      ) : null}
      {milestones.length > 0 ? (
        <Section title="Next milestones">
          <Milestones items={milestones} />
        </Section>
      ) : null}
    </>
  );
}
