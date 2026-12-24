import {
  buildTodayPlan, codeProblem, contentNotice, createTimer, elapsedSeconds, emailProblem, formatClock, formatMinutes, isFinished,
  nextLesson, passwordProblem, pauseTimer, recommendCourses, remainingSeconds, startTimer, upcomingMilestones,
  type LearnerState, type PlanCourse, type PlanLesson,
} from './index';

const course = (id: string, extra: Partial<PlanCourse> = {}): PlanCourse => ({ id, category_id: 'boxing', difficulty: 'beginner', access: 'free', position: 1, ...extra });
const lesson = (id: string, course_id: string, position: number, minutes = 10, preview = false): PlanLesson => ({ id, course_id, position, estimated_minutes: minutes, is_free_preview: preview });
const learner = (extra: Partial<LearnerState> = {}): LearnerState => ({ level: 'beginner', categoryIds: [], hasPremium: false, completedLessonIds: new Set(), activeCourseIds: [], ...extra });
const ids = (plan: { lesson: PlanLesson; done: boolean }[]) => plan.map((item) => (item.done ? `${item.lesson.id}*` : item.lesson.id));

describe("today's plan", () => {
  const courses = [course('a'), course('b', { position: 2 })];
  const lessons = [lesson('a1', 'a', 1), lesson('a2', 'a', 2), lesson('b1', 'b', 1), lesson('b2', 'b', 2)];
  const plan = (extra: Partial<LearnerState>, minutes = 20, completedTodayIds: string[] = [], list = lessons, from = courses) =>
    ids(buildTodayPlan({ courses: from, lessons: list, learner: learner(extra), minutes, completedTodayIds }));

  it('fills the available minutes in order', () => expect(plan({})).toEqual(['a1', 'a2']));
  it('continues the active course before suggesting a new one', () =>
    expect(plan({ activeCourseIds: ['b'], completedLessonIds: new Set(['b1']) })).toEqual(['b2', 'a1']));
  it("keeps today's finished lessons and does not add more", () =>
    expect(plan({ completedLessonIds: new Set(['a1', 'a2']), activeCourseIds: ['a'] }, 20, ['a1', 'a2'])).toEqual(['a1*', 'a2*']));
  it('offers one lesson even when it is longer than the time available', () =>
    expect(plan({}, 5, [], [lesson('long', 'a', 1, 30)])).toEqual(['long']));
  it('leaves out locked lessons but keeps free previews', () => {
    const paid = [course('p', { access: 'premium' })];
    const list = [lesson('p1', 'p', 1, 5, true), lesson('p2', 'p', 2, 5)];
    expect(plan({}, 20, [], list, paid)).toEqual(['p1']);
    expect(plan({ hasPremium: true }, 20, [], list, paid)).toEqual(['p1', 'p2']);
  });
  it('is empty when there is nothing to train', () => expect(plan({}, 20, [], [], [])).toEqual([]));
});

it('recommends chosen disciplines first and never a harder level', () => {
  const list = [course('box'), course('karate', { category_id: 'karate' }), course('hard', { difficulty: 'advanced' })];
  expect(recommendCourses(list, learner({ categoryIds: ['karate'] })).map((c) => c.id)).toEqual(['karate', 'box']);
  expect(recommendCourses(list, learner({ level: 'advanced' }))[0]!.id).toBe('hard');
});

it('finds the next lesson, coming back to skipped ones', () => {
  const lessons = [lesson('1', 'a', 1), lesson('2', 'a', 2), lesson('3', 'a', 3)];
  expect(nextLesson(lessons, new Set())?.id).toBe('1');
  expect(nextLesson(lessons, new Set(['1']))?.id).toBe('2');
  expect(nextLesson(lessons, new Set(['2', '3']))?.id).toBe('1');
  expect(nextLesson(lessons, new Set(['1', '2', '3']))).toBeNull();
});

it('keeps practice time right across pauses and long background gaps', () => {
  let timer = startTimer(createTimer(60), 0);
  expect(startTimer(timer, 5_000)).toBe(timer);
  timer = pauseTimer(timer, 20_000);
  expect(remainingSeconds(timer, 500_000)).toBe(40);
  timer = startTimer(timer, 500_000);
  expect(remainingSeconds(timer, 510_000)).toBe(30);
  expect(isFinished(timer, 9_000_000)).toBe(true);
  expect(elapsedSeconds(timer, 9_000_000)).toBe(60);
  expect(remainingSeconds(startTimer(pauseTimer(timer, 9_000_000), 9_000_000), 9_000_000)).toBe(60);
});

it('shows the nearest unearned milestone of each kind', () => {
  const milestone = (id: string, metric: 'lessons_completed' | 'streak_days', threshold: number) => ({ id, metric, threshold, title: id, description: '' });
  const all = [milestone('l10', 'lessons_completed', 10), milestone('l1', 'lessons_completed', 1), milestone('s3', 'streak_days', 3), milestone('s7', 'streak_days', 7)];
  const result = upcomingMilestones(all, new Set(['l1']), { lessons_completed: 2, courses_completed: 0, streak_days: 2 });
  expect(result.map((item) => [item.milestone.id, item.current])).toEqual([['s3', 2], ['l10', 2]]);
});

it('checks sign-up input', () => {
  expect(emailProblem(' a@b.co ')).toBeNull();
  expect(emailProblem('a@b')).not.toBeNull();
  expect(passwordProblem('short')).toMatch('10 characters');
  expect(passwordProblem('aaaaaaaaaaaa')).toMatch('repetitive');
  expect(passwordProblem('jordan-2026!', 'Jordan@example.com')).toMatch('email');
  expect(passwordProblem('correct horse', 'jordan@example.com')).toBeNull();
  expect(codeProblem('123456')).toBeNull();
  expect(codeProblem('12345a')).not.toBeNull();
});

it('formats durations and labels unpublished content', () => {
  expect([formatMinutes(45), formatMinutes(60), formatMinutes(95)]).toEqual(['45 min', '1 h', '1 h 35 min']);
  expect([formatClock(95), formatClock(-3)]).toEqual(['1:35', '0:00']);
  expect(contentNotice({ is_sample: true, status: 'draft' })).toBe('Sample');
  expect(contentNotice({ is_sample: false, status: 'in_review' })).toBe('Draft');
  expect(contentNotice({ is_sample: false, status: 'published' })).toBeNull();
});
