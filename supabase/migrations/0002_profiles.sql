-- =============================================================================
-- 0002_profiles.sql
-- Profiles table, role helper, signup trigger, guards, privileges and RLS.
--
-- Security rules (see CLAUDE.md §6):
--   * Every new user gets role 'employee'. The role is never read from signup metadata.
--   * The manager role is set only by hand in the Supabase SQL editor.
--     Nobody can self-assign it: no API user can write the role column.
--   * Through the API a user may change only their own full_name and department_id.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Table
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null,
  full_name     text not null,
  department_id uuid references public.departments (id) on delete set null,
  role          text not null default 'employee',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint profiles_role_valid       check (role in ('employee', 'manager')),
  constraint profiles_full_name_length check (char_length(trim(full_name)) between 1 and 100)
);

create index if not exists profiles_department_id_idx on public.profiles (department_id);

comment on table  public.profiles      is 'One row per auth user. Created only by the handle_new_user trigger.';
comment on column public.profiles.role is 'employee (default) or manager. Change only via the SQL editor.';

drop trigger if exists set_updated_at on public.profiles;
create trigger set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Helper: is the current user a manager?
-- SECURITY DEFINER so policies can call it without recursive RLS on profiles.
-- -----------------------------------------------------------------------------
create or replace function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'manager'
  );
$$;

revoke all     on function public.is_manager() from public, anon;
grant  execute on function public.is_manager() to authenticated;

-- -----------------------------------------------------------------------------
-- Signup trigger: create the profile with the employee role (hard-coded).
-- full_name and department_id come from signup metadata; an unknown or
-- malformed department id is ignored (stored as null) so signup never fails.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_department_id uuid;
begin
  select d.id
    into v_department_id
    from public.departments d
   where d.id::text = new.raw_user_meta_data ->> 'department_id';

  insert into public.profiles (id, email, full_name, department_id, role)
  values (
    new.id,
    new.email,
    left(
      coalesce(
        nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
        split_part(new.email, '@', 1)
      ),
      100
    ),
    v_department_id,
    'employee' -- always employee; never taken from user input
  );
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Guard: API users (anyone with a JWT) cannot change id, email or role.
-- The SQL editor / service role has no auth.uid() and is allowed, which is
-- how a project owner promotes someone to manager.
-- -----------------------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    if new.role is distinct from old.role then
      raise exception 'You are not allowed to change a role'
        using errcode = '42501';
    end if;

    if new.id is distinct from old.id or new.email is distinct from old.email then
      raise exception 'You are not allowed to change id or email'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_profile_update() from public, anon, authenticated;

drop trigger if exists guard_profile_update on public.profiles;
create trigger guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- -----------------------------------------------------------------------------
-- Privileges: read, and update full_name / department_id only.
-- role is not writable through the API at all. No insert/delete either.
-- -----------------------------------------------------------------------------
revoke all on public.profiles from anon, authenticated;
grant select                           on public.profiles to authenticated;
grant update (full_name, department_id) on public.profiles to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;

drop policy if exists "profiles: users read own" on public.profiles;
create policy "profiles: users read own"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists "profiles: managers read all" on public.profiles;
create policy "profiles: managers read all"
  on public.profiles for select
  to authenticated
  using ((select public.is_manager()));

drop policy if exists "profiles: users update own" on public.profiles;
create policy "profiles: users update own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
