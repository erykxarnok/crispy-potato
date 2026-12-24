import { accessLabel, canOpen, contentNotice, difficultyLabel, formatMinutes, nextLesson, plural, practiceModeLabel } from '@strikecode/core';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { QueryView } from '@/components/QueryView';
import { Screen } from '@/components/Screen';
import { Button, Card, Notice, ProgressBar, Row, Section, Tag, Text } from '@/components/ui';
import { BulletList } from '@/features/BulletList';
import { LessonRow } from '@/features/cards';
import { useCourse, useEntitlement, useProgress } from '@/lib/queries';
import { space } from '@/theme';

export default function Course() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const course = useCourse(slug);
  return (
    <Screen back="/explore">
      <QueryView query={course}>{(data) => <CourseContent course={data} />}</QueryView>
    </Screen>
  );
}

function CourseContent({ course }: { course: NonNullable<ReturnType<typeof useCourse>['data']> }) {
  const completed = useProgress().data?.completedIds ?? new Set<string>();
  const hasPremium = useEntitlement().data?.hasPremium ?? false;
  const { lessons } = course;
  // canOpen only needs the access tier, but shares its type with the plan.
  const access = { id: course.id, category_id: '', difficulty: course.difficulty, access: course.access, position: 0 };
  const done = lessons.filter((lesson) => completed.has(lesson.id)).length;
  const next = nextLesson(lessons.filter((lesson) => canOpen(lesson, access, hasPremium)), completed);
  const target = next ?? lessons.find((lesson) => canOpen(lesson, access, hasPremium));
  const notice = contentNotice(course);

  return (
    <>
      <View style={{ gap: space.m }}>
        <Text variant="label" tone="accent">{course.category?.name}</Text>
        <Text variant="display">{course.title}</Text>
        <Text tone="muted">{course.description}</Text>
        <Row style={{ flexWrap: 'wrap', columnGap: space.l }}>
          <Tag label={accessLabel[course.access]} tone={course.access === 'free' ? 'accent' : 'text'} />
          <Tag label={difficultyLabel[course.difficulty]} />
          <Tag label={plural(lessons.length, 'lesson')} />
          <Tag label={formatMinutes(lessons.reduce((sum, lesson) => sum + lesson.estimated_minutes, 0))} icon="clock" />
        </Row>
      </View>
      {notice ? <Notice title={`${notice} content`}>This course is for testing the app. No instructor has reviewed it.</Notice> : null}
      {done > 0 ? (
        <View style={{ gap: space.xs }}>
          <ProgressBar value={done / lessons.length} label="Course progress" />
          <Text variant="small" tone="muted">{done} of {plural(lessons.length, 'lesson')} complete</Text>
        </View>
      ) : null}
      {target ? (
        <Button
          title={!next ? 'Train again' : done > 0 ? 'Continue course' : course.access === 'premium' && !hasPremium ? 'Try the free lesson' : 'Start course'}
          onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: target.id } })}
        />
      ) : null}
      {course.safety_information ? <Notice icon="shield" title="Safety">{course.safety_information}</Notice> : null}
      {course.learning_outcomes.length ? <Section title="What you'll learn"><BulletList items={course.learning_outcomes} /></Section> : null}
      {course.prerequisites.length ? (
        <Section title="Do this first">
          {course.prerequisites.flatMap(({ required }) => (required ? [
            <Button key={required.slug} kind="secondary" title={required.title} onPress={() => router.push({ pathname: '/course/[slug]', params: { slug: required.slug } })} />,
          ] : []))}
        </Section>
      ) : null}
      <Section title="Lessons">
        <View>
          {lessons.map((lesson) => (
            <LessonRow
              key={lesson.id}
              id={lesson.id}
              title={lesson.title}
              detail={`${formatMinutes(lesson.estimated_minutes)}, ${practiceModeLabel[lesson.practice_mode].toLowerCase()}${course.access === 'premium' && lesson.is_free_preview ? ', free' : ''}`}
              state={completed.has(lesson.id) ? 'done' : canOpen(lesson, access, hasPremium) ? 'open' : 'locked'}
            />
          ))}
        </View>
      </Section>
      <Section title="Instructor">
        {course.instructors.length ? course.instructors.map((instructor) => (
          <Card key={instructor.id}>
            <Text variant="strong">{instructor.display_name}</Text>
            {instructor.is_verified ? <Tag label="Credentials verified" tone="accent" icon="check" /> : <Tag label="Credentials not verified" />}
            {instructor.biography ? <Text variant="small" tone="muted">{instructor.biography}</Text> : null}
          </Card>
        )) : <Text tone="muted">No instructor has been assigned yet.</Text>}
      </Section>
    </>
  );
}
