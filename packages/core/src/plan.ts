import type { AccessTier, Difficulty } from './types';

export interface PlanCourse {
  id: string;
  category_id: string;
  difficulty: Difficulty;
  access: AccessTier;
  position: number;
}

export interface PlanLesson {
  id: string;
  course_id: string;
  position: number;
  estimated_minutes: number;
  is_free_preview: boolean;
}

export interface LearnerState {
  level: Difficulty | null;
  categoryIds: readonly string[];
  hasPremium: boolean;
  completedLessonIds: ReadonlySet<string>;
  /** Most recently used first. */
  activeCourseIds: readonly string[];
}

const LEVELS: Record<Difficulty, number> = { beginner: 0, intermediate: 1, advanced: 2 };

/** Not started yet, best match first. Never suggests a level above the learner's own. */
export function recommendCourses<C extends PlanCourse>(courses: readonly C[], learner: LearnerState): C[] {
  const level = LEVELS[learner.level ?? 'beginner'];
  const score = (course: PlanCourse) =>
    (learner.categoryIds.includes(course.category_id) ? 0 : 10) +
    (course.access === 'free' || learner.hasPremium ? 0 : 5) +
    (level - LEVELS[course.difficulty]);
  return courses
    .filter((course) => LEVELS[course.difficulty] <= level && !learner.activeCourseIds.includes(course.id))
    .sort((a, b) => score(a) - score(b) || a.position - b.position);
}

export const canOpen = (lesson: PlanLesson, course: PlanCourse, hasPremium: boolean) =>
  course.access === 'free' || lesson.is_free_preview || hasPremium;

/** The next lesson to do in a course: the first unfinished one after the last finished, else the first unfinished. */
export function nextLesson<L extends Pick<PlanLesson, 'id' | 'position'>>(lessons: readonly L[], completed: ReadonlySet<string>): L | null {
  const ordered = [...lessons].sort((a, b) => a.position - b.position);
  const lastDone = ordered.findLastIndex((lesson) => completed.has(lesson.id));
  const isOpen = (lesson: L) => !completed.has(lesson.id);
  return ordered.slice(lastDone + 1).find(isOpen) ?? ordered.find(isOpen) ?? null;
}

export interface PlanItem<L> {
  lesson: L;
  done: boolean;
}

/**
 * Today's plan: what was already completed today, then unfinished lessons until the learner's daily
 * minutes are used. Keeping today's finished lessons in the plan means finishing one shows progress
 * instead of quietly adding another.
 */
export function buildTodayPlan<L extends PlanLesson>(input: {
  courses: readonly PlanCourse[];
  lessons: readonly L[];
  learner: LearnerState;
  minutes: number;
  completedTodayIds: readonly string[];
}): PlanItem<L>[] {
  const { courses, lessons, learner, minutes, completedTodayIds } = input;
  const today = new Set(completedTodayIds);
  const plan: PlanItem<L>[] = lessons.filter((lesson) => today.has(lesson.id)).map((lesson) => ({ lesson, done: true }));
  let used = plan.reduce((sum, item) => sum + item.lesson.estimated_minutes, 0);

  const active = learner.activeCourseIds.flatMap((id) => courses.filter((course) => course.id === id));
  for (const course of [...active, ...recommendCourses(courses, learner)]) {
    const open = lessons
      .filter((l) => l.course_id === course.id && !learner.completedLessonIds.has(l.id) && canOpen(l, course, learner.hasPremium))
      .sort((a, b) => a.position - b.position);
    for (const lesson of open) {
      // Always offer one lesson, even if it is longer than the time they have.
      if (plan.length > 0 && used + lesson.estimated_minutes > minutes) return plan;
      plan.push({ lesson, done: false });
      used += lesson.estimated_minutes;
    }
  }
  return plan;
}
