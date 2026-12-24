-- Row-level security, grants and read views for content and learner data.

do $$
declare t text;
begin
  foreach t in array array[
    'categories','user_disciplines','instructors','instructor_disciplines','instructor_credentials',
    'instructor_credential_reviews','courses','course_prerequisites','course_instructors','lessons','lesson_content',
    'lesson_steps','lesson_videos','lesson_video_sources','programmes','programme_days','programme_lessons','quizzes',
    'quiz_questions','quiz_answers','quiz_answer_keys','enrollments','lesson_progress','training_sessions','bookmarks',
    'quiz_attempts','achievements','user_achievements','subscription_entitlements','notification_records','support_requests'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- Content staff can read everything they manage, and write it. Deleting is for administrators.
do $$
declare t text;
begin
  foreach t in array array[
    'categories','instructors','instructor_disciplines','courses','course_prerequisites','course_instructors','lessons',
    'lesson_content','lesson_steps','lesson_videos','lesson_video_sources','programmes','programme_days',
    'programme_lessons','quizzes','quiz_questions','quiz_answers','quiz_answer_keys','instructor_credentials'
  ] loop
    execute format('create policy "staff read" on public.%I for select to authenticated using ((select private.is_content_staff()))', t);
    execute format('create policy "staff create" on public.%I for insert to authenticated with check ((select private.is_content_staff()))', t);
    execute format('create policy "staff edit" on public.%I for update to authenticated using ((select private.is_content_staff())) with check ((select private.is_content_staff()))', t);
  end loop;
  foreach t in array array['categories','instructors','courses','lessons','programmes','quizzes','instructor_credentials'] loop
    execute format('grant delete on public.%I to authenticated', t);
    execute format('create policy "admins delete" on public.%I for delete to authenticated using ((select private.has_role(''admin'')))', t);
  end loop;
  -- Parts of a course or programme that editors rearrange.
  foreach t in array array['instructor_disciplines','course_prerequisites','course_instructors','lesson_content','lesson_steps',
                           'lesson_videos','programme_days','programme_lessons','quiz_questions','quiz_answers','quiz_answer_keys'] loop
    execute format('grant delete on public.%I to authenticated', t);
    execute format('create policy "staff delete" on public.%I for delete to authenticated using ((select private.is_content_staff()))', t);
  end loop;
  foreach t in array array['categories','instructors','instructor_disciplines','course_prerequisites','course_instructors',
                           'lesson_content','lesson_steps','programme_days','programme_lessons','quizzes','quiz_questions',
                           'quiz_answers','quiz_answer_keys'] loop
    execute format('grant insert, update on public.%I to authenticated', t);
  end loop;
end $$;

-- Column-level grants keep decisions that belong to the server out of reach:
-- review state and publish dates, credential status, and video processing state.
grant insert (category_id, slug, title, summary, description, difficulty, access, learning_outcomes, safety_information, position, status, is_sample),
      update (category_id, slug, title, summary, description, difficulty, access, learning_outcomes, safety_information, position, status, is_sample)
  on public.courses to authenticated;
grant insert (course_id, slug, title, summary, practice_mode, safety_notes, estimated_minutes, practice_seconds, position, is_free_preview, status, is_sample),
      update (course_id, slug, title, summary, practice_mode, safety_notes, estimated_minutes, practice_seconds, position, is_free_preview, status, is_sample)
  on public.lessons to authenticated;
grant insert (slug, title, description, difficulty, access, duration_days, status, is_sample),
      update (slug, title, description, difficulty, access, duration_days, status, is_sample)
  on public.programmes to authenticated;
grant insert (instructor_id, title, issuing_body, awarded_on, expires_on),
      update (title, issuing_body, awarded_on, expires_on)
  on public.instructor_credentials to authenticated;

create policy "admins read credential evidence" on public.instructor_credential_reviews for select to authenticated
  using ((select private.has_role('admin')));

-- Learners: content ------------------------------------------------------------------------------

create policy "learners read" on public.categories for select to authenticated
  using (is_active and (select private.is_active_user()));
create policy "learners read" on public.instructors for select to authenticated
  using (status = 'published' and (select private.is_active_user()));
create policy "learners read" on public.instructor_disciplines for select to authenticated
  using (exists (select 1 from public.instructors i where i.id = instructor_id));
create policy "learners read verified" on public.instructor_credentials for select to authenticated
  using (status = 'verified' and (expires_on is null or expires_on >= current_date)
    and exists (select 1 from public.instructors i where i.id = instructor_id));
create policy "learners read" on public.courses for select to authenticated
  using (private.content_visible(status, is_sample) and (select private.is_active_user()));
create policy "learners read" on public.course_prerequisites for select to authenticated
  using (exists (select 1 from public.courses c where c.id = course_id));
create policy "learners read" on public.course_instructors for select to authenticated
  using (exists (select 1 from public.courses c where c.id = course_id));
create policy "learners read" on public.lessons for select to authenticated
  using (private.content_visible(status, is_sample) and exists (select 1 from public.courses c where c.id = course_id));
create policy "learners read" on public.lesson_videos for select to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id));
create policy "learners read" on public.programmes for select to authenticated
  using (private.content_visible(status, is_sample) and (select private.is_active_user()));
