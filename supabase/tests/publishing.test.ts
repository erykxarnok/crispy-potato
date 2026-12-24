import { setUpTestDb } from './db.ts';

const db = setUpTestDb();

async function draftLesson(editor: string) {
  const [course] = await db.as<{ id: string }>(
    editor,
    `insert into public.courses (category_id, slug, title, safety_information) select id, 'real-course', 'Real course', 'Warm up first.' from public.categories where slug = 'boxing' returning id`,
  );
  const [lesson] = await db.as<{ id: string }>(
    editor,
    `insert into public.lessons (course_id, slug, title, estimated_minutes, position, safety_notes) values ($1, 'one', 'One', 5, 1, array['Clear the space']) returning id`,
    [course!.id],
  );
  await db.as(editor, `insert into public.lesson_steps (lesson_id, position, title, instruction) values ($1, 1, 'Stand', 'Stand in balance.')`, [lesson!.id]);
  return { courseId: course!.id, lessonId: lesson!.id };
}

async function verifiedInstructor(admin: string) {
  const [instructor] = await db.as<{ id: string }>(admin, `insert into public.instructors (display_name, status) values ('Test Instructor', 'published') returning id`);
  const [credential] = await db.as<{ id: string }>(
    admin,
    `insert into public.instructor_credentials (instructor_id, title, issuing_body) values ($1, 'Coach', 'Test body') returning id`,
    [instructor!.id],
  );
  await db.as(admin, `select public.review_credential($1, 'verified', 'Certificate checked with issuer')`, [credential!.id]);
  return { instructorId: instructor!.id, credentialId: credential!.id };
}

const publish = (user: string, id: string) => db.as(user, `update public.lessons set status = 'published' where id = $1`, [id]);
const status = async (id: string) => (await db.admin<{ status: string; reviewed_at: Date | null }>('select status, reviewed_at from public.lessons where id = $1', [id]))[0]!;

it('will not publish a lesson that no verified instructor has reviewed', async () => {
  const admin = await db.user('admin');
  const { lessonId, courseId } = await draftLesson(admin);
  await expect(publish(admin, lessonId)).rejects.toThrow('verified instructor must review');
  await expect(db.as(admin, `update public.courses set status = 'published' where id = $1`, [courseId])).rejects.toThrow('at least one lesson');
  await expect(db.as(admin, 'update public.lessons set reviewed_at = now() where id = $1', [lessonId])).rejects.toThrow(/permission denied/);
});

it('publishes after review, and shows the lesson to learners', async () => {
  const [admin, learner] = [await db.user('admin'), await db.user()];
  const { lessonId, courseId } = await draftLesson(admin);
  const { instructorId } = await verifiedInstructor(admin);
  expect(await db.as(learner, 'select id from public.courses where id = $1', [courseId])).toEqual([]);
  await db.as(admin, 'select public.record_lesson_review($1, $2)', [lessonId, instructorId]);
  await publish(admin, lessonId);
  await db.as(admin, `update public.courses set status = 'published' where id = $1`, [courseId]);
  expect(await db.as(learner, 'select lesson_count from public.course_overview where id = $1', [courseId])).toEqual([{ lesson_count: 1 }]);
});

it.each([
  ['a step', `update public.lesson_steps set instruction = 'Something else.' where lesson_id = $1`],
  ['the safety notes', `update public.lessons set safety_notes = array['Changed'] where id = $1`],
  ['the content', `insert into public.lesson_content (lesson_id, description) values ($1, 'New')`],
])('takes a lesson back to review when someone edits %s', async (_name, sql) => {
  const admin = await db.user('admin');
  const { lessonId } = await draftLesson(admin);
  const { instructorId } = await verifiedInstructor(admin);
  await db.as(admin, 'select public.record_lesson_review($1, $2)', [lessonId, instructorId]);
  await publish(admin, lessonId);
  await db.as(admin, sql, [lessonId]);
  expect(await status(lessonId)).toEqual({ status: 'in_review', reviewed_at: null });
});

it('only counts a credential that an administrator verified and nobody changed since', async () => {
  const [admin, editor, learner] = [await db.user('admin'), await db.user('content_editor'), await db.user()];
  const { instructorId, credentialId } = await verifiedInstructor(admin);
  const badge = async () => (await db.as<{ is_verified: boolean }>(learner, 'select is_verified from public.instructor_profiles where id = $1', [instructorId]))[0]!.is_verified;
  expect(await badge()).toBe(true);
  await expect(db.as(editor, `update public.instructor_credentials set status = 'verified' where id = $1`, [credentialId])).rejects.toThrow(/permission denied/);
  await expect(db.as(editor, `select public.review_credential($1, 'verified', 'Looks fine to me')`, [credentialId])).rejects.toThrow('Only an administrator');
  await db.as(editor, `update public.instructor_credentials set title = 'Grand master' where id = $1`, [credentialId]);
  expect(await badge()).toBe(false);
});

it('never publishes sample content, and hides it when the environment turns it off', async () => {
  const [admin, learner] = [await db.user('admin'), await db.user()];
  await expect(db.as(admin, `update public.courses set status = 'published' where slug = 'sample-boxing-foundations'`)).rejects.toThrow();
  expect((await db.as(learner, 'select id from public.courses')).length).toBeGreaterThan(0);
  await db.admin('update public.app_settings set show_sample_content = false');
  expect(await db.as(learner, 'select id from public.courses')).toEqual([]);
  expect(await db.as(learner, 'select id from public.lessons')).toEqual([]);
});

it('refuses a programme that uses unpublished lessons or leaves days empty', async () => {
  const admin = await db.user('admin');
  const [programme] = await db.as<{ id: string }>(admin, `insert into public.programmes (slug, title, duration_days) values ('week', 'Week', 1) returning id`);
  const go = () => db.as(admin, `update public.programmes set status = 'published' where id = $1`, [programme!.id]);
  await expect(go()).rejects.toThrow('Every day');
  const [day] = await db.as<{ id: string }>(admin, `insert into public.programme_days (programme_id, day_number, title) values ($1, 1, 'Day 1') returning id`, [programme!.id]);
  await expect(go()).rejects.toThrow('needs a lesson');
  await db.as(admin, 'insert into public.programme_lessons (programme_day_id, lesson_id) values ($1, $2)', [day!.id, await db.lesson('stance-and-guard')]);
  await expect(go()).rejects.toThrow('only use published lessons');
});
