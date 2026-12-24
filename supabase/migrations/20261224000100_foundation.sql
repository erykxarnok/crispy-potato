-- Foundation: types, private helpers, accounts, roles, settings, audit log.
--
-- Access model
--   * Nothing is readable without signing in (the anon role has no table access).
--   * Every table has RLS. Table grants are explicit; Supabase's broad defaults are revoked.
--   * Helper functions live in the "private" schema, which the API does not expose.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
-- PostgreSQL grants EXECUTE to PUBLIC globally; a per-schema revoke cannot remove that.
alter default privileges revoke execute on functions from public;

create type public.app_role as enum ('admin', 'content_editor', 'support');
create type public.account_status as enum ('active', 'suspended');
create type public.difficulty as enum ('beginner', 'intermediate', 'advanced');
create type public.training_objective as enum ('self_defence', 'martial_arts', 'both');
create type public.access_tier as enum ('free', 'premium');
create type public.content_status as enum ('draft', 'in_review', 'published', 'archived');

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Accounts ---------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 60),
  time_zone text not null default 'UTC',
  account_status public.account_status not null default 'active',
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_created_at_idx on public.profiles (created_at desc);

create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  experience_level public.difficulty,
  objective public.training_objective,
  minutes_per_day smallint check (minutes_per_day between 5 and 180),
  days_per_week smallint check (days_per_week between 1 and 7),
  training_reminders boolean not null default false,
  announcements boolean not null default false,
  analytics_consent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- One row. Sample content stays hidden unless an environment turns it on (the seed script does).
create table public.app_settings (
  id boolean primary key default true check (id),
  show_sample_content boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.app_settings default values;

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index audit_logs_actor_idx on public.audit_logs (actor_id);

create trigger touch before update on public.profiles for each row execute function private.touch_updated_at();
create trigger touch before update on public.user_preferences for each row execute function private.touch_updated_at();
create trigger touch before update on public.app_settings for each row execute function private.touch_updated_at();

-- Helpers used by policies -----------------------------------------------------------------------

create function private.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
$$;

create function private.has_role(variadic roles public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    join public.profiles p on p.id = r.user_id and p.account_status = 'active'
    where r.user_id = auth.uid() and r.role = any (roles)
  )
$$;

create function private.is_content_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role('admin', 'content_editor')
$$;

create function private.content_visible(status public.content_status, is_sample boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select status = 'published'
    or (is_sample and status <> 'archived' and (select s.show_sample_content from public.app_settings s))
$$;

-- Raises unless the caller is signed in and not suspended; returns their id.
create function private.require_active_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not private.is_active_user() then
    raise exception 'This account is suspended' using errcode = '42501';
  end if;
  return auth.uid();
end $$;

create function private.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  row_data jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  changed jsonb := '{}';
begin
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(n.key, jsonb_build_object('from', o.value, 'to', n.value)), '{}')
      into changed
      from jsonb_each(to_jsonb(new)) n
      join jsonb_each(to_jsonb(old)) o using (key)
     where n.value is distinct from o.value and n.key <> 'updated_at';
    if changed = '{}' then return null; end if;
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    (select p.id from public.profiles p where p.id = auth.uid()),
    lower(tg_op), tg_table_name,
    coalesce(row_data ->> 'id', row_data ->> 'user_id', row_data ->> 'lesson_id'),
    case when tg_op = 'UPDATE' then changed when tg_table_name = 'user_roles' then row_data else '{}' end
  );
  return null;
end $$;

create trigger audit after insert or update or delete on public.user_roles
  for each row execute function private.write_audit();
create trigger audit after update on public.app_settings
  for each row execute function private.write_audit();
-- Only status changes are audited: names and time zones are the user's own business.
create trigger audit_status after update of account_status on public.profiles
  for each row when (old.account_status is distinct from new.account_status)
  execute function private.write_audit();

create function private.check_time_zone() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform now() at time zone new.time_zone;
  return new;
exception when invalid_parameter_value then
  raise exception 'Unknown time zone' using errcode = '22023';
end $$;
create trigger check_time_zone before insert or update of time_zone on public.profiles
  for each row execute function private.check_time_zone();

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Sign-up metadata is user input: keep only a trimmed name.
  insert into public.profiles (id, display_name)
  values (new.id, nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 60), ''));
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Policies ---------------------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_roles enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_logs enable row level security;

-- account_status and onboarded_at are not in the update grant, so a user cannot change them.
grant select on public.profiles to authenticated;
grant update (display_name, time_zone) on public.profiles to authenticated;
create policy "read own profile, or as admin or support" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.has_role('admin', 'support')));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.is_active_user()))
  with check (id = (select auth.uid()));

grant select on public.user_preferences to authenticated;
grant update (experience_level, objective, minutes_per_day, days_per_week, training_reminders, announcements, analytics_consent)
  on public.user_preferences to authenticated;
create policy "read own preferences" on public.user_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy "update own preferences" on public.user_preferences for update to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_user()))
  with check (user_id = (select auth.uid()));

grant select, insert, delete on public.user_roles to authenticated;
create policy "read own roles, or as admin" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_role('admin')));
create policy "admins grant roles" on public.user_roles for insert to authenticated
  with check ((select private.has_role('admin')) and granted_by = (select auth.uid()));
-- An admin cannot remove their own admin role, so the last admin cannot be locked out by accident.
create policy "admins revoke roles" on public.user_roles for delete to authenticated
  using ((select private.has_role('admin')) and user_id <> (select auth.uid()));

grant select on public.app_settings to authenticated;
grant update (show_sample_content) on public.app_settings to authenticated;
create policy "read settings" on public.app_settings for select to authenticated using (true);
create policy "admins update settings" on public.app_settings for update to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

grant select on public.audit_logs to authenticated;
create policy "admins read the audit log" on public.audit_logs for select to authenticated
  using ((select private.has_role('admin')));