create policy "learners read" on public.programme_days for select to authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id));
create policy "learners read" on public.programme_lessons for select to authenticated
  using (exists (select 1 from public.programme_days d where d.id = programme_day_id));

-- The paid part: needs access to the lesson, not just sight of it.
create policy "learners read with access" on public.lesson_content for select to authenticated
  using (private.can_open_lesson(lesson_id));
create policy "learners read with access" on public.lesson_steps for select to authenticated
  using (private.can_open_lesson(lesson_id));
create policy "learners read with access" on public.quizzes for select to authenticated
  using (status = 'published' and private.can_open_lesson(lesson_id));
create policy "learners read with access" on public.quiz_questions for select to authenticated
  using (exists (select 1 from public.quizzes q where q.id = quiz_id));
create policy "learners read with access" on public.quiz_answers for select to authenticated
  using (exists (select 1 from public.quiz_questions q where q.id = question_id));
-- lesson_video_sources and quiz_answer_keys have staff policies only.

-- Learners: their own data -----------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['user_disciplines','enrollments','lesson_progress','training_sessions','bookmarks',
                           'quiz_attempts','user_achievements','subscription_entitlements','notification_records','support_requests'] loop
    execute format('create policy "read own" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

create policy "read achievements" on public.achievements for select to authenticated
  using ((select private.is_active_user()));

grant insert (user_id, category_id), delete on public.user_disciplines to authenticated;
create policy "add own" on public.user_disciplines for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_active_user()));
create policy "remove own" on public.user_disciplines for delete to authenticated
  using (user_id = (select auth.uid()));

grant insert (lesson_id), delete on public.bookmarks to authenticated;
create policy "add own" on public.bookmarks for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_see_lesson(lesson_id));
create policy "remove own" on public.bookmarks for delete to authenticated
  using (user_id = (select auth.uid()));

grant update (read_at) on public.notification_records to authenticated;
create policy "mark own as read" on public.notification_records for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant insert (subject, message), update (status) on public.support_requests to authenticated;
create policy "ask for help" on public.support_requests for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "support staff read" on public.support_requests for select to authenticated
  using ((select private.has_role('admin', 'support')));
create policy "support staff update" on public.support_requests for update to authenticated
  using ((select private.has_role('admin', 'support'))) with check ((select private.has_role('admin', 'support')));

create policy "support staff read" on public.subscription_entitlements for select to authenticated
  using ((select private.has_role('admin', 'support')));

-- Views run with the caller's permissions, so the policies above still decide what is counted.

create view public.course_overview with (security_invoker = true) as
  select c.id, c.category_id, c.slug, c.title, c.summary, c.difficulty, c.access, c.position, c.status, c.is_sample,
         count(l.id)::int as lesson_count,
         coalesce(sum(l.estimated_minutes), 0)::int as total_minutes
  from public.courses c left join public.lessons l on l.course_id = c.id
  group by c.id;

create view public.instructor_profiles with (security_invoker = true) as
  select i.id, i.display_name, i.biography, i.photo_url, i.status,
         exists (select 1 from public.instructor_credentials c where c.instructor_id = i.id and c.status = 'verified'
                 and (c.expires_on is null or c.expires_on >= current_date)) as is_verified
  from public.instructors i;

grant select on public.course_overview, public.instructor_profiles to authenticated;

-- Functions: closed by default, then opened one by one.
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function
  public.record_lesson_review(uuid, uuid),
  public.review_credential(uuid, public.credential_status, text),
  public.has_premium_access(),
  public.can_open_lesson(uuid),
  public.start_lesson(uuid),
  public.save_lesson_position(uuid, integer),
  public.complete_lesson(uuid, integer),
  public.my_training_summary(),
  public.complete_onboarding(text, public.difficulty, public.training_objective, smallint, smallint, uuid[]),
  public.delete_my_account()
  to authenticated;
-- Policies run as the caller, so the checks they use must be callable.
grant execute on function
  private.is_active_user(), private.has_role(public.app_role[]), private.is_content_staff(),
  private.content_visible(public.content_status, boolean), private.can_see_lesson(uuid), private.can_open_lesson(uuid)
  to authenticated;
