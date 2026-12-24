-- Learner data: enrolments, progress, sessions, bookmarks, achievements, entitlements, support.
-- Progress, sessions, achievements and entitlements have no client write access at all.

create type public.progress_status as enum ('in_progress', 'completed');
create type public.achievement_metric as enum ('lessons_completed', 'courses_completed', 'streak_days');
create type public.entitlement_status as enum ('active', 'grace_period', 'cancelled', 'billing_issue', 'expired', 'refunded');
create type public.support_status as enum ('open', 'in_progress', 'resolved');
create type public.delivery_status as enum ('queued', 'sent', 'delivered', 'failed');

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid references public.courses (id) on delete restrict,
  programme_id uuid references public.programmes (id) on delete restrict,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(course_id, programme_id) = 1),
  unique (user_id, course_id),
  unique (user_id, programme_id)
);
create index enrollments_course_idx on public.enrollments (course_id);
create index enrollments_programme_idx on public.enrollments (programme_id);

create table public.lesson_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete restrict,
  status public.progress_status not null default 'in_progress',
  position_seconds integer not null default 0 check (position_seconds >= 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id),
  check ((status = 'completed') = (completed_at is not null))
);
create index lesson_progress_lesson_idx on public.lesson_progress (lesson_id);
create index lesson_progress_recent_idx on public.lesson_progress (user_id, updated_at desc);

create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete restrict,
  practice_seconds integer not null default 0 check (practice_seconds between 0 and 14400),
  -- The learner's calendar day when they trained, fixed at the time so that travel never rewrites a streak.
  local_date date not null,
  created_at timestamptz not null default now()
);
create index training_sessions_user_idx on public.training_sessions (user_id, created_at desc);
create index training_sessions_day_idx on public.training_sessions (user_id, local_date);
create index training_sessions_lesson_idx on public.training_sessions (lesson_id);

create table public.bookmarks (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index bookmarks_lesson_idx on public.bookmarks (lesson_id);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  quiz_id uuid not null references public.quizzes (id) on delete restrict,
  answers jsonb not null,
  score_percent smallint not null check (score_percent between 0 and 100),
  passed boolean not null,
  created_at timestamptz not null default now()
);
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, quiz_id, created_at desc);
create index quiz_attempts_quiz_idx on public.quiz_attempts (quiz_id);

create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null,
  metric public.achievement_metric not null,
  threshold integer not null check (threshold > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id uuid not null references public.achievements (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);
create index user_achievements_achievement_idx on public.user_achievements (achievement_id);

-- Written only by the server after it hears from the payment provider. No card data, ever.
create table public.subscription_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  entitlement text not null default 'premium',
  status public.entitlement_status not null,
  provider text not null check (provider in ('revenuecat', 'manual')),
  store text,
  product_id text,
  is_sandbox boolean not null default false,
  will_renew boolean not null default false,
  current_period_ends_at timestamptz,
  grace_period_ends_at timestamptz,
  provider_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entitlement)
);

create table public.notification_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null,
  status public.delivery_status not null default 'queued',
  error_message text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notification_records_user_idx on public.notification_records (user_id, created_at desc);

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) between 3 and 120),
  message text not null check (char_length(btrim(message)) between 10 and 4000),
  status public.support_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_requests_user_idx on public.support_requests (user_id, created_at desc);
create index support_requests_status_idx on public.support_requests (status, created_at);

create function private.limit_support_requests() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.support_requests r
      where r.user_id = new.user_id and r.created_at > now() - interval '1 day') >= 5 then
    raise exception 'You have reached the daily limit for support requests' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger rate_limit before insert on public.support_requests
  for each row execute function private.limit_support_requests();

do $$
declare t text;
begin
  foreach t in array array['enrollments','lesson_progress','achievements','subscription_entitlements',
                           'notification_records','support_requests'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;
create trigger audit after insert or update or delete on public.subscription_entitlements
  for each row execute function private.write_audit();

-- Entitlement and access checks ------------------------------------------------------------------

create function private.has_premium() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.subscription_entitlements e
    where e.user_id = auth.uid() and e.entitlement = 'premium'
      and (
        -- A cancelled subscription stays usable until the paid period ends.
        (e.status in ('active', 'cancelled') and e.current_period_ends_at > now())
        or (e.status = 'grace_period' and e.grace_period_ends_at > now())
        -- Only a manual grant may be open-ended.
        or (e.status = 'active' and e.provider = 'manual' and e.current_period_ends_at is null)
      )
  )
