-- =============================================================================
-- 0004_add_it_department.sql
-- Add the "IT" department.
--
-- IT was first added by hand in the production database (2026-12-17). This
-- migration records it so a database built from the migrations matches
-- production. Safe to run more than once: it does nothing if IT already exists.
-- =============================================================================

insert into public.departments (name)
values ('IT')
on conflict (name) do nothing;
