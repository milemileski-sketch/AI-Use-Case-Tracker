-- =============================================================================
-- 0001_departments.sql
-- Shared updated_at trigger function, departments table, seed data, RLS.
--
-- Departments are reference data: everyone (including the signup page, before
-- login) can read them; only the project owner changes them, in the SQL editor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Shared trigger function: keep updated_at current on every UPDATE.
-- Used by departments, profiles and use_cases.
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Table
-- -----------------------------------------------------------------------------
create table if not exists public.departments (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint departments_name_unique unique (name),
  constraint departments_name_length check (char_length(trim(name)) between 2 and 80)
);

comment on table public.departments is 'Company departments. Managed only in the Supabase SQL editor.';

drop trigger if exists set_updated_at on public.departments;
create trigger set_updated_at
  before update on public.departments
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Seed data (edit freely; safe to re-run)
-- -----------------------------------------------------------------------------
insert into public.departments (name) values
  ('Engineering'),
  ('Sales'),
  ('Marketing'),
  ('Finance'),
  ('Human Resources'),
  ('Operations'),
  ('Customer Support'),
  ('Other')
on conflict (name) do nothing;

-- -----------------------------------------------------------------------------
-- Privileges: read-only for the API (anon needs it for the signup form).
-- -----------------------------------------------------------------------------
revoke all on public.departments from anon, authenticated;
grant select on public.departments to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.departments enable row level security;

drop policy if exists "departments: everyone reads" on public.departments;
create policy "departments: everyone reads"
  on public.departments for select
  to anon, authenticated
  using (true);