$$;

create function private.can_see_lesson(p_lesson_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active_user() and exists (
    select 1 from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id
      and (private.is_content_staff()
        or (private.content_visible(l.status, l.is_sample) and private.content_visible(c.status, c.is_sample)))
  )
$$;

create function private.can_open_lesson(p_lesson_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_see_lesson(p_lesson_id) and exists (
    select 1 from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id
      and (c.access = 'free' or l.is_free_preview or private.has_premium() or private.is_content_staff())
  )
$$;

-- Learner functions ------------------------------------------------------------------------------

create function public.has_premium_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active_user() and private.has_premium()
$$;

create function public.can_open_lesson(p_lesson_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_open_lesson(p_lesson_id)
$$;

create function private.current_streak(p_user_id uuid, p_today date) returns integer
language sql stable security definer set search_path = '' as $$
  -- Consecutive days share the same (day + rank going back). A streak survives until a full day is missed.
  with days as (
    select distinct s.local_date from public.training_sessions s
    where s.user_id = p_user_id and s.local_date <= p_today
  ), runs as (
    select local_date, local_date + (row_number() over (order by local_date desc))::int as run from days
  )
  select count(*)::int from runs
  where run = (select r.run from runs r order by r.local_date desc limit 1)
    and (select max(local_date) from days) >= p_today - 1
$$;

create function private.local_today(p_user_id uuid) returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone p.time_zone)::date from public.profiles p where p.id = p_user_id
$$;

create function private.open_lesson_or_fail(p_lesson_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_active_user();
begin
  if not private.can_see_lesson(p_lesson_id) then
    raise exception 'Lesson not found' using errcode = 'P0002';
  end if;
  if not private.can_open_lesson(p_lesson_id) then
    raise exception 'This lesson needs Premium' using errcode = '42501';
  end if;
  return v_user;
end $$;

create function public.start_lesson(p_lesson_id uuid) returns public.lesson_progress
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.open_lesson_or_fail(p_lesson_id);
  v_row public.lesson_progress;
begin
  insert into public.enrollments (user_id, course_id)
    select v_user, l.course_id from public.lessons l where l.id = p_lesson_id
    on conflict (user_id, course_id) do nothing;
  insert into public.lesson_progress (user_id, lesson_id) values (v_user, p_lesson_id)
    on conflict (user_id, lesson_id) do update set updated_at = now()
    returning * into v_row;
  return v_row;
end $$;

create function public.save_lesson_position(p_lesson_id uuid, p_seconds integer) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.open_lesson_or_fail(p_lesson_id);
begin
  update public.lesson_progress set position_seconds = least(greatest(coalesce(p_seconds, 0), 0), 86400)
   where user_id = v_user and lesson_id = p_lesson_id;
end $$;

create function private.award_achievements(p_user_id uuid, p_streak integer) returns text[]
language sql security definer set search_path = '' as $$
  with totals as (
    select
      (select count(*) from public.lesson_progress p where p.user_id = p_user_id and p.status = 'completed') as lessons,
      (select count(*) from public.enrollments e
        where e.user_id = p_user_id and e.course_id is not null and e.completed_at is not null) as courses
  ), awarded as (
    insert into public.user_achievements (user_id, achievement_id)
    select p_user_id, a.id from public.achievements a, totals t
    where a.threshold <= case a.metric when 'lessons_completed' then t.lessons
                                       when 'courses_completed' then t.courses
                                       else p_streak end
    on conflict do nothing
    returning achievement_id
  )
  select coalesce(array_agg(a.title order by a.threshold), '{}')
  from awarded join public.achievements a on a.id = awarded.achievement_id
$$;

create function public.complete_lesson(p_lesson_id uuid, p_practice_seconds integer default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.open_lesson_or_fail(p_lesson_id);
  v_course uuid;
  v_today date := private.local_today(v_user);
  v_course_done boolean;
  v_streak integer;
begin
  perform public.start_lesson(p_lesson_id);
  -- Lock the progress row so that a double tap cannot record two sessions.
  perform 1 from public.lesson_progress where user_id = v_user and lesson_id = p_lesson_id for update;

  if not exists (select 1 from public.training_sessions s where s.user_id = v_user and s.lesson_id = p_lesson_id
                 and s.created_at > clock_timestamp() - interval '1 minute') then
    insert into public.training_sessions (user_id, lesson_id, practice_seconds, local_date, created_at)
    values (v_user, p_lesson_id, least(greatest(coalesce(p_practice_seconds, 0), 0), 14400), v_today, clock_timestamp());
  end if;

  update public.lesson_progress
     set status = 'completed', completed_at = coalesce(completed_at, now()), position_seconds = 0
   where user_id = v_user and lesson_id = p_lesson_id;

  select l.course_id into v_course from public.lessons l where l.id = p_lesson_id;
  select not exists (
    select 1 from public.lessons l
    left join public.lesson_progress p on p.lesson_id = l.id and p.user_id = v_user and p.status = 'completed'
    where l.course_id = v_course and private.content_visible(l.status, l.is_sample) and p.lesson_id is null
  ) into v_course_done;
  if v_course_done then
    update public.enrollments set completed_at = coalesce(completed_at, now())
     where user_id = v_user and course_id = v_course;
  end if;

  v_streak := private.current_streak(v_user, v_today);
  return jsonb_build_object(
    'course_completed', v_course_done,
    'streak_days', v_streak,
    'new_achievements', to_jsonb(private.award_achievements(v_user, v_streak))
  );
end $$;

create function public.my_training_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := private.require_active_user();
  v_today date := private.local_today(v_user);
begin
  return jsonb_build_object(
    'today', v_today,
    'streak_days', private.current_streak(v_user, v_today),
    'lessons_completed', (select count(*) from public.lesson_progress p where p.user_id = v_user and p.status = 'completed'),
    'courses_completed', (select count(*) from public.enrollments e
                           where e.user_id = v_user and e.course_id is not null and e.completed_at is not null),
    'sessions_today', (select count(*) from public.training_sessions s where s.user_id = v_user and s.local_date = v_today),
    'days_trained_this_week', (select count(distinct s.local_date) from public.training_sessions s
                                where s.user_id = v_user and s.local_date > v_today - 7),
    'practice_seconds', (select coalesce(sum(s.practice_seconds), 0) from public.training_sessions s where s.user_id = v_user)
  );
end $$;

create function public.complete_onboarding(
  p_time_zone text,
  p_experience_level public.difficulty default null,
  p_objective public.training_objective default null,
  p_minutes_per_day smallint default null,
  p_days_per_week smallint default null,
  p_category_ids uuid[] default '{}'
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_active_user();
begin
  update public.user_preferences
     set experience_level = p_experience_level, objective = p_objective,
         minutes_per_day = p_minutes_per_day, days_per_week = p_days_per_week
   where user_id = v_user;
  delete from public.user_disciplines where user_id = v_user;
  insert into public.user_disciplines (user_id, category_id)
    select v_user, c.id from public.categories c where c.id = any (coalesce(p_category_ids, '{}')) and c.is_active;
  update public.profiles set time_zone = p_time_zone, onboarded_at = coalesce(onboarded_at, now()) where id = v_user;
end $$;

-- Deletes the caller's account and everything they own. Needs a password sign-in within 10 minutes,
-- so that a borrowed, already unlocked phone is not enough.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) a
    where a ->> 'method' = 'password' and to_timestamp((a ->> 'timestamp')::bigint) > now() - interval '10 minutes'
  ) then
    raise exception 'Confirm your password again before deleting your account' using errcode = '42501', hint = 'reauthenticate';
  end if;
  if private.has_role('admin') then
    raise exception 'Another administrator must remove your admin role first' using errcode = '42501';
  end if;
  delete from auth.users where id = v_user;
  insert into public.audit_logs (action, entity_type) values ('account_deleted', 'profiles');
end $$;
