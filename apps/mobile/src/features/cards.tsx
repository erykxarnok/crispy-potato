import { accessLabel, contentNotice, difficultyLabel, formatMinutes, plural } from '@strikecode/core';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ProgressBar, Row, Tag, Text } from '@/components/ui';
import type { CourseSummary } from '@/lib/queries';
import { color, radius, space } from '@/theme';

export function PressableCard({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable role="link" aria-label={label} onPress={onPress} style={({ pressed }) => [styles.card, pressed && { backgroundColor: color.raised }]}>
      {children}
    </Pressable>
  );
}

export function ContentTag({ item }: { item: Parameters<typeof contentNotice>[0] }) {
  const notice = contentNotice(item);
  return notice ? <Tag label={notice} tone="caution" icon="alert" /> : null;
}

export function CourseCard({ course, completed }: { course: CourseSummary; completed?: number }) {
  return (
    <PressableCard label={course.title} onPress={() => router.push({ pathname: '/course/[slug]', params: { slug: course.slug } })}>
      <Text variant="heading" role="none">{course.title}</Text>
      <Text variant="small" tone="muted">{course.summary}</Text>
      <Row style={{ flexWrap: 'wrap', columnGap: space.l }}>
        <Tag label={accessLabel[course.access]} tone={course.access === 'free' ? 'accent' : 'text'} icon={course.access === 'free' ? undefined : 'lock'} />
        <Tag label={difficultyLabel[course.difficulty]} />
        <Tag label={`${plural(course.lesson_count, 'lesson')}, ${formatMinutes(course.total_minutes)}`} />
        <ContentTag item={course} />
      </Row>
      {completed !== undefined && course.lesson_count > 0 ? (
        <View style={{ gap: space.xs }}>
          <ProgressBar value={completed / course.lesson_count} label={`${course.title} progress`} />
          <Text variant="small" tone="muted">{completed} of {plural(course.lesson_count, 'lesson')} complete</Text>
        </View>
      ) : null}
    </PressableCard>
  );
}

export function LessonRow({ id, title, detail, state }: { id: string; title: string; detail: string; state: 'done' | 'open' | 'locked' }) {
  const spoken = { done: 'Completed', open: '', locked: 'Premium' }[state];
  return (
    <Pressable
      role="link"
      aria-label={[title, detail, spoken].filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/lesson/[id]', params: { id } })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.raised }]}
    >
      <View style={[styles.mark, state === 'done' && { backgroundColor: color.accent }]}>
        <Icon name={state === 'done' ? 'check' : state === 'locked' ? 'lock' : 'play'} size={16} color={state === 'done' ? color.onAccent : color.muted} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="strong">{title}</Text>
        <Text variant="small" tone="muted">{detail}</Text>
      </View>
      <Icon name="forward" size={18} color={color.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.surface, borderRadius: radius.m, padding: space.l, gap: space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.m, paddingHorizontal: space.s, marginHorizontal: -space.s, borderRadius: radius.s, minHeight: 56 },
  mark: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.raised },
});
