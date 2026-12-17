# AI Use-Case Tracker

An internal web app where employees register how they use AI tools at work and estimate the time each use case saves
per week. Managers review the submissions, approve or reject them with a comment, and see analytics on AI adoption and
time saved.

**Live app:** https://ai-use-case-tracker-462.netlify.app

Built with **React + Vite + Tailwind CSS** on **Supabase** (PostgreSQL, Auth, Row Level Security), deployed on **Netlify**.
Architecture, database design, security rules and coding conventions are documented in [CLAUDE.md](CLAUDE.md).

## Features

**Employees**
- Sign up with name, work email and department; sign in and out.
- Register AI use cases: title, description, AI tool, category and estimated hours saved per week.
- See their use cases with status (pending / approved / rejected) and the manager's comment; filter by status.
- Edit or delete a use case while it is still pending.
- Personal totals: use cases, pending, approved, and approved hours saved per week.

**Managers** (everything employees can do, plus)
- **Review**: every use case with submitter and department; filter by status, AI tool and category; search by title.
  Approve or reject with a comment (required when rejecting); change a decision later.
- **Analytics**: approved hours saved per week, submissions, contributors, approval rate; use cases by status;
  approved hours by AI tool, category and department; top contributors.

## Security model

There is no custom backend: the browser talks to Supabase with the public anon/publishable key, and **all permissions are
enforced in the database**, not in the frontend.

- Row Level Security on every table: employees only see their own use cases; managers see all.
- Column privileges + guard triggers: employees can never change their `role`, or a use case's `status` or `manager_comment`.
- Every new user is an **employee**; the signup trigger hard-codes the role and ignores anything sent by the client.
- Managers cannot review their own use cases.
- The `service_role` key is never used in the app.

The whole rule set is covered by an automated test script: [`supabase/tests/rls_tests.sql`](supabase/tests/rls_tests.sql).

## Getting started

Requirements: Node.js 20+ and a Supabase project.

### 1. Install and configure

```bash
npm install
cp .env.example .env
```

In `.env`, set the values from Supabase → **Project Settings → API**:

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon or publishable key>
```

Only the **anon / publishable** key goes here. Never use the `service_role` / secret key, and never put a secret in a
`VITE_` variable: those are shipped to the browser.

### 2. Create the database

In Supabase → **SQL Editor**, run each file in [`supabase/migrations/`](supabase/migrations) in order:

1. `0001_departments.sql`: departments (seeded) and the shared `updated_at` trigger
2. `0002_profiles.sql`: profiles, roles, signup trigger
3. `0003_use_cases.sql`: use cases, review rules
4. `0004_add_it_department.sql`: adds the IT department

The files are safe to run again.

### 3. Check the security rules

Paste [`supabase/tests/rls_tests.sql`](supabase/tests/rls_tests.sql) into the SQL Editor and run it. It creates temporary
test users, tries every allowed and forbidden action, returns a PASS/FAIL table and deletes the test data again.
**Every row must say PASS.**

### 4. Configure Auth URLs

Supabase → **Authentication → URL Configuration**: set **Site URL** to `http://localhost:5173` for development (later
your Netlify URL) and add it to **Redirect URLs**, so email confirmation links come back to the app.

### 5. Run the app

```bash
npm run dev     # http://localhost:5173
```

## Making someone a manager

Every account starts as an employee. The manager role can only be given in Supabase, never from the app. After the person
has signed up, run in the **SQL Editor**:

```sql
update public.profiles set role = 'manager' where email = 'person@company.com';
```

They see the **Review** and **Analytics** pages after signing in again (or reloading).

## Managing departments

Departments are read-only in the app. Add or rename them with SQL, and record the change as a new migration
(see `0004_add_it_department.sql`) so a fresh database matches production:

```sql
insert into public.departments (name) values ('Legal') on conflict (name) do nothing;
update public.departments set name = 'People & Culture' where name = 'Human Resources';
```

## Scripts

| Command           | Description                       |
| ----------------- | --------------------------------- |
| `npm run dev`     | Start the dev server              |
| `npm run build`   | Build for production into `dist/` |
| `npm run preview` | Serve the production build        |
| `npm run lint`    | Lint with oxlint                  |

## Project structure

```
src/
  pages/        one component per route
  components/   ui/, layout/, auth/, use-cases/, analytics/
  hooks/        useAuth, useMyUseCases, useAllUseCases, usePageTitle
  context/      AuthProvider (session + profile)
  services/     the only code that talks to Supabase
  utils/        constants, formatting, validation, analytics
supabase/
  migrations/   database schema, triggers, privileges, RLS
  tests/        rls_tests.sql
```

## Deployment (Netlify)

The app is deployed at **https://ai-use-case-tracker-462.netlify.app** (Netlify project `ai-use-case-tracker-462`).

- Build command `npm run build`, publish directory `dist`, SPA redirect and security headers: set in [`netlify.toml`](netlify.toml).
- Environment variables on Netlify: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` only. Never add database passwords
  or the `service_role` key.
- Netlify **visitor access protection is off**, so employees can reach the sign-in page. Data is still protected by
  Supabase Auth and Row Level Security.
- In Supabase → Authentication → URL Configuration, the Site URL is the Netlify URL, and both the Netlify URL and
  `http://localhost:5173` are in Redirect URLs (as `…/**`).

**Deploying a new version happens automatically:** every push to `main` (i.e. every merged pull request) triggers a
Netlify build and deploy. The repository is connected with a read-only deploy key and a GitHub `push` webhook to Netlify
(GitHub → Settings → Deploy keys / Webhooks). Only the `main` branch is built.

To deploy by hand anyway (from an up-to-date `main`, with the Netlify CLI logged in and the folder linked):

```bash
npx netlify-cli deploy --prod
```

## Workflow

Each feature is built on its own branch (`feature/…`, `chore/…`, `fix/…`) and merged into `main` through a pull request.
`main` is always deployable.
