-- =============================================================================
-- 0003_use_cases.sql
-- Use cases table, insert/update guards, privileges and RLS.
--
-- Security rules (see CLAUDE.md §6):
--   * Employees never set or change status, manager_comment or review fields.
--   * Employees edit or delete only their own use cases, and only while pending.
--   * Managers review (status + manager_comment) any use case except their own.
-- Keep the ai_tool and category lists in sync with src/utils/constants.js.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Table
-- -----------------------------------------------------------------------------
create table if not exists public.use_cases (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  title              text not null,
  description        text not null,
  ai_tool            text not null,
  category           text not null,
  weekly_hours_saved numeric(5, 2) not null,
  status             text not null default 'pending',
  manager_comment    text,
  reviewed_by        uuid references public.profiles (id) on delete set null,
  reviewed_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint use_cases_title_length       check (char_length(trim(title)) between 3 and 120),
  constraint use_cases_description_length check (char_length(trim(description)) between 10 and 2000),
  constraint use_cases_ai_tool_valid      check (ai_tool in (
    'ChatGPT', 'Claude', 'Microsoft Copilot', 'GitHub Copilot', 'Gemini', 'Other'
  )),
  constraint use_cases_category_valid     check (category in (
    'Writing', 'Coding', 'Research', 'Data Analysis', 'Customer Support', 'Admin/Meetings', 'Other'
  )),
  constraint use_cases_hours_range        check (weekly_hours_saved > 0 and weekly_hours_saved <= 40),
  constraint use_cases_status_valid       check (status in ('pending', 'approved', 'rejected')),
  constraint use_cases_comment_length     check (manager_comment is null or char_length(manager_comment) <= 1000),
  constraint use_cases_rejection_comment  check (status <> 'rejected' or nullif(trim(manager_comment), '') is not null)
);

create index if not exists use_cases_user_id_idx on public.use_cases (user_id);
create index if not exists use_cases_status_idx  on public.use_cases (status);

drop trigger if exists set_updated_at on public.use_cases;
create trigger set_updated_at
  before update on public.use_cases
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Insert guard: the owner is always the caller and every new use case starts
-- as pending with no review data, whatever the client sends.
-- -----------------------------------------------------------------------------
create or replace function public.guard_use_case_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    new.user_id         := (select auth.uid());
    new.status          := 'pending';
    new.manager_comment := null;
    new.reviewed_by     := null;
    new.reviewed_at     := null;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_use_case_insert() from public, anon, authenticated;

drop trigger if exists guard_use_case_insert on public.use_cases;
create trigger guard_use_case_insert
  before insert on public.use_cases
  for each row execute function public.guard_use_case_insert();

-- -----------------------------------------------------------------------------
-- Update guard
--   Manager reviewing someone else's use case: may change only status and
--   manager_comment; reviewed_by / reviewed_at are set here.
--   Everyone else (the owner, including a manager editing their own use case):
--   may change only content fields, and only while the use case is pending.
-- -----------------------------------------------------------------------------
create or replace function public.guard_use_case_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  -- SQL editor / service role: no restrictions.
  if v_uid is null then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.created_at is distinct from old.created_at then
    raise exception 'You are not allowed to change id, owner or creation date'
      using errcode = '42501';
  end if;

  if public.is_manager() and old.user_id <> v_uid then
    -- Manager review
    if new.title is distinct from old.title
       or new.description is distinct from old.description
       or new.ai_tool is distinct from old.ai_tool
       or new.category is distinct from old.category
       or new.weekly_hours_saved is distinct from old.weekly_hours_saved then
      raise exception 'Managers can change only the status and the comment'
        using errcode = '42501';
    end if;

    if new.status not in ('approved', 'rejected') then
      raise exception 'A review must approve or reject the use case'
        using errcode = '22023';
    end if;

    if new.status = 'rejected' and nullif(trim(new.manager_comment), '') is null then
      raise exception 'A comment is required when rejecting a use case'
        using errcode = '22023';
    end if;

    new.reviewed_by := v_uid;
    new.reviewed_at := now();
  else
    -- Owner edit
    if new.status is distinct from old.status
       or new.manager_comment is distinct from old.manager_comment
       or new.reviewed_by is distinct from old.reviewed_by
       or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'You are not allowed to change the status, manager comment or review details'
        using errcode = '42501';
    end if;

    if old.status <> 'pending' then
      raise exception 'Only pending use cases can be edited'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_use_case_update() from public, anon, authenticated;

drop trigger if exists guard_use_case_update on public.use_cases;
create trigger guard_use_case_update
  before update on public.use_cases
  for each row execute function public.guard_use_case_update();

-- -----------------------------------------------------------------------------
-- Privileges (column level). The API can never write user_id, reviewed_by,
-- reviewed_at or timestamps directly; status and manager_comment are writable
-- only so managers can review, and the update guard blocks them for owners.
-- -----------------------------------------------------------------------------
revoke all on public.use_cases from anon, authenticated;
grant select, delete on public.use_cases to authenticated;
grant insert (title, description, ai_tool, category, weekly_hours_saved)
  on public.use_cases to authenticated;
grant update (title, description, ai_tool, category, weekly_hours_saved, status, manager_comment)
  on public.use_cases to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.use_cases enable row level security;

drop policy if exists "use_cases: owners read own" on public.use_cases;
create policy "use_cases: owners read own"
  on public.use_cases for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "use_cases: managers read all" on public.use_cases;
create policy "use_cases: managers read all"
  on public.use_cases for select
  to authenticated
  using ((select public.is_manager()));

drop policy if exists "use_cases: users insert own" on public.use_cases;
create policy "use_cases: users insert own"
  on public.use_cases for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and manager_comment is null
  );

drop policy if exists "use_cases: owners update own pending" on public.use_cases;
create policy "use_cases: owners update own pending"
  on public.use_cases for update
  to authenticated
  using (user_id = (select auth.uid()) and status = 'pending')
  with check (user_id = (select auth.uid()) and status = 'pending');

drop policy if exists "use_cases: managers review others" on public.use_cases;
create policy "use_cases: managers review others"
  on public.use_cases for update
  to authenticated
  using ((select public.is_manager()) and user_id <> (select auth.uid()))
  with check ((select public.is_manager()) and user_id <> (select auth.uid()));

drop policy if exists "use_cases: owners delete own pending" on public.use_cases;
create policy "use_cases: owners delete own pending"
  on public.use_cases for delete
  to authenticated
  using (user_id = (select auth.uid()) and status = 'pending');
