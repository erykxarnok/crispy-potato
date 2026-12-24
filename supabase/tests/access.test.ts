import { setUpTestDb } from './db.ts';

const db = setUpTestDb();

describe('every table', () => {
  it('has row-level security, and gives signed-out visitors nothing', async () => {
    const open = await db.admin(
      `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`,
    );
    expect(open).toEqual([]);
    const anon = await db.admin(
      `select table_name, privilege_type from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'PUBLIC')`,
    );
    expect(anon).toEqual([]);
    const functions = await db.admin(
      `select p.oid::regprocedure::text as name from pg_proc p
       where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and has_function_privilege('anon', p.oid, 'execute')`,
    );
    expect(functions).toEqual([]);
  });

  it('pins the search path of every privileged function', async () => {
    const rows = await db.admin(
      `select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and prosecdef
       and not coalesce(proconfig @> array['search_path=""'], false)`,
    );
    expect(rows).toEqual([]);
  });
});

describe('private data', () => {
  it("hides one learner's records from another", async () => {
    const [ana, ben] = [await db.user(), await db.user()];
    const lesson = await db.lesson('reading-a-space');
    await db.as(ana, 'select public.complete_lesson($1, 60)', [lesson]);
    await db.as(ana, 'insert into public.bookmarks (lesson_id) values ($1)', [lesson]);
    await db.as(ana, `insert into public.support_requests (subject, message) values ('Help me', 'I cannot open my lesson')`);
    await db.entitle(ana, 'active', '10 days');
    for (const table of ['user_preferences', 'enrollments', 'lesson_progress', 'training_sessions', 'bookmarks',
      'user_achievements', 'subscription_entitlements', 'support_requests']) {
      const count = `select count(*)::int as n from public.${table} where user_id = $1`;
      expect({ table, own: await db.as(ana, count, [ana]) }).toEqual({ table, own: [{ n: expect.any(Number) }] });
      expect((await db.as<{ n: number }>(ana, count, [ana]))[0]!.n).toBeGreaterThan(0);
      expect({ table, other: await db.as(ben, count, [ana]) }).toEqual({ table, other: [{ n: 0 }] });
    }
    expect(await db.as(ben, 'select id from public.profiles where id = $1', [ana])).toEqual([]);
  });

  it('refuses writes made in the name of someone else', async () => {
    const [ana, ben] = [await db.user(), await db.user()];
    await expect(
      db.as(ben, `insert into public.support_requests (user_id, subject, message) values ($1, 'Hello', 'A message from Ben')`, [ana]),
    ).rejects.toThrow(/permission denied/);
    await db.as(ben, `update public.profiles set display_name = 'Hacked' where id = $1`, [ana]);
    expect(await db.admin('select display_name from public.profiles where id = $1', [ana])).toEqual([{ display_name: 'Test' }]);
  });
});

describe('things a client must never be able to do for itself', () => {
  it.each([
    ['grant itself Premium', `insert into public.subscription_entitlements (user_id, status, provider) values (auth.uid(), 'active', 'manual')`],
    ['mark lessons complete directly', `update public.lesson_progress set status = 'completed', completed_at = now()`],
    ['invent training sessions', `insert into public.training_sessions (user_id, lesson_id, local_date) select auth.uid(), id, current_date from public.lessons`],
    ['award achievements', `insert into public.user_achievements (user_id, achievement_id) select auth.uid(), id from public.achievements`],
    ['make itself an admin', `insert into public.user_roles (user_id, role, granted_by) values (auth.uid(), 'admin', auth.uid())`],
    ['lift its own suspension', `update public.profiles set account_status = 'active'`],
    ['create a course', `insert into public.courses (category_id, slug, title) select id, 'x', 'X' from public.categories limit 1`],
    ['call private helpers', `select private.award_achievements(auth.uid(), 99)`],
  ])('%s', async (_name, sql) => {
    const learner = await db.user();
    await expect(db.as(learner, sql)).rejects.toThrow(/permission denied|row-level security/);
  });

  it('read answer keys, video provider ids or the audit log', async () => {
    const learner = await db.user();
    const lesson = await db.lesson('reading-a-space');
    await db.admin(`with v as (insert into public.lesson_videos (lesson_id, status) values ($1, 'ready') returning id)
      insert into public.lesson_video_sources (video_id, provider, playback_id) select id, 'mux', 'secret' from v`, [lesson]);
    expect(await db.as(learner, 'select status from public.lesson_videos')).toEqual([{ status: 'ready' }]);
    expect(await db.as(learner, 'select * from public.lesson_video_sources')).toEqual([]);
    expect(await db.as(learner, 'select * from public.quiz_answer_keys')).toEqual([]);
    expect(await db.as(learner, 'select * from public.audit_logs')).toEqual([]);
  });
});

