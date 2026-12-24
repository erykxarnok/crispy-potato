import { formatMinutes, plural } from '@strikecode/core';
import { View } from 'react-native';

import { QueryView } from '@/components/QueryView';
import { Screen } from '@/components/Screen';
import { Button, Card, Loading, Message, Section, Text } from '@/components/ui';
import { CourseCard, LessonRow } from '@/features/cards';
import { Milestones } from '@/features/Milestones';
import { useTraining, type Training } from '@/features/useTraining';
import { errorMessage } from '@/lib/errors';
import { useBookmarks, useHistory } from '@/lib/queries';
import { space } from '@/theme';

export default function MyTraining() {
  const training = useTraining();
  return (
    <Screen title="My training" refreshing={training.isRefreshing} onRefresh={() => void training.refresh()}>
      {training.failed ? (
        <Message title="Couldn't load your training" body={errorMessage(training.failed.error)} action={<Button kind="secondary" title="Try again" onPress={() => void training.refresh()} />} />
      ) : training.isPending ? <Loading /> : <Overview training={training} />}
      <SavedLessons />
      <History />
    </Screen>
  );
}

function Overview({ training: { summary, active, finished, earned, milestones } }: { training: Training }) {
  if (!summary) return null;
  const facts = [
    [plural(summary.streak_days, 'day'), 'current streak'],
    [String(summary.lessons_completed), 'lessons completed'],
    [formatMinutes(Math.round(summary.practice_seconds / 60)), 'practice timed'],
  ] as const;
  return (
    <>
      <Card style={{ gap: space.s }}>
        {facts.map(([value, label]) => (
          <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text tone="muted">{label[0]!.toUpperCase() + label.slice(1)}</Text>
            <Text variant="heading" role="none">{value}</Text>
          </View>
        ))}
      </Card>
      <Section title="Active courses">
        {active.length ? active.map(({ course, completed }) => <CourseCard key={course.id} course={course} completed={completed} />) : <Text tone="muted">Courses you start will appear here.</Text>}
      </Section>
      {finished.length ? <Section title="Completed courses">{finished.map((course) => <CourseCard key={course.id} course={course} completed={course.lesson_count} />)}</Section> : null}
      <Section title="Achievements">
        {earned.length ? (
          <Card>
            {earned.map((item) => (
              <View key={item.id}>
                <Text variant="strong" tone="accent">{item.title}</Text>
                <Text variant="small" tone="muted">{item.description}</Text>
              </View>
            ))}
          </Card>
        ) : null}
        {milestones.length ? <Milestones items={milestones} /> : null}
      </Section>
    </>
  );
}

function SavedLessons() {
  const bookmarks = useBookmarks();
  return (
    <Section title="Saved lessons">
      <QueryView query={bookmarks}>
        {(rows) => {
          // A saved lesson that was later unpublished comes back without its details.
          const available = rows.flatMap((row) => (row.lesson ? [{ id: row.lesson_id, ...row.lesson }] : []));
          return available.length ? (
            <View>{available.map((item) => <LessonRow key={item.id} id={item.id} title={item.title} detail={item.course?.title ?? ''} state="open" />)}</View>
          ) : <Text tone="muted">Tap the bookmark on a lesson to keep it here.</Text>;
        }}
      </QueryView>
    </Section>
  );
}

/** A calendar date with no time zone, so it can't slip to the day before. */
const formatDay = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

function History() {
  const history = useHistory();
  const sessions = history.data?.pages.flat() ?? [];
  return (
    <Section title="History">
      {history.isPending ? <Loading /> : history.isError && !history.data ? (
        <Button kind="secondary" title="Load history again" onPress={() => void history.refetch()} />
      ) : sessions.length === 0 ? <Text tone="muted">Lessons you complete will be listed here.</Text> : (
        <View>
          {sessions.map((session) => (
            <LessonRow
              key={session.id}
              id={session.lesson_id}
              title={session.lesson?.title ?? 'Lesson no longer available'}
              detail={`${formatDay(session.local_date)}${session.practice_seconds >= 60 ? `, ${formatMinutes(Math.round(session.practice_seconds / 60))} timed` : ''}`}
              state="done"
            />
          ))}
        </View>
      )}
      {history.hasNextPage ? <Button kind="secondary" title="Show more" busy={history.isFetchingNextPage} onPress={() => void history.fetchNextPage()} /> : null}
    </Section>
  );
}
