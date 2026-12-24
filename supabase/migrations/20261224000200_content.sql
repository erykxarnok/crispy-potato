-- Content: categories, instructors, courses, lessons, video, programmes, quizzes.
--
-- Safety rule enforced here, not in the UI: a lesson can only be published after an instructor with
-- an administrator-verified credential has reviewed it, and editing it clears that review.

create type public.practice_mode as enum ('solo', 'supervised_partner', 'instructor_led');
create type public.credential_status as enum ('unverified', 'pending', 'verified', 'rejected');
create type public.video_provider as enum ('mux', 'cloudflare_stream');
create type public.video_status as enum ('awaiting_upload', 'processing', 'ready', 'errored');

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  overview text not null,
  learning_objectives text[] not null default '{}',
  position smallint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_disciplines (
  user_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, category_id)
);

-- Instructors ------------------------------------------------------------------------------------

create table public.instructors (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(display_name) between 1 and 120),
  biography text not null default '',
  photo_url text check (photo_url ~ '^https://'),
  status public.content_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.instructor_disciplines (
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  primary key (instructor_id, category_id)
);

create table public.instructor_credentials (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  title text not null,
  issuing_body text not null,
  awarded_on date,
  expires_on date,
  status public.credential_status not null default 'unverified',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index instructor_credentials_instructor_idx on public.instructor_credentials (instructor_id);

-- Staff-only evidence behind a verification decision.
create table public.instructor_credential_reviews (
  id uuid primary key default gen_random_uuid(),
  credential_id uuid not null references public.instructor_credentials (id) on delete cascade,
  decision public.credential_status not null check (decision in ('verified', 'rejected')),
  evidence_note text not null check (char_length(btrim(evidence_note)) >= 10),
  reviewed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index instructor_credential_reviews_credential_idx on public.instructor_credential_reviews (credential_id);

-- Courses and lessons ----------------------------------------------------------------------------

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 120),
  summary text not null default '',
  description text not null default '',
  difficulty public.difficulty not null default 'beginner',
  access public.access_tier not null default 'premium',
  learning_outcomes text[] not null default '{}',
  safety_information text not null default '',
  position smallint not null default 0,
  status public.content_status not null default 'draft',
  is_sample boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint samples_are_never_published check (not (is_sample and status = 'published'))
);
create index courses_category_idx on public.courses (category_id, position);
create index courses_status_idx on public.courses (status);

create table public.course_prerequisites (
  course_id uuid not null references public.courses (id) on delete cascade,
  required_course_id uuid not null references public.courses (id) on delete restrict,
  primary key (course_id, required_course_id),
  check (course_id <> required_course_id)
);
create index course_prerequisites_required_idx on public.course_prerequisites (required_course_id);

create table public.course_instructors (
  course_id uuid not null references public.courses (id) on delete cascade,
  instructor_id uuid not null references public.instructors (id) on delete restrict,
  primary key (course_id, instructor_id)
);
create index course_instructors_instructor_idx on public.course_instructors (instructor_id);

-- Everyone who can see the course can read a lesson's metadata and safety notes.
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 120),
  summary text not null default '',
  practice_mode public.practice_mode not null default 'solo',
  safety_notes text[] not null default '{}',
  estimated_minutes smallint not null check (estimated_minutes between 1 and 180),
  practice_seconds smallint check (practice_seconds between 10 and 7200),
  position smallint not null check (position >= 1),
  is_free_preview boolean not null default false,
  status public.content_status not null default 'draft',
  is_sample boolean not null default false,
  reviewed_by_instructor_id uuid references public.instructors (id) on delete restrict,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, slug),
  unique (course_id, position) deferrable initially immediate,
  constraint samples_are_never_published check (not (is_sample and status = 'published')),
  constraint review_is_complete check ((reviewed_at is null) = (reviewed_by_instructor_id is null))
);
create index lessons_reviewer_idx on public.lessons (reviewed_by_instructor_id);

-- The teaching itself. Premium lessons' rows here are readable only with an entitlement.
create table public.lesson_content (
  lesson_id uuid primary key references public.lessons (id) on delete cascade,
  description text not null default '',
  warm_up text not null default '',
  common_mistakes text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.lesson_steps (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  position smallint not null check (position >= 1),
  title text not null,
  instruction text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lesson_id, position) deferrable initially immediate
);