describe('Premium', () => {
  const canOpen = async (user: string, slug: string) =>
    (await db.as<{ ok: boolean }>(user, 'select public.can_open_lesson($1) as ok', [await db.lesson(slug)]))[0]!.ok;

  it('locks the teaching but still shows what the lesson is', async () => {
    const learner = await db.user();
    const lesson = await db.lesson('front-stance');
    expect(await db.as(learner, 'select id from public.lessons where id = $1', [lesson])).toHaveLength(1);
    expect(await db.as(learner, 'select * from public.lesson_steps where lesson_id = $1', [lesson])).toEqual([]);
    expect(await db.as(learner, 'select * from public.lesson_content where lesson_id = $1', [lesson])).toEqual([]);
    await expect(db.as(learner, 'select public.complete_lesson($1)', [lesson])).rejects.toThrow('needs Premium');
    await db.entitle(learner, 'active', '10 days');
    expect((await db.as(learner, 'select * from public.lesson_steps where lesson_id = $1', [lesson])).length).toBeGreaterThan(0);
  });

  it('leaves free courses and preview lessons open', async () => {
    const learner = await db.user();
    expect(await canOpen(learner, 'reading-a-space')).toBe(true);
    expect(await canOpen(learner, 'knee-lift-control')).toBe(true);
    expect(await canOpen(learner, 'balance-and-return')).toBe(false);
  });

  it.each([
    ['active and paid', 'active', '1 day', {}, true],
    ['active but past its paid period', 'active', '-1 day', {}, false],
    ['cancelled, period still running', 'cancelled', '1 day', {}, true],
    ['cancelled and over', 'cancelled', '-1 day', {}, false],
    ['in a grace period', 'grace_period', '-1 day', { graceEnds: '2 days' }, true],
    ['past the grace period', 'grace_period', '-3 days', { graceEnds: '-1 day' }, false],
    ['billing issue', 'billing_issue', '1 day', {}, false],
    ['refunded', 'refunded', '10 days', {}, false],
    ['provider record with no end date', 'active', null, {}, false],
    ['open-ended manual grant', 'active', null, { provider: 'manual' }, true],
  ])('%s', async (_name, status, ends, extra, expected) => {
    const learner = await db.user();
    await db.entitle(learner, status, ends, extra);
    expect(await canOpen(learner, 'front-stance')).toBe(expected);
  });
});

describe('suspended accounts', () => {
  it('lose access to content and actions at once', async () => {
    const learner = await db.user();
    const lesson = await db.lesson('reading-a-space');
    await db.admin(`update public.profiles set account_status = 'suspended' where id = $1`, [learner]);
    expect(await db.as(learner, 'select id from public.courses')).toEqual([]);
    expect(await db.as(learner, 'select id from public.categories')).toEqual([]);
    await expect(db.as(learner, 'select public.complete_lesson($1)', [lesson])).rejects.toThrow('suspended');
  });

  it('includes staff', async () => {
    const admin = await db.user('admin');
    await db.admin(`update public.profiles set account_status = 'suspended' where id = $1`, [admin]);
    expect(await db.as(admin, 'select id from public.audit_logs')).toEqual([]);
  });
});

describe('staff roles', () => {
  it('lets editors manage content but not people, roles or deletions', async () => {
    const editor = await db.user('content_editor');
    const learner = await db.user();
    await db.as(editor, `update public.courses set summary = 'Edited' where slug = 'sample-boxing-foundations'`);
    expect(await db.admin(`select summary from public.courses where slug = 'sample-boxing-foundations'`)).toEqual([{ summary: 'Edited' }]);
    expect(await db.as(editor, 'select id from public.profiles where id = $1', [learner])).toEqual([]);
    await expect(db.as(editor, `insert into public.user_roles (user_id, role, granted_by) values ($1, 'admin', $2)`, [learner, editor])).rejects.toThrow(/row-level security/);
    await db.as(editor, `delete from public.courses where slug = 'sample-karate-stances'`);
    expect(await db.admin(`select 1 from public.courses where slug = 'sample-karate-stances'`)).toHaveLength(1);
  });

  it('records who changed what, and protects the last admin', async () => {
    const admin = await db.user('admin');
    const learner = await db.user();
    await db.as(admin, `insert into public.user_roles (user_id, role, granted_by) values ($1, 'support', $2)`, [learner, admin]);
    expect(await db.as(admin, `select action, entity_id, actor_id from public.audit_logs where entity_type = 'user_roles' and entity_id = $1`, [learner]))
      .toEqual([{ action: 'insert', entity_id: learner, actor_id: admin }]);
    await db.as(admin, 'delete from public.user_roles where user_id = $1', [admin]);
    expect(await db.admin('select role from public.user_roles where user_id = $1', [admin])).toEqual([{ role: 'admin' }]);
  });
});
