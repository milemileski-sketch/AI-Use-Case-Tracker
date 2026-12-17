-- =============================================================================
-- rls_tests.sql: security tests for profiles and use_cases.
--
-- HOW TO RUN: paste this whole file into the Supabase SQL editor and click Run.
-- It creates three temporary test users (rls-test-*@example.com), runs every
-- check as the right user, returns a PASS/FAIL table, and deletes the test
-- users again. Every row must say PASS. Safe to run more than once.
-- =============================================================================

create or replace function pg_temp.run_rls_tests()
returns table (test text, result text, detail text)
language plpgsql
as $$
declare
  v_emp1   uuid := gen_random_uuid();
  v_emp2   uuid := gen_random_uuid();
  v_mgr    uuid := gen_random_uuid();
  v_uc1    uuid;
  v_uc2    uuid;
  v_uc_mgr uuid;
  v_uc_old uuid;
  v_dept1  uuid;
  v_dept2  uuid;
  v_n      int;
  v_text   text;
  v_ts     timestamptz;
  v_row    public.use_cases%rowtype;
begin
  -- ---------------------------------------------------------------------------
  -- Setup (as the database owner)
  -- ---------------------------------------------------------------------------
  delete from auth.users where email like 'rls-test-%@example.com';

  select id into v_dept1 from public.departments order by name limit 1;
  select id into v_dept2 from public.departments order by name desc limit 1;

  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values
    ('00000000-0000-0000-0000-000000000000', v_emp1, 'authenticated', 'authenticated',
     'rls-test-emp1@example.com',
     json_build_object('full_name', 'Test Employee One', 'role', 'manager', 'department_id', v_dept1)::jsonb,
     now(), now()),
    ('00000000-0000-0000-0000-000000000000', v_emp2, 'authenticated', 'authenticated',
     'rls-test-emp2@example.com', '{"full_name":"Test Employee Two","department_id":"not-a-uuid"}', now(), now()),
    ('00000000-0000-0000-0000-000000000000', v_mgr, 'authenticated', 'authenticated',
     'rls-test-mgr@example.com', '{"full_name":"Test Manager"}', now(), now());

  -- Promote the manager the same way a project owner would (no JWT).
  update public.profiles set role = 'manager' where id = v_mgr;

  -- An old use case for emp1, used to check that updated_at is refreshed.
  insert into public.use_cases (user_id, title, description, ai_tool, category, weekly_hours_saved, created_at, updated_at)
  values (v_emp1, 'Old use case', 'Created long ago to test updated_at', 'Gemini', 'Research', 1,
          '2000-01-01', '2000-01-01')
  returning id into v_uc_old;

  -- ---------------------------------------------------------------------------
  -- Signup trigger
  -- ---------------------------------------------------------------------------
  select p.role into v_text from public.profiles p where p.id = v_emp1;
  test := '01 new user gets employee role (metadata role ignored)';
  result := case when v_text = 'employee' then 'PASS' else 'FAIL' end;
  detail := 'role = ' || coalesce(v_text, 'null');
  return next;

  test := '01a department from signup metadata is stored';
  select count(*) into v_n from public.profiles p where p.id = v_emp1 and p.department_id = v_dept1;
  result := case when v_n = 1 then 'PASS' else 'FAIL' end; detail := v_n || ' matching profile(s)';
  return next;

  test := '01b invalid department id is ignored, signup still works';
  select count(*) into v_n from public.profiles p where p.id = v_emp2 and p.department_id is null;
  result := case when v_n = 1 then 'PASS' else 'FAIL' end; detail := v_n || ' matching profile(s)';
  return next;

  -- ===========================================================================
  -- Act as EMPLOYEE 1
  -- ===========================================================================
  perform set_config('request.jwt.claims', json_build_object('sub', v_emp1, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  test := '02 employee cannot change own role';
  begin
    update public.profiles set role = 'manager' where id = v_emp1;
    result := 'FAIL'; detail := 'update succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '03 employee can change own full_name';
  begin
    update public.profiles set full_name = 'Renamed Employee' where id = v_emp1;
    get diagnostics v_n = row_count;
    result := case when v_n = 1 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) updated';
  exception when others then
    result := 'FAIL'; detail := sqlerrm;
  end;
  return next;

  test := '04 employee sees only own profile';
  select count(*) into v_n from public.profiles;
  result := case when v_n = 1 then 'PASS' else 'FAIL' end; detail := v_n || ' profile(s) visible';
  return next;

  test := '04a employee can change own department';
  begin
    update public.profiles set department_id = v_dept2 where id = v_emp1;
    get diagnostics v_n = row_count;
    result := case when v_n = 1 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) updated';
  exception when others then
    result := 'FAIL'; detail := sqlerrm;
  end;
  return next;

  test := '04b employee can read departments';
  select count(*) into v_n from public.departments;
  result := case when v_n > 0 then 'PASS' else 'FAIL' end; detail := v_n || ' department(s) visible';
  return next;

  test := '04c employee cannot create departments';
  begin
    insert into public.departments (name) values ('Hackers');
    result := 'FAIL'; detail := 'insert succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '04d employee cannot rename or delete departments';
  begin
    update public.departments set name = 'Renamed' where id = v_dept1;
    delete from public.departments where id = v_dept1;
    result := 'FAIL'; detail := 'update/delete succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '04e updated_at is refreshed on update';
  begin
    update public.use_cases set title = 'Old use case, edited' where id = v_uc_old
    returning updated_at into v_ts;
    result := case when v_ts > '2001-01-01' then 'PASS' else 'FAIL' end;
    detail := 'updated_at = ' || coalesce(v_ts::text, 'null');
  exception when others then
    result := 'FAIL'; detail := sqlerrm;
  end;
  return next;

  test := '05 employee cannot insert with status = approved';
  begin
    insert into public.use_cases (title, description, ai_tool, category, weekly_hours_saved, status)
    values ('Sneaky approval', 'Trying to self-approve this one', 'ChatGPT', 'Writing', 2, 'approved');
    result := 'FAIL'; detail := 'insert succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '06 employee cannot insert with manager_comment';
  begin
    insert into public.use_cases (title, description, ai_tool, category, weekly_hours_saved, manager_comment)
    values ('Sneaky comment', 'Trying to write a manager comment', 'ChatGPT', 'Writing', 2, 'Great!');
    result := 'FAIL'; detail := 'insert succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '07 employee cannot insert a use case for another user';
  begin
    insert into public.use_cases (user_id, title, description, ai_tool, category, weekly_hours_saved)
    values (v_emp2, 'Impersonation', 'Creating a use case for someone else', 'ChatGPT', 'Writing', 2);
    result := 'FAIL'; detail := 'insert succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '08 employee can create a use case (forced pending, owned by caller)';
  begin
    insert into public.use_cases (title, description, ai_tool, category, weekly_hours_saved)
    values ('Drafting emails', 'Use ChatGPT to draft customer emails', 'ChatGPT', 'Writing', 3)
    returning * into v_row;
    v_uc1 := v_row.id;
    result := case when v_row.status = 'pending' and v_row.user_id = v_emp1 and v_row.manager_comment is null
                   then 'PASS' else 'FAIL' end;
    detail := 'status = ' || v_row.status;
  exception when others then
    result := 'FAIL'; detail := sqlerrm;
  end;
  return next;

  test := '09 employee cannot set status on own use case';
  begin
    update public.use_cases set status = 'approved' where id = v_uc1;
    result := 'FAIL'; detail := 'update succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '10 employee cannot set manager_comment on own use case';
  begin
    update public.use_cases set manager_comment = 'Approved by me' where id = v_uc1;
    result := 'FAIL'; detail := 'update succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '11 employee cannot set reviewed_by / user_id';
  begin
    update public.use_cases set reviewed_by = v_emp1 where id = v_uc1;
    result := 'FAIL'; detail := 'update succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '12 employee can edit own pending use case';
  begin
    update public.use_cases set weekly_hours_saved = 4 where id = v_uc1;
    get diagnostics v_n = row_count;
    result := case when v_n = 1 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) updated';
  exception when others then
    result := 'FAIL'; detail := sqlerrm;
  end;
  return next;

  test := '13 hours saved must be between 0 and 40';
  begin
    update public.use_cases set weekly_hours_saved = 99 where id = v_uc1;
    result := 'FAIL'; detail := 'update succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  -- Second pending use case for emp1, used for the delete test later.
  insert into public.use_cases (title, description, ai_tool, category, weekly_hours_saved)
  values ('Meeting notes', 'Summarise meeting transcripts with Claude', 'Claude', 'Admin/Meetings', 1)
  returning id into v_uc2;

  -- ===========================================================================
  -- Act as EMPLOYEE 2
  -- ===========================================================================
  perform set_config('request.jwt.claims', json_build_object('sub', v_emp2, 'role', 'authenticated')::text, true);

  test := '14 employee cannot see other employees'' use cases';
  select count(*) into v_n from public.use_cases where user_id = v_emp1;
  result := case when v_n = 0 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) visible';
  return next;

  test := '15 employee cannot edit other employees'' use cases';
  begin
    update public.use_cases set title = 'Hijacked title' where id = v_uc1;
    get diagnostics v_n = row_count;
    result := case when v_n = 0 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) updated';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '16 employee cannot delete other employees'' use cases';
  begin
    delete from public.use_cases where id = v_uc2;
    get diagnostics v_n = row_count;
    result := case when v_n = 0 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) deleted';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  -- ===========================================================================
  -- Act as MANAGER
  -- ===========================================================================
  perform set_config('request.jwt.claims', json_build_object('sub', v_mgr, 'role', 'authenticated')::text, true);

  test := '17 manager sees all use cases';
  select count(*) into v_n from public.use_cases where user_id = v_emp1;
  result := case when v_n = 3 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) visible';
  return next;

  test := '18 manager sees all profiles';
  select count(*) into v_n from public.profiles where id in (v_emp1, v_emp2, v_mgr);
  result := case when v_n = 3 then 'PASS' else 'FAIL' end; detail := v_n || ' profile(s) visible';
  return next;

  test := '19 manager cannot change an employee''s role';
  begin
    update public.profiles set role = 'manager' where id = v_emp1;
    get diagnostics v_n = row_count;
    result := case when v_n = 0 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) updated';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '20 manager cannot edit use case content';
  begin
    update public.use_cases set title = 'Manager rewrite' where id = v_uc1;
    result := 'FAIL'; detail := 'update succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '21 manager cannot reject without a comment';
  begin
    update public.use_cases set status = 'rejected' where id = v_uc1;
    result := 'FAIL'; detail := 'update succeeded';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '22 manager can approve with comment (reviewer recorded)';
  begin
    update public.use_cases set status = 'approved', manager_comment = 'Nice work'
    where id = v_uc1
    returning * into v_row;
    result := case when v_row.status = 'approved' and v_row.reviewed_by = v_mgr and v_row.reviewed_at is not null
                   then 'PASS' else 'FAIL' end;
    detail := 'status = ' || coalesce(v_row.status, 'null');
  exception when others then
    result := 'FAIL'; detail := sqlerrm;
  end;
  return next;

  test := '23 manager cannot delete use cases';
  begin
    delete from public.use_cases where id = v_uc2;
    get diagnostics v_n = row_count;
    result := case when v_n = 0 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) deleted';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  insert into public.use_cases (title, description, ai_tool, category, weekly_hours_saved)
  values ('Manager own case', 'Manager uses Copilot for spreadsheets', 'Microsoft Copilot', 'Data Analysis', 2)
  returning id into v_uc_mgr;

  test := '24 manager cannot approve own use case';
  begin
    update public.use_cases set status = 'approved', manager_comment = 'Self-approved' where id = v_uc_mgr;
    get diagnostics v_n = row_count;
    result := case when v_n = 0 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) updated';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  -- ===========================================================================
  -- Back to EMPLOYEE 1: the approved use case is now locked
  -- ===========================================================================
  perform set_config('request.jwt.claims', json_build_object('sub', v_emp1, 'role', 'authenticated')::text, true);

  test := '25 employee cannot edit an approved use case';
  begin
    update public.use_cases set title = 'Edited after approval' where id = v_uc1;
    get diagnostics v_n = row_count;
    result := case when v_n = 0 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) updated';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '26 employee cannot delete an approved use case';
  begin
    delete from public.use_cases where id = v_uc1;
    get diagnostics v_n = row_count;
    result := case when v_n = 0 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) deleted';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '27 employee sees the manager comment on own use case';
  select u.manager_comment into v_text from public.use_cases u where u.id = v_uc1;
  result := case when v_text = 'Nice work' then 'PASS' else 'FAIL' end; detail := coalesce(v_text, 'null');
  return next;

  test := '28 employee can delete own pending use case';
  begin
    delete from public.use_cases where id = v_uc2;
    get diagnostics v_n = row_count;
    result := case when v_n = 1 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) deleted';
  exception when others then
    result := 'FAIL'; detail := sqlerrm;
  end;
  return next;

  -- ===========================================================================
  -- Act as ANON (not logged in)
  -- ===========================================================================
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);

  test := '29 anonymous users cannot read use cases';
  begin
    select count(*) into v_n from public.use_cases;
    result := case when v_n = 0 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) visible';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  test := '29a anonymous users can read departments (signup form)';
  begin
    select count(*) into v_n from public.departments;
    result := case when v_n > 0 then 'PASS' else 'FAIL' end; detail := v_n || ' department(s) visible';
  exception when others then
    result := 'FAIL'; detail := sqlerrm;
  end;
  return next;

  test := '30 anonymous users cannot read profiles';
  begin
    select count(*) into v_n from public.profiles;
    result := case when v_n = 0 then 'PASS' else 'FAIL' end; detail := v_n || ' row(s) visible';
  exception when others then
    result := 'PASS'; detail := sqlerrm;
  end;
  return next;

  -- ---------------------------------------------------------------------------
  -- Cleanup (as the database owner)
  -- ---------------------------------------------------------------------------
  perform set_config('role', session_user, true);
  perform set_config('request.jwt.claims', '', true);
  delete from auth.users where id in (v_emp1, v_emp2, v_mgr);
end;
$$;

select * from pg_temp.run_rls_tests();