-- Video availability is public to learners; provider identifiers are not (see lesson_video_sources).
create table public.lesson_videos (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references public.lessons (id) on delete cascade,
  status public.video_status not null default 'awaiting_upload',
  duration_seconds integer check (duration_seconds > 0),
  thumbnail_url text check (thumbnail_url ~ '^https://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lesson_video_sources (
  video_id uuid primary key references public.lesson_videos (id) on delete cascade,
  provider public.video_provider not null,
  upload_id text unique,
  asset_id text unique,
  playback_id text,
  error_message text,
  updated_at timestamptz not null default now()
);

-- Programmes -------------------------------------------------------------------------------------

create table public.programmes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  description text not null default '',
  difficulty public.difficulty not null default 'beginner',
  access public.access_tier not null default 'premium',
  duration_days smallint not null check (duration_days between 1 and 365),
  status public.content_status not null default 'draft',
  is_sample boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint samples_are_never_published check (not (is_sample and status = 'published'))
);

create table public.programme_days (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete cascade,
  day_number smallint not null check (day_number >= 1),
  title text not null,
  guidance text not null default '',
  is_rest_day boolean not null default false,
  unique (programme_id, day_number)
);

create table public.programme_lessons (
  programme_day_id uuid not null references public.programme_days (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete restrict,
  position smallint not null default 1,
  primary key (programme_day_id, lesson_id)
);
create index programme_lessons_lesson_idx on public.programme_lessons (lesson_id);

-- Quizzes ----------------------------------------------------------------------------------------

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references public.lessons (id) on delete cascade,
  title text not null,
  pass_percent smallint not null default 70 check (pass_percent between 1 and 100),
  status public.content_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  position smallint not null,
  prompt text not null,
  unique (quiz_id, position)
);
create table public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  position smallint not null,
  text text not null,
  unique (question_id, position),
  unique (question_id, id)
);
-- Correct answers are kept apart so that learners can never read them.
create table public.quiz_answer_keys (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  answer_id uuid not null,
  explanation text not null default '',
  foreign key (question_id, answer_id) references public.quiz_answers (question_id, id) on delete cascade
);

-- Review and publishing rules --------------------------------------------------------------------

create function private.instructor_is_verified(p_instructor_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.instructor_credentials c
    where c.instructor_id = p_instructor_id and c.status = 'verified'
      and (c.expires_on is null or c.expires_on >= current_date)
  )
$$;

create function private.guard_lesson() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.status = 'published' then
    raise exception 'Create the lesson as a draft, then have it reviewed' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and (new.title, new.summary, new.practice_mode, new.safety_notes, new.practice_seconds)
      is distinct from (old.title, old.summary, old.practice_mode, old.safety_notes, old.practice_seconds) then
    new.reviewed_at := null;
    new.reviewed_by_instructor_id := null;
    if old.status = 'published' and new.status = 'published' then new.status := 'in_review'; end if;
  end if;
  if tg_op = 'UPDATE' and new.status = 'published' and old.status <> 'published' then
    if new.reviewed_at is null or not private.instructor_is_verified(new.reviewed_by_instructor_id) then
      raise exception 'A verified instructor must review this lesson before it is published' using errcode = '23514';
    end if;
    if cardinality(new.safety_notes) = 0 then
      raise exception 'Add safety notes before publishing' using errcode = '23514';
    end if;
    if not exists (select 1 from public.lesson_steps s where s.lesson_id = new.id) then
      raise exception 'Add at least one step before publishing' using errcode = '23514';
    end if;
    if exists (select 1 from public.lesson_videos v where v.lesson_id = new.id and v.status <> 'ready') then
      raise exception 'The lesson video is not ready' using errcode = '23514';
    end if;
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.lessons for each row execute function private.guard_lesson();

