import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Difficulty, Objective } from '@strikecode/core';

import { CATALOGUE } from './queryClient';
import { useUser } from './session';
import { supabase } from './supabase';

async function unwrap<T>(request: PromiseLike<{ data: T; error: unknown }>): Promise<NonNullable<T>> {
  const { data, error } = await request;
  if (error) throw error;
  if (data === null || data === undefined) throw new Error('No data returned');
  return data;
}

// Account ----------------------------------------------------------------------------------------

export function useProfile() {
  const { userId } = useUser();
  return useQuery({
    queryKey: ['me', userId, 'profile'],
    enabled: userId !== '',
    queryFn: async () => {
      const [profile, preferences, disciplines] = await Promise.all([
        unwrap(supabase.from('profiles').select('display_name, time_zone, account_status, onboarded_at').eq('id', userId).single()),
        unwrap(supabase.from('user_preferences').select('experience_level, objective, minutes_per_day, days_per_week').eq('user_id', userId).single()),
        unwrap(supabase.from('user_disciplines').select('category_id')),
      ]);
      return { ...profile, ...preferences, categoryIds: disciplines.map((row) => row.category_id) };
    },
  });
}

export interface TrainingAnswers {
  level: Difficulty | null;
  objective: Objective | null;
  minutes: number | null;
  days: number | null;
  categoryIds: string[];
}

export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export function useSaveTrainingAnswers() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (answers: TrainingAnswers) => {
      const { error } = await supabase.rpc('complete_onboarding', {
        p_time_zone: deviceTimeZone(),
        p_experience_level: answers.level ?? undefined,
        p_objective: answers.objective ?? undefined,
        p_minutes_per_day: answers.minutes ?? undefined,
        p_days_per_week: answers.days ?? undefined,
        p_category_ids: answers.categoryIds,
      });
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['me'] }),
  });
}

export function useUpdateProfile() {
  const client = useQueryClient();
  const { userId } = useUser();
  return useMutation({
    mutationFn: async (changes: { display_name?: string; time_zone?: string }) => {
      const { error } = await supabase.from('profiles').update(changes).eq('id', userId);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['me'] }),
  });
}

export function useEntitlement() {
  const { userId } = useUser();
  return useQuery({
    queryKey: ['me', userId, 'entitlement'],
    queryFn: async () => {
      const [hasPremium, records] = await Promise.all([
        supabase.rpc('has_premium_access').then(({ data, error }) => {
          if (error) throw error;
          return data === true;
        }),
        unwrap(supabase.from('subscription_entitlements').select('status, current_period_ends_at, will_renew').eq('user_id', userId)),
      ]);
      return { hasPremium, record: records[0] ?? null };
    },
  });
}

// Catalogue --------------------------------------------------------------------------------------

export function useCatalogue() {
  return useQuery({
    queryKey: [CATALOGUE, 'all'],
    queryFn: async () => {
      const [categories, courses] = await Promise.all([
        unwrap(supabase.from('categories').select('id, slug, name, overview, learning_objectives').order('position')),
        unwrap(supabase.from('course_overview').select('*').order('position')),
      ]);
      // View columns are typed as nullable, but these come straight from not-null columns.
      return { categories, courses: courses as { [K in keyof (typeof courses)[number]]: NonNullable<(typeof courses)[number][K]> }[] };
    },
  });
}
export type CourseSummary = NonNullable<ReturnType<typeof useCatalogue>['data']>['courses'][number];

const LESSON_FIELDS = 'id, course_id, title, summary, position, estimated_minutes, practice_mode, is_free_preview, is_sample, status';

export function useCourse(slug: string) {
  return useQuery({
    queryKey: [CATALOGUE, 'course', slug],
    queryFn: async () => {
      const course = await unwrap(
        supabase
          .from('courses')
          .select(
            `id, slug, title, description, difficulty, access, learning_outcomes, safety_information, status, is_sample,
             category:categories(name, slug), lessons(${LESSON_FIELDS}),
             prerequisites:course_prerequisites!course_prerequisites_course_id_fkey(required:courses!course_prerequisites_required_course_id_fkey(slug, title)),
             course_instructors(instructor_id)`,
          )
          .eq('slug', slug)
          .maybeSingle(),
      );
      const instructorIds = course.course_instructors.map((row) => row.instructor_id);
      const instructors = instructorIds.length
        ? await unwrap(supabase.from('instructor_profiles').select('id, display_name, biography, is_verified').in('id', instructorIds))
        : [];
      return { ...course, instructors, lessons: [...course.lessons].sort((a, b) => a.position - b.position) };
    },
  });
}

/** Lessons of a few courses at once, for the plan and for progress bars. */
export function useLessonsOf(courseIds: string[]) {
  const ids = [...courseIds].sort();
  return useQuery({
    queryKey: [CATALOGUE, 'lessons', ids],
    enabled: ids.length > 0,
    queryFn: () => unwrap(supabase.from('lessons').select(LESSON_FIELDS).in('course_id', ids).order('position')),
  });
}

export function useLesson(id: string) {
  return useQuery({
    queryKey: ['lesson', id],
    queryFn: async () => {
      const [lesson, access] = await Promise.all([
        unwrap(
          supabase
            .from('lessons')
            .select(
              `${LESSON_FIELDS}, safety_notes, practice_seconds, course:courses(slug, title),
               content:lesson_content(description, warm_up, common_mistakes), steps:lesson_steps(id, position, title, instruction), video:lesson_videos(status)`,
            )
            .eq('id', id)
            .maybeSingle(),
        ),
        supabase.rpc('can_open_lesson', { p_lesson_id: id }),
      ]);
      if (access.error) throw access.error;
      return { ...lesson, canOpen: access.data === true, steps: [...lesson.steps].sort((a, b) => a.position - b.position) };
    },
  });
}

