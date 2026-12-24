import { contentNotice, formatMinutes, practiceModeLabel } from '@strikecode/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { QueryView } from '@/components/QueryView';
import { Screen } from '@/components/Screen';
import { Button, Card, Loading, Message, Notice, Row, Section, Tag, Text } from '@/components/ui';
import { BulletList } from '@/features/BulletList';
import { LessonVideo } from '@/features/LessonVideo';
import { PracticeTimer } from '@/features/PracticeTimer';
import { errorMessage } from '@/lib/errors';
import { startLesson, useBookmarks, useCompleteLesson, useCourse, useLesson, useProgress, useToggleBookmark } from '@/lib/queries';
import { color, space } from '@/theme';

type LessonData = NonNullable<ReturnType<typeof useLesson>['data']>;

export default function Lesson() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lesson = useLesson(id);
  return (
    <Screen back="/explore" headerAction={lesson.data ? <BookmarkButton lessonId={id} /> : undefined}>
      <QueryView query={lesson}>{(data) => (data.canOpen ? <LessonContent key={id} lesson={data} /> : <LockedLesson lesson={data} />)}</QueryView>
    </Screen>
  );
}

function BookmarkButton({ lessonId }: { lessonId: string }) {
  const bookmarks = useBookmarks();
  const toggle = useToggleBookmark();
  if (!bookmarks.data) return null;
  const stored = bookmarks.data.some((row) => row.lesson_id === lessonId);
  // Show the tap at once; if saving fails this falls back to what is stored.
  const saved = toggle.isPending ? !toggle.variables.saved : stored;
  return (
    <Pressable
      role="button"
      aria-label={saved ? 'Remove from saved lessons' : 'Save lesson'}
      disabled={toggle.isPending}
      onPress={() => toggle.mutate({ lessonId, saved: stored })}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name="bookmark" filled={saved} color={toggle.isError ? color.danger : saved ? color.accent : color.text} />
    </Pressable>
  );
}

function LessonHeading({ lesson }: { lesson: LessonData }) {
  return (
    <View style={{ gap: space.s }}>
      <Text variant="label" tone="accent">{lesson.course?.title}</Text>
      <Text variant="title">{lesson.title}</Text>
      <Row style={{ flexWrap: 'wrap', columnGap: space.l }}>
        <Tag label={formatMinutes(lesson.estimated_minutes)} icon="clock" />
        <Tag label={practiceModeLabel[lesson.practice_mode]} />
      </Row>
    </View>
  );
}

function LockedLesson({ lesson }: { lesson: LessonData }) {
  return (
    <>
      <LessonHeading lesson={lesson} />
      <Text tone="muted">{lesson.summary}</Text>
      <Message
        title="This is a Premium lesson"
        body="Premium isn't on sale yet. Free courses and preview lessons are open to everyone."
        action={<Button kind="secondary" title="Browse courses" onPress={() => router.navigate('/explore')} />}
      />
    </>
  );
}

function LessonContent({ lesson }: { lesson: LessonData }) {
  const progress = useProgress();
  const complete = useCompleteLesson();
  const practised = useRef(0);
  const [startFailed, setStartFailed] = useState(false);
  useEffect(() => {
    startLesson(lesson.id).catch(() => setStartFailed(true));
  }, [lesson.id]);

  // The saved position must be known before the player is created.
  if (progress.isPending) return <Loading />;
  const record = progress.data?.lessons.find((row) => row.lesson_id === lesson.id);
  const { content, steps } = lesson;
  const notice = contentNotice(lesson);

  return (
    <>
      <LessonHeading lesson={lesson} />
      <LessonVideo lessonId={lesson.id} status={lesson.video?.status ?? null} startAt={record?.position_seconds ?? 0} />
      {notice ? <Notice title={`${notice} content`}>This lesson is for testing the app. No instructor has reviewed it.</Notice> : null}
      {lesson.practice_mode !== 'solo' ? (
        <Notice icon="alert" title={practiceModeLabel[lesson.practice_mode]}>Do not practise this alone or without a qualified instructor present.</Notice>
      ) : null}
      <Notice icon="shield" title="Before you start">
        <BulletList items={lesson.safety_notes} icon="shield" tint={color.caution} />
        <Text variant="small" tone="muted">Stop straight away if you feel pain or dizziness, or if you are injured. No training can guarantee your safety in a real confrontation.</Text>
      </Notice>
      {content?.description ? <Text>{content.description}</Text> : null}
      {content?.warm_up ? <Section title="Warm up"><Text>{content.warm_up}</Text></Section> : null}
      {steps.length ? (
        <Section title="Steps">
          {steps.map((step, index) => (
            <Row key={step.id} style={{ alignItems: 'flex-start', gap: space.l }}>
              <Text variant="title" tone="accent" style={{ minWidth: 20 }}>{index + 1}</Text>
              <View style={{ flex: 1, gap: space.xs }}>
                <Text variant="strong">{step.title}</Text>
                <Text tone="muted">{step.instruction}</Text>
              </View>
            </Row>
          ))}
        </Section>
      ) : null}
      {content?.common_mistakes.length ? <Section title="Common mistakes"><BulletList items={content.common_mistakes} icon="alert" tint={color.caution} /></Section> : null}
      {lesson.practice_seconds ? (
        <Section title="Practice">
          <PracticeTimer seconds={lesson.practice_seconds} onElapsed={(seconds) => { practised.current = seconds; }} />
        </Section>
      ) : null}

      {startFailed && !complete.data ? <Notice>You may be offline. You can read this lesson, but progress is saved only when you&apos;re connected.</Notice> : null}
      {complete.isError ? <Notice tone="danger">{errorMessage(complete.error)}</Notice> : null}
      {complete.data ? <Completed result={complete.data} /> : (
        <Button
          title={record?.status === 'completed' ? 'Log another session' : 'Complete lesson'}
          icon="check"
          busy={complete.isPending}
          onPress={() => complete.mutate({ lessonId: lesson.id, practiceSeconds: practised.current })}
        />
      )}
      <Neighbours lesson={lesson} />
    </>
  );
}

function Completed({ result }: { result: NonNullable<ReturnType<typeof useCompleteLesson>['data']> }) {
  return (
    <Card role="alert">
      <Text variant="heading" tone="accent">{result.course_completed ? 'Course complete' : 'Lesson complete'}</Text>
      <Text>{result.streak_days}-day streak.</Text>
      {result.new_achievements.length ? <Text>New achievement: {result.new_achievements.join(', ')}.</Text> : null}
    </Card>
  );
}

function Neighbours({ lesson }: { lesson: LessonData }) {
  const course = useCourse(lesson.course?.slug ?? '');
  const lessons = course.data?.lessons ?? [];
  const index = lessons.findIndex((item) => item.id === lesson.id);
  const previous = index > 0 ? lessons[index - 1] : undefined;
  const next = index >= 0 ? lessons[index + 1] : undefined;
  const open = (id: string) => router.replace({ pathname: '/lesson/[id]', params: { id } });
  if (!previous && !next) return null;
  return (
    <View style={{ gap: space.s }}>
      {next ? <Button kind="secondary" title={`Next: ${next.title}`} onPress={() => open(next.id)} /> : null}
      {previous ? <Button kind="quiet" title={`Previous: ${previous.title}`} onPress={() => open(previous.id)} /> : null}
    </View>
  );
}