create function private.clear_lesson_review(p_lesson_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.lessons
     set reviewed_at = null, reviewed_by_instructor_id = null,
         status = case when status = 'published' then 'in_review' else status end
   where id = p_lesson_id and (reviewed_at is not null or status = 'published')
$$;

create function private.lesson_part_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then perform private.clear_lesson_review(old.lesson_id); end if;
  if tg_op <> 'DELETE' then perform private.clear_lesson_review(new.lesson_id); end if;
  return null;
end $$;
create trigger review after insert or update or delete on public.lesson_steps
  for each row execute function private.lesson_part_changed();
create trigger review after insert or update or delete on public.lesson_content
  for each row execute function private.lesson_part_changed();
create trigger review after insert or delete on public.lesson_videos
  for each row execute function private.lesson_part_changed();

-- A different video file needs a new review. Processing updates to the same file do not.
create function private.video_source_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or (new.provider, new.asset_id) is distinct from (old.provider, old.asset_id) then
    perform private.clear_lesson_review((select v.lesson_id from public.lesson_videos v where v.id = new.video_id));
  end if;
  return null;
end $$;
create trigger review after insert or update on public.lesson_video_sources
  for each row execute function private.video_source_changed();

create function private.guard_course() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    if not exists (select 1 from public.lessons l where l.course_id = new.id and l.status = 'published') then
      raise exception 'Publish at least one lesson before publishing the course' using errcode = '23514';
    end if;
    if btrim(new.safety_information) = '' then
      raise exception 'Add safety information before publishing' using errcode = '23514';
    end if;
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.courses for each row execute function private.guard_course();

create function private.guard_programme() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    if (select count(*) from public.programme_days d where d.programme_id = new.id) <> new.duration_days then
      raise exception 'Every day of the programme must be planned before publishing' using errcode = '23514';
    end if;
    if exists (
      select 1 from public.programme_days d
      where d.programme_id = new.id and not d.is_rest_day
        and not exists (select 1 from public.programme_lessons pl where pl.programme_day_id = d.id)
    ) then
      raise exception 'Every training day needs a lesson' using errcode = '23514';
    end if;
    if exists (
      select 1 from public.programme_days d
      join public.programme_lessons pl on pl.programme_day_id = d.id
      join public.lessons l on l.id = pl.lesson_id
      join public.courses c on c.id = l.course_id
      where d.programme_id = new.id and (l.status <> 'published' or c.status <> 'published')
    ) then
      raise exception 'Programmes can only use published lessons' using errcode = '23514';
    end if;
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.programmes for each row execute function private.guard_programme();

create function public.record_lesson_review(p_lesson_id uuid, p_instructor_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then
    raise exception 'Only an administrator can record an instructor review' using errcode = '42501';
  end if;
  if not private.instructor_is_verified(p_instructor_id) then
    raise exception 'This instructor has no verified credential' using errcode = '23514';
  end if;
  update public.lessons set reviewed_at = now(), reviewed_by_instructor_id = p_instructor_id
   where id = p_lesson_id and not is_sample;
  if not found then raise exception 'Lesson not found' using errcode = 'P0002'; end if;
end $$;

create function public.review_credential(p_credential_id uuid, p_decision public.credential_status, p_evidence_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then
    raise exception 'Only an administrator can verify credentials' using errcode = '42501';
  end if;
  insert into public.instructor_credential_reviews (credential_id, decision, evidence_note, reviewed_by)
  values (p_credential_id, p_decision, p_evidence_note, auth.uid());
  update public.instructor_credentials set status = p_decision where id = p_credential_id;
end $$;

-- Changing what a credential says removes its verification.
create function private.credential_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.instructor_id, new.title, new.issuing_body, new.awarded_on, new.expires_on)
     is distinct from (old.instructor_id, old.title, old.issuing_body, old.awarded_on, old.expires_on) then
    new.status := 'unverified';
  end if;
  return new;
end $$;
create trigger unverify before update on public.instructor_credentials
  for each row execute function private.credential_changed();

revoke all on function public.record_lesson_review(uuid, uuid) from public, anon;
revoke all on function public.review_credential(uuid, public.credential_status, text) from public, anon;
grant execute on function public.record_lesson_review(uuid, uuid) to authenticated;
grant execute on function public.review_credential(uuid, public.credential_status, text) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['categories','instructors','instructor_credentials','courses','lessons','lesson_content',
                           'lesson_steps','lesson_videos','lesson_video_sources','programmes','quizzes'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t);
  end loop;
  foreach t in array array['categories','instructors','instructor_credentials','courses','lessons','programmes'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.write_audit()', t);
  end loop;
end $$;
