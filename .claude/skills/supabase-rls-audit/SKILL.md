---
name: supabase-rls-audit
description: Audit this project's Supabase migrations and frontend code against the security rules in CLAUDE.md §6 (RLS on every table, employees cannot change role/status/manager_comment, new users default to employee, no service_role key in the frontend). Use before opening any pull request that touches supabase/, src/services/ or src/lib/, after writing or changing a migration, or when the user asks for a security or RLS check.
---

# Supabase RLS audit

Check that the database, not the frontend, enforces this project's security rules.
This audit is read-only: report findings and do not change files unless the user asks for fixes.

## Steps

1. **Read the rules.** Open `CLAUDE.md` and reread §5 (Database) and §6 (Security requirements).
2. **Read every migration** in `supabase/migrations/` in filename order, so you know the final state of the schema.
3. **Run the checks below.** For each one, record PASS, FAIL or N/A (not built yet), citing `file:line`.
4. **Scan the frontend for secrets:**
   ```bash
   grep -rniE "service_role|SERVICE_ROLE|sb_secret_|SUPABASE_SERVICE" src/ index.html vite.config.js netlify.toml .env.example
   git ls-files | grep -E "(^|/)\.env($|\.)" | grep -v "\.env\.example$"
   ```
   Any match in the first command (other than comments warning against it), or any tracked `.env` file, is a FAIL.
   If `dist/` exists, also run `grep -rl "service_role" dist/`.
5. **Print the report** in the format below.

## Checklist

### Tables and RLS
- [ ] Every table in `public` has `alter table ... enable row level security`.
- [ ] No policy uses `using (true)` or `with check (true)` for the `authenticated` or `anon` role.
      The only exception is the SELECT policy on `departments` (public reference data).
- [ ] `anon` has no privileges on `profiles` or `use_cases`; on `departments` it has `select` only.
- [ ] Every table starts with `revoke all ... from anon, authenticated` before its grants
      (Supabase grants everything on new tables by default).
- [ ] Every table has the `set_updated_at` BEFORE UPDATE trigger.

### Departments
- [ ] No insert/update/delete privileges for `anon` or `authenticated`.

### Roles (`profiles`)
- [ ] `role` has `not null default 'employee'` and `check (role in ('employee','manager'))`.
- [ ] `handle_new_user()` inserts `'employee'` as a literal and never reads `role` from `raw_user_meta_data` or `raw_app_meta_data`.
- [ ] `handle_new_user()` is `security definer` with `set search_path = ''`, and its trigger is `after insert on auth.users`.
- [ ] Column privileges: `insert`, `update` and `delete` are revoked from `authenticated` and only `update (full_name, department_id)` is granted.
- [ ] `handle_new_user()` reads `department_id` from metadata only through a lookup in `public.departments` (no direct cast that could fail signup).
- [ ] `guard_profile_update()` raises an error when `role`, `id` or `email` changes and `auth.uid()` is not null.
- [ ] No frontend code (`src/`) writes the `role` column.

### Use cases (`use_cases`)
- [ ] `status` has `not null default 'pending'` and `check (status in ('pending','approved','rejected'))`.
- [ ] `weekly_hours_saved` has `check (> 0 and <= 40)`. Title and description have length checks.
- [ ] Insert guard forces `user_id = auth.uid()`, `status = 'pending'`, and `manager_comment`, `reviewed_by` and `reviewed_at` to null.
- [ ] Update guard for a non-manager raises when `status`, `manager_comment`, `reviewed_by`, `reviewed_at` or `user_id` changes.
- [ ] Update guard for a manager allows only `status` and `manager_comment`, sets `reviewed_by` and `reviewed_at`, and blocks reviewing their own use case.
- [ ] SELECT policy: `user_id = auth.uid() or public.is_manager()`.
- [ ] UPDATE policy: an employee can update only their own rows while `status = 'pending'`; a manager can update any row.
- [ ] DELETE policy: only the owner can delete, and only while `status = 'pending'`.
- [ ] Frontend insert/update payloads in `src/services/` for employees never include `status`, `manager_comment`, `reviewed_by`, `reviewed_at` or `user_id`.

### Functions
- [ ] Every `security definer` function sets `search_path = ''` and uses schema-qualified names.
- [ ] `is_manager()` is `stable`, `security definer`, and reads `public.profiles` by `auth.uid()`.

### Secrets
- [ ] Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are read in `src/`.
- [ ] `.env` is in `.gitignore` and not tracked; `.env.example` contains only placeholders.

### Tests
- [ ] `supabase/tests/rls_tests.sql` has at least one test for every rule above, including any rule added in this change.

## Manual test script

The main test is `supabase/tests/rls_tests.sql`: remind the user to paste it into the Supabase SQL editor and
confirm every row is PASS. For a quick one-off check, they can also run blocks like these with real user ids
from `auth.users`, each inside `begin; ... rollback;`:

```sql
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"<EMPLOYEE_UUID>","role":"authenticated"}';
-- expect: error (permission denied or guard trigger)
update public.profiles set role = 'manager' where id = '<EMPLOYEE_UUID>';
rollback;

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"<EMPLOYEE_UUID>","role":"authenticated"}';
-- expect: error from guard_use_case_update
update public.use_cases set status = 'approved' where user_id = '<EMPLOYEE_UUID>';
rollback;

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"<EMPLOYEE_UUID>","role":"authenticated"}';
-- expect: 0 rows from other users
select count(*) from public.use_cases where user_id <> '<EMPLOYEE_UUID>';
rollback;
```

## Report format

```
Supabase RLS audit: <date>, branch <branch>
Result: PASS | FAIL (<n> issues)

FAIL  <check>: <file:line>: <what is wrong> → <suggested fix>
PASS  <check>
N/A   <check>: not implemented yet
```

List FAIL items first. If any FAIL relates to role, status, manager_comment or secrets, say clearly that the PR must not be merged until it is fixed.