export function usePlaybackUrl(lessonId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['playback', lessonId],
    enabled,
    // Signed links last two hours. Fetch a new one well before that, and never reuse one from an earlier visit.
    staleTime: 60 * 60 * 1000,
    gcTime: 0,
    retry: 1,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<{ url: string }>('lesson-playback', { body: { lessonId } });
      if (error || !data?.url) throw error ?? new Error('No playback URL');
      return data.url;
    },
  });
}

// The learner's own training ---------------------------------------------------------------------

export function useSummary() {
  const { userId } = useUser();
  return useQuery({
    queryKey: ['me', userId, 'training', 'summary'],
    queryFn: async () => {
      const summary = await unwrap(supabase.rpc('my_training_summary'));
      return summary as {
        today: string;
        streak_days: number;
        lessons_completed: number;
        courses_completed: number;
        sessions_today: number;
        days_trained_this_week: number;
        practice_seconds: number;
      };
    },
  });
}

export function useProgress() {
  const { userId } = useUser();
  return useQuery({
    queryKey: ['me', userId, 'training', 'progress'],
    queryFn: async () => {
      const [enrollments, lessons, today] = await Promise.all([
        unwrap(supabase.from('enrollments').select('course_id, completed_at, updated_at').not('course_id', 'is', null)),
        readAllProgress(),
        unwrap(supabase.from('training_sessions').select('lesson_id, local_date').order('created_at', { ascending: false }).limit(50)),
      ]);
      const completedIds = new Set(lessons.filter((row) => row.status === 'completed').map((row) => row.lesson_id));
      return { enrollments, lessons, completedIds, recentSessions: today };
    },
  });
}

async function readAllProgress() {
  const page = 1000;
  const rows = [];
  for (let from = 0; ; from += page) {
    const batch = await unwrap(
      supabase
        .from('lesson_progress')
        .select('lesson_id, status, position_seconds, updated_at, lesson:lessons(course_id)')
        .order('updated_at', { ascending: false })
        .order('lesson_id')
        .range(from, from + page - 1),
    );
    rows.push(...batch);
    if (batch.length < page) return rows;
  }
}

export function useHistory() {
  const { userId } = useUser();
  const size = 20;
  return useInfiniteQuery({
    queryKey: ['me', userId, 'training', 'history'],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      unwrap(
        supabase
          .from('training_sessions')
          .select('id, lesson_id, local_date, practice_seconds, lesson:lessons(title)')
          .order('created_at', { ascending: false })
          .range(pageParam, pageParam + size - 1),
      ),
    getNextPageParam: (last, pages) => (last.length === size ? pages.length * size : undefined),
  });
}

export function useAchievements() {
  const { userId } = useUser();
  return useQuery({
    queryKey: ['me', userId, 'training', 'achievements'],
    queryFn: async () => {
      const [all, earned] = await Promise.all([
        unwrap(supabase.from('achievements').select('id, title, description, metric, threshold').order('threshold')),
        unwrap(supabase.from('user_achievements').select('achievement_id')),
      ]);
      return { all, earnedIds: new Set(earned.map((row) => row.achievement_id)) };
    },
  });
}

export function useBookmarks() {
  const { userId } = useUser();
  return useQuery({
    queryKey: ['me', userId, 'bookmarks'],
    queryFn: () => unwrap(supabase.from('bookmarks').select('lesson_id, lesson:lessons(title, course:courses(title))').order('created_at', { ascending: false })),
  });
}

export function useToggleBookmark() {
  const client = useQueryClient();
  const { userId } = useUser();
  return useMutation({
    mutationFn: async ({ lessonId, saved }: { lessonId: string; saved: boolean }) => {
      const { error } = saved
        ? await supabase.from('bookmarks').delete().eq('lesson_id', lessonId).eq('user_id', userId)
        : await supabase.from('bookmarks').insert({ lesson_id: lessonId });
      // Already saved from another device: that is what was asked for.
      if (error && error.code !== '23505') throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['me', userId, 'bookmarks'] }),
  });
}

export async function startLesson(lessonId: string) {
  const { error } = await supabase.rpc('start_lesson', { p_lesson_id: lessonId });
  if (error) throw error;
}

export async function saveLessonPosition(lessonId: string, seconds: number) {
  await supabase.rpc('save_lesson_position', { p_lesson_id: lessonId, p_seconds: Math.floor(seconds) });
}

export interface LessonResult {
  course_completed: boolean;
  streak_days: number;
  new_achievements: string[];
}

export function useCompleteLesson() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ lessonId, practiceSeconds }: { lessonId: string; practiceSeconds: number }) => {
      const result = await unwrap(supabase.rpc('complete_lesson', { p_lesson_id: lessonId, p_practice_seconds: Math.round(practiceSeconds) }));
      return result as unknown as LessonResult;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['me'] }),
  });
}

// Support ----------------------------------------------------------------------------------------

export function useSupportRequests() {
  const { userId } = useUser();
  return useQuery({
    queryKey: ['me', userId, 'support'],
    queryFn: () => unwrap(supabase.from('support_requests').select('id, subject, status, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(20)),
  });
}

export function useSendSupportRequest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (request: { subject: string; message: string }) => {
      const { error } = await supabase.from('support_requests').insert(request);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['me'] }),
  });
}
