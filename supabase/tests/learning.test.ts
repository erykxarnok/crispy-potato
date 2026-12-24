import { setUpTestDb } from './db.ts';

const db = setUpTestDb();
type Result = { course_completed: boolean; streak_days: number; new_achievements: string[] };
const complete = async (user: string, slug: string, seconds = 60) =>
  (await db.as<{ r: Result }>(user, 'select public.complete_lesson($1, $2) as r', [await db.lesson(slug), seconds]))[0]!.r;
const summary = async (user: string) => (await db.as<{ s: Record<string, unknown> }>(user, 'select public.my_training_summary() as s'))[0]!.s;

it('creates a profile and preferences at sign-up, without trusting the metadata', async () => {
  const id = await db.user();
  expect(await db.admin('select display_name, account_status, onboarded_at from public.profiles where id = $1', [id]))
    .toEqual([{ display_name: 'Test', account_status: 'active', onboarded_at: null }]);
  expect(await db.admin('select 1 from public.user_preferences where user_id = $1', [id])).toHaveLength(1);
});

it('saves onboarding, with every question optional', async () => {
  const learner = await db.user();
  const categories = await db.admin<{ id: string }>(`select id from public.categories where slug in ('boxing', 'karate')`);
  await db.as(learner, `select public.complete_onboarding('Asia/Tokyo', 'beginner', 'both', 20::smallint, 3::smallint, $1)`, [categories.map((c) => c.id)]);
  expect(await db.as(learner, 'select count(*)::int as n from public.user_disciplines')).toEqual([{ n: 2 }]);
  await db.as(learner, `select public.complete_onboarding('UTC')`);
  expect(await db.as(learner, 'select count(*)::int as n from public.user_disciplines')).toEqual([{ n: 0 }]);
  await expect(db.as(learner, `select public.complete_onboarding('Mars/Base')`)).rejects.toThrow('Unknown time zone');
});

it('starts at zero and counts only what happened', async () => {
  const learner = await db.user();
  expect(await summary(learner)).toMatchObject({ streak_days: 0, lessons_completed: 0, sessions_today: 0, practice_seconds: 0 });
  expect(await complete(learner, 'reading-a-space', 90)).toEqual({ course_completed: false, streak_days: 1, new_achievements: ['First step'] });
  expect(await summary(learner)).toMatchObject({ streak_days: 1, lessons_completed: 1, sessions_today: 1, practice_seconds: 90 });
});

it('ignores a double tap', async () => {
  const learner = await db.user();
  await complete(learner, 'reading-a-space');
  expect((await complete(learner, 'reading-a-space')).new_achievements).toEqual([]);
  expect(await summary(learner)).toMatchObject({ lessons_completed: 1, sessions_today: 1 });
});

it('completes the course with its last lesson', async () => {
  const learner = await db.user();
  await complete(learner, 'reading-a-space');
  await complete(learner, 'voice-and-distance');
  expect(await complete(learner, 'getting-help')).toMatchObject({ course_completed: true, new_achievements: ['Course complete'] });
  expect(await summary(learner)).toMatchObject({ courses_completed: 1 });
});

it.each([
  ['today and the two days before', [0, 1, 2], 3],
  ['nothing yet today', [1, 2], 2],
  ['a missed day', [2, 3], 0],
  ['a gap', [0, 1, 3, 4], 2],
  ['two sessions in one day', [0, 0, 1], 2],
])('streak: %s', async (_name, daysAgo, expected) => {
  const learner = await db.user();
  const lesson = await db.lesson('reading-a-space');
  for (const days of daysAgo) {
    await db.admin(
      `insert into public.training_sessions (user_id, lesson_id, local_date) values ($1, $2, (now() at time zone 'UTC')::date - $3::int)`,
      [learner, lesson, days],
    );
  }
  expect(await summary(learner)).toMatchObject({ streak_days: expected });
});

it("uses the learner's own calendar day", async () => {
  const learner = await db.user();
  await db.as(learner, `update public.profiles set time_zone = 'Pacific/Kiritimati'`);
  await complete(learner, 'reading-a-space');
  expect(await db.admin(`select local_date = (now() at time zone 'Pacific/Kiritimati')::date as ok from public.training_sessions where user_id = $1`, [learner])).toEqual([{ ok: true }]);
});

it('remembers where the learner stopped and clamps nonsense', async () => {
  const learner = await db.user();
  const lesson = await db.lesson('reading-a-space');
  await db.as(learner, 'select public.start_lesson($1)', [lesson]);
  await db.as(learner, 'select public.save_lesson_position($1, 42)', [lesson]);
  expect(await db.as(learner, 'select position_seconds from public.lesson_progress')).toEqual([{ position_seconds: 42 }]);
  await db.as(learner, 'select public.save_lesson_position($1, -5)', [lesson]);
  expect(await db.as(learner, 'select position_seconds from public.lesson_progress')).toEqual([{ position_seconds: 0 }]);
});

it('limits support requests per day', async () => {
  const learner = await db.user();
  const ask = () => db.as(learner, `insert into public.support_requests (subject, message) values ('Question', 'How do I do this?')`);
  for (let i = 0; i < 5; i += 1) await ask();
  await expect(ask()).rejects.toThrow('daily limit');
});

describe('account deletion', () => {
  const recent = { amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }] };

  it('needs a recent password sign-in', async () => {
    const learner = await db.user();
    await expect(db.as(learner, 'select public.delete_my_account()')).rejects.toThrow('Confirm your password');
    const old = { amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) - 3600 }] };
    await expect(db.as(learner, 'select public.delete_my_account()', [], old)).rejects.toThrow('Confirm your password');
  });

  it('removes the account and everything it owned, and nothing else', async () => {
    const [learner, other] = [await db.user(), await db.user()];
    await complete(learner, 'reading-a-space');
    await complete(other, 'reading-a-space');
    const anonymousRecords = () => db.admin(`select 1 from public.audit_logs where action = 'account_deleted' and actor_id is null and entity_id is null`);
    const before = (await anonymousRecords()).length;
    await db.as(learner, 'select public.delete_my_account()', [], recent);
    expect(await db.admin('select id from auth.users where id = any($1)', [[learner, other]])).toEqual([{ id: other }]);
    expect(await db.admin('select user_id from public.training_sessions where user_id = any($1)', [[learner, other]])).toEqual([{ user_id: other }]);
    expect(await anonymousRecords()).toHaveLength(before + 1);
  });

  it('does not let an administrator lock everyone out', async () => {
    const admin = await db.user('admin');
    await expect(db.as(admin, 'select public.delete_my_account()', [], recent)).rejects.toThrow('admin role first');
  });
});
