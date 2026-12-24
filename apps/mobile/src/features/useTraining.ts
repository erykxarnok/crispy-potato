import { buildTodayPlan, canOpen, nextLesson, recommendCourses, upcomingMilestones, type LearnerState } from '@strikecode/core';

import { useAchievements, useCatalogue, useEntitlement, useLessonsOf, useProfile, useProgress, useSummary } from '@/lib/queries';

const DEFAULT_MINUTES = 20;

/** Everything Home and My training derive from the catalogue and the learner's own records. */
export function useTraining() {
  const catalogue = useCatalogue();
  const profile = useProfile();
  const progress = useProgress();
  const summary = useSummary();
  const entitlement = useEntitlement();
  const achievements = useAchievements();
  const queries = [catalogue, profile, progress, summary, entitlement, achievements];

  const courses = catalogue.data?.courses ?? [];
  const lastUsed = new Map<string, string>();
  for (const row of progress.data?.lessons ?? []) {
    if (row.lesson && !lastUsed.has(row.lesson.course_id)) lastUsed.set(row.lesson.course_id, row.updated_at);
  }
  const enrolled = [...(progress.data?.enrollments ?? [])].sort((a, b) =>
    (lastUsed.get(b.course_id!) ?? b.updated_at).localeCompare(lastUsed.get(a.course_id!) ?? a.updated_at),
  );
  const learner: LearnerState = {
    level: profile.data?.experience_level ?? null,
    categoryIds: profile.data?.categoryIds ?? [],
    hasPremium: entitlement.data?.hasPremium ?? false,
    completedLessonIds: progress.data?.completedIds ?? new Set(),
    activeCourseIds: enrolled.filter((row) => !row.completed_at).map((row) => row.course_id!),
  };
  const finishedIds = enrolled.filter((row) => row.completed_at).map((row) => row.course_id!);
  const recommended = recommendCourses(courses.filter((c) => c.lesson_count > 0 && !finishedIds.includes(c.id)), learner).slice(0, 4);

  const todayIds = summary.data ? [...new Set((progress.data?.recentSessions ?? []).filter((s) => s.local_date === summary.data.today).map((s) => s.lesson_id))] : [];
  const todayCourseIds = (progress.data?.lessons ?? []).filter((row) => todayIds.includes(row.lesson_id)).flatMap((row) => (row.lesson ? [row.lesson.course_id] : []));
  const lessonsQuery = useLessonsOf([...new Set([...enrolled.map((row) => row.course_id!), ...recommended.map((c) => c.id), ...todayCourseIds])]);
  const lessons = lessonsQuery.data ?? [];

  const minutes = profile.data?.minutes_per_day ?? DEFAULT_MINUTES;
  const plan = buildTodayPlan({ courses: courses.filter((c) => !finishedIds.includes(c.id)), lessons, learner, minutes, completedTodayIds: todayIds });
  const completedIn = (courseId: string) => lessons.filter((l) => l.course_id === courseId && learner.completedLessonIds.has(l.id)).length;
  const inCatalogue = (ids: readonly string[]) => ids.flatMap((id) => courses.filter((course) => course.id === id));

  const active = inCatalogue(learner.activeCourseIds).map((course) => {
    const next = nextLesson(lessons.filter((l) => l.course_id === course.id), learner.completedLessonIds);
    return { course, completed: completedIn(course.id), next: next && canOpen(next, course, learner.hasPremium) ? next : null };
  });

  return {
    isPending: queries.some((q) => q.isPending) || lessonsQuery.isLoading,
    failed: [...queries, lessonsQuery].find((q) => q.isError && q.data === undefined) ?? null,
    isRefreshing: queries.some((q) => q.isRefetching),
    refresh: () => Promise.all([...queries, lessonsQuery].map((q) => q.refetch())),
    name: profile.data?.display_name ?? null,
    daysGoal: profile.data?.days_per_week ?? null,
    summary: summary.data,
    minutes,
    plan,
    active,
    finished: inCatalogue(finishedIds),
    recommended,
    earned: (achievements.data?.all ?? []).filter((a) => achievements.data?.earnedIds.has(a.id)),
    milestones: upcomingMilestones(achievements.data?.all ?? [], achievements.data?.earnedIds ?? new Set(), {
      lessons_completed: summary.data?.lessons_completed ?? 0,
      courses_completed: summary.data?.courses_completed ?? 0,
      streak_days: summary.data?.streak_days ?? 0,
    }),
  };
}
export type Training = ReturnType<typeof useTraining>;
