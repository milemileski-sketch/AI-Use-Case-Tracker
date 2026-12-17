# CLAUDE.md — AI Use-Case Tracker

This file is the source of truth for how this project is built. Read it before making any change.
If a request conflicts with a rule in the **Security** section, stop and ask; do not work around it.

---

## 1. Project overview

**AI Use-Case Tracker** is an internal web app where:

- **Employees** register how they use AI tools at work and estimate the hours each use case saves per week.
- **Managers** review every submission, approve or reject it with a comment, and see analytics on AI adoption and time saved.

Goals: simple, professional, responsive, easy to use. Avoid adding anything the spec does not ask for.

---

## 2. Technology stack

| Layer            | Choice                                                         |
| ---------------- | -------------------------------------------------------------- |
| UI               | React (function components + hooks), JavaScript (no TypeScript) |
| Build / dev      | Vite                                                           |
| Styling          | Tailwind CSS v4 (`@tailwindcss/vite` plugin, `@import "tailwindcss"` in `src/index.css`) |
| Routing          | `react-router-dom`                                              |
| Backend          | Supabase: PostgreSQL, Auth (email + password), Row Level Security |
| Client SDK       | `@supabase/supabase-js`                                         |
| Lint             | oxlint (the Vite React template's linter, config in `.oxlintrc.json`) |
| Version control  | Git + GitHub, one feature branch + pull request per major feature |
| Hosting          | Netlify (static SPA build)                                     |

There is **no custom backend server**. The browser talks to Supabase directly with the public anon/publishable key.
All authorization therefore lives **in the database** (RLS policies, column privileges, triggers).

---

## 3. Architecture

```
Browser (React SPA on Netlify)
   │  supabase-js + anon/publishable key + the user's JWT
   ▼
Supabase
   ├── Auth         → issues the JWT; auth.uid() identifies the user
   ├── PostgreSQL   → public.departments, public.profiles, public.use_cases
   │     ├── RLS policies          (which rows a user can see or change)
   │     ├── column privileges     (which columns a user may write)
   │     └── triggers              (forced defaults, the role/status/comment guards)
   └── handle_new_user trigger on auth.users → creates the profile with role 'employee'
```

Frontend layers (top to bottom):

1. **pages/**: one component per route; they compose components and call hooks.
2. **components/**: presentational UI; no Supabase calls inside.
3. **hooks/** and **context/**: state, loading and errors (`useAuth`, `useUseCases`, …).
4. **services/**: the only place that calls `supabase.from(...)` or `supabase.auth`.
5. **lib/supabaseClient.js**: the single Supabase client instance.

Frontend role checks (hiding manager links, `RoleRoute`) are **for UX only**. The database must reject
anything the user isn't allowed to do, even if someone calls the API directly with their JWT.

---

## 4. Folder structure

```
/
├── CLAUDE.md
├── README.md
├── .env.example              # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (no real values)
├── .gitignore                # must include .env, .env.*, !.env.example, node_modules, dist
├── netlify.toml              # build command, publish dir, SPA redirect
├── index.html
├── vite.config.js
├── .oxlintrc.json
├── package.json
├── .claude/
│   └── skills/
│       └── supabase-rls-audit/SKILL.md
├── supabase/
│   ├── migrations/           # numbered SQL files, applied in order
│   │   ├── 0001_departments.sql   # set_updated_at(), departments + seed, RLS
│   │   ├── 0002_profiles.sql      # profiles, is_manager(), signup trigger, guards, RLS
│   │   ├── 0003_use_cases.sql     # use_cases, guards, column privileges, RLS
│   │   ├── 0004_add_it_department.sql  # IT department (first added by hand in production)
│   │   └── ...
│   └── tests/
│       └── rls_tests.sql     # paste into SQL editor → PASS/FAIL table for every security rule
└── src/
    ├── main.jsx
    ├── App.jsx               # router + route definitions
    ├── index.css             # Tailwind import + small global styles
    ├── lib/
    │   └── supabaseClient.js
    ├── context/
    │   ├── AuthContext.js    # createContext only
    │   └── AuthProvider.jsx  # session, profile (incl. role), signIn/signUp/signOut
    ├── hooks/
    │   ├── useAuth.js
    │   ├── useAllUseCases.js # every readable use case (all for managers) + replace after review
    │   ├── useMyUseCases.js  # the signed-in user's use cases + delete
    │   └── usePageTitle.js   # browser tab title per page
    ├── services/
    │   ├── authService.js
    │   ├── departmentsService.js
    │   ├── profilesService.js
    │   └── useCasesService.js
    ├── components/
    │   ├── ui/               # Button, Input, Textarea, Select, Badge, Spinner, Alert, EmptyState, Modal
    │   ├── layout/           # AppLayout, Navbar
    │   ├── auth/             # ProtectedRoute, RoleRoute, GuestRoute, AuthLayout
    │   ├── use-cases/        # UseCaseForm, UseCaseCard, StatusBadge, StatusFilter, ReviewCard, ReviewFilters, ReviewModal
    │   └── analytics/        # StatCard, BarList (ranked one-hue bars), ChartPanel
    ├── pages/
    │   ├── LoginPage.jsx
    │   ├── SignupPage.jsx
    │   ├── DashboardPage.jsx         # employee: my use cases + my totals
    │   ├── NewUseCasePage.jsx
    │   ├── EditUseCasePage.jsx
    │   ├── ReviewPage.jsx            # manager: all use cases, filter, approve/reject
    │   ├── AnalyticsPage.jsx         # manager: aggregates
    │   └── NotFoundPage.jsx
    └── utils/
        ├── analytics.js      # buildAnalytics(): pure aggregation for the analytics page
        ├── constants.js      # AI_TOOLS, CATEGORIES, STATUSES, ROLES, LIMITS
        ├── format.js         # date and hours formatting
        └── useCaseValidation.js  # form checks mirroring the use_cases constraints
```

---

## 5. Database

All tables live in the `public` schema. RLS is **enabled on every table**. Schema changes go only through
new files in `supabase/migrations/`. Never edit a migration that has already been applied; add a new one instead.

### 5.1 `departments`

Reference data, seeded by the migration. Readable by everyone (the signup form needs it before login);
changed only in the Supabase SQL editor.

| Column       | Type          | Notes                               |
| ------------ | ------------- | ----------------------------------- |
| `id`         | `uuid` PK     | `default gen_random_uuid()`         |
| `name`       | `text`        | `not null unique`, length 2–80      |
| `created_at` | `timestamptz` | `default now()`                     |
| `updated_at` | `timestamptz` | maintained by `set_updated_at`      |

### 5.2 `profiles`

One row per auth user. It is created **only** by the `handle_new_user` trigger.

| Column          | Type          | Notes                                                        |
| --------------- | ------------- | ------------------------------------------------------------ |
| `id`            | `uuid` PK     | `references auth.users(id) on delete cascade`                |
| `email`         | `text`        | copied from `auth.users` at signup                           |
| `full_name`     | `text`        | from signup metadata; the user can edit it; length 1–100     |
| `department_id` | `uuid`        | nullable, `references departments(id) on delete set null`; from signup metadata (ignored if unknown); the user can edit it |
| `role`          | `text`        | `not null default 'employee'`, `check (role in ('employee','manager'))`; not writable through the API |
| `created_at`    | `timestamptz` | `default now()`                                              |
| `updated_at`    | `timestamptz` | maintained by `set_updated_at`                               |

Analytics by department joins `use_cases → profiles → departments`.

### 5.3 `use_cases`

| Column               | Type            | Notes                                                                 |
| -------------------- | --------------- | --------------------------------------------------------------------- |
| `id`                 | `uuid` PK       | `default gen_random_uuid()`                                           |
| `user_id`            | `uuid`          | `not null references profiles(id) on delete cascade`; forced to `auth.uid()` on insert |
| `title`              | `text`          | `not null`, length 3–120                                              |
| `description`        | `text`          | `not null`, length 10–2000                                            |
| `ai_tool`            | `text`          | `not null`, e.g. ChatGPT, Claude, Microsoft Copilot, GitHub Copilot, Gemini, Other |
| `category`           | `text`          | `not null`, e.g. Writing, Coding, Research, Data Analysis, Customer Support, Admin/Meetings, Other |
| `weekly_hours_saved` | `numeric(5,2)`  | `not null`, `check (weekly_hours_saved > 0 and weekly_hours_saved <= 40)` |
| `status`             | `text`          | `not null default 'pending'`, `check (status in ('pending','approved','rejected'))` |
| `manager_comment`    | `text`          | nullable, max 1000 chars, only managers can write it; required when `status = 'rejected'` |
| `reviewed_by`        | `uuid`          | nullable, `references profiles(id) on delete set null`, set by trigger on review |
| `reviewed_at`        | `timestamptz`   | nullable, set by trigger on review                                    |
| `created_at`         | `timestamptz`   | `default now()`                                                       |
| `updated_at`         | `timestamptz`   | maintained by trigger                                                 |

Indexes: `use_cases(user_id)`, `use_cases(status)`.

Use `text` + `CHECK` constraints instead of Postgres enums, so values are easy to change later.
Keep the allowed `ai_tool` and `category` lists in sync with `src/utils/constants.js`.

### 5.4 Database functions and triggers

| Name                         | Kind                             | Purpose |
| ---------------------------- | -------------------------------- | ------- |
| `public.set_updated_at()`    | trigger `before update` on all three tables | Sets `updated_at = now()`. |
| `public.is_manager()`        | `SECURITY DEFINER`, `STABLE`, `set search_path = ''` | Returns true if `auth.uid()` has role `manager`. Used in policies; avoids RLS recursion on `profiles`. |
| `public.handle_new_user()`   | trigger `after insert on auth.users`, `SECURITY DEFINER`, `set search_path = ''` | Inserts the profile with **hard-coded** `role = 'employee'`. Never reads the role from user metadata. |
| `public.guard_profile_update()` | trigger `before update on profiles` | Raises an error if `role`, `id` or `email` changes, unless the request comes from the SQL editor or service role (`auth.uid() is null`). |
| `public.guard_use_case_insert()` | trigger `before insert on use_cases` | Forces `user_id = auth.uid()`, `status = 'pending'`, and `manager_comment`, `reviewed_by`, `reviewed_at` to null. |
| `public.guard_use_case_update()` | trigger `before update on use_cases` | **Non-manager:** raises if `status`, `manager_comment`, `reviewed_by`, `reviewed_at` or `user_id` changes. **Manager:** may change only `status` and `manager_comment`; sets `reviewed_by`/`reviewed_at`; may not review their own use case. |

---

## 6. Security requirements (mandatory)

1. **RLS is the security boundary.** Every table has RLS enabled. A feature is not done until its policies exist
   and have been tested against a real employee JWT and a real manager JWT.
2. **Employees can never change their own `role`, or any use case's `status` or `manager_comment`.**
   Enforced in three layers: (a) column privileges, (b) RLS policies, (c) `BEFORE` triggers. Never rely on the frontend.
3. **New users are always `employee`.** `handle_new_user` hard-codes the role. The signup form never sends a role,
   and nothing in the database reads a role from `raw_user_meta_data`.
4. **The manager role is assigned only by hand in Supabase** (SQL editor / table editor, as the project owner):
   ```sql
   update public.profiles set role = 'manager' where email = 'person@company.com';
   ```
   No UI, API route or function in the app can promote a user.
5. **Never expose the `service_role` key.** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (anon or
   publishable key) may appear in frontend code, `.env`, or Netlify env vars. Any variable prefixed `VITE_` ships to
   the browser. Never put a secret in one.
6. **Never commit `.env`.** Commit only `.env.example` with placeholder values.
7. `SECURITY DEFINER` functions always `set search_path = ''` and use fully qualified names (`public.profiles`).
8. Validate input in the UI for good UX, and back every rule with a database constraint.
9. Render user content as plain text (React's default escaping). Never use `dangerouslySetInnerHTML`.

### 6.1 Privileges

Supabase grants everything on new tables to `anon` and `authenticated` by default, so every migration
starts with `revoke all` and then grants back only what is needed, **column by column** for writes:

```sql
-- departments: read-only reference data
revoke all on public.departments from anon, authenticated;
grant  select on public.departments to anon, authenticated;

-- profiles: read; write only full_name and department_id (role is never writable)
revoke all on public.profiles from anon, authenticated;
grant  select on public.profiles to authenticated;
grant  update (full_name, department_id) on public.profiles to authenticated;

-- use_cases: no access for anon; user_id, reviewed_by, reviewed_at, timestamps never writable
revoke all on public.use_cases from anon, authenticated;
grant  select, delete on public.use_cases to authenticated;
grant  insert (title, description, ai_tool, category, weekly_hours_saved) on public.use_cases to authenticated;
grant  update (title, description, ai_tool, category, weekly_hours_saved, status, manager_comment)
       on public.use_cases to authenticated;   -- status/comment: managers only, enforced by guard trigger
```

### 6.2 RLS policy matrix

| Table       | Operation | Employee                                                        | Manager                                  |
| ----------- | --------- | --------------------------------------------------------------- | ---------------------------------------- |
| `departments` | SELECT  | all rows (also `anon`, for the signup form)                     | all rows                                 |
| `departments` | INSERT / UPDATE / DELETE | denied (SQL editor only)                       | denied (SQL editor only)                 |
| `profiles`  | SELECT    | own row (`id = auth.uid()`)                                     | all rows (`is_manager()`)                |
| `profiles`  | UPDATE    | own row, `full_name` / `department_id` only (column privilege + guard trigger) | same as employee        |
| `profiles`  | INSERT / DELETE | denied (trigger / cascade only)                           | denied                                   |
| `use_cases` | SELECT    | own rows (`user_id = auth.uid()`)                               | all rows                                 |
| `use_cases` | INSERT    | `with check (user_id = auth.uid())`; trigger forces `pending`   | same as employee (managers can submit too) |
| `use_cases` | UPDATE    | own rows **while `status = 'pending'`**; content fields only    | any row: `status` + `manager_comment` only, not their own use cases |
| `use_cases` | DELETE    | own rows while `status = 'pending'`                             | denied                                   |

### 6.3 Security verification (do this for every DB change)

Paste `supabase/tests/rls_tests.sql` into the Supabase SQL editor and run it. It creates temporary test users,
checks every rule below as the right user, returns a PASS/FAIL table and removes the test data. **Every row must
be PASS before a PR that touches `supabase/` is merged.** Add a test there for every new rule. Also test from the
app with one employee and one manager account. The rules covered include:

- an employee cannot read another employee's use cases;
- an employee cannot update `profiles.role` (expect a permission error);
- an employee cannot set `status` or `manager_comment` on insert or update;
- an employee cannot edit or delete a use case after review;
- a manager can approve or reject any use case except their own;
- a new signup gets `role = 'employee'`, even if `role: 'manager'` is passed in signup metadata.

---

## 7. Authentication

- Supabase Auth with email + password. Signup collects `full_name` and `department_id` (passed as
  `options.data.full_name` / `options.data.department_id`). It never sends a role.
- `AuthProvider` subscribes to `supabase.auth.onAuthStateChange` (through `authService`), keeps the `session`, and
  loads the user's `profiles` row (with the department name) to get the `role`. Components read it with `useAuth()`.
  The context object lives in its own file (`AuthContext.js`) so the provider file only exports a component.
- `ProtectedRoute` sends signed-out users to `/login` (remembering the page they wanted) and shows an error if the
  profile cannot be loaded. `RoleRoute role="manager"` sends non-managers to `/dashboard`. `GuestRoute` sends
  signed-in users away from `/login` and `/signup`.
- With email confirmation on, signup shows a "check your email" screen; the confirmation link returns to `/login`.
- Supabase → Authentication → URL Configuration must list the app's URLs (`http://localhost:5173` in development,
  the Netlify URL in production) as Site URL / Redirect URLs, or confirmation links point to the wrong place.
- Routes:

| Path                   | Access          |
| ---------------------- | --------------- |
| `/login`, `/signup`    | public          |
| `/dashboard`           | signed in       |
| `/use-cases/new`       | signed in       |
| `/use-cases/:id/edit`  | owner, pending  |
| `/review`              | manager         |
| `/analytics`           | manager         |
| `*`                    | 404             |

---

## 8. Features (scope)

**Employee**
- Sign up, log in, log out.
- Create a use case (title, description, AI tool, category, weekly hours saved).
- See own use cases with status badge and manager comment; filter by status.
- Edit or delete own use case while it is `pending`.
- See own totals: number of use cases, approved hours saved per week.

**Manager**
- Everything an employee can do.
- Review page: all use cases with submitter name, filter by status / tool / category, search by title.
- Approve or reject with an optional comment (a comment is required when rejecting).
- Analytics page: totals (use cases, contributors, approved hours/week), counts by status,
  approved hours by AI tool, by category and by department, top contributors. Analytics counts only `approved` hours unless labelled otherwise.
  Aggregation runs in the client over rows the manager is allowed to read under RLS. Use simple Tailwind bar lists; no chart library unless needed.
  Charts: ranked horizontal bars, largest first, one hue (indigo) on a lighter track of the same hue; figures in
  text colors (never the bar color); a hover tooltip per row. Status colors (amber/green/red) are only for status,
  always next to a text label, on a neutral track.

---

## 9. Development commands

```bash
npm install            # install dependencies
npm run dev            # start Vite dev server (http://localhost:5173)
npm run build          # production build into dist/
npm run preview        # serve the production build locally
npm run lint           # oxlint
```

Database: apply the files in `supabase/migrations/` in order, either with the Supabase SQL editor or with
the Supabase CLI (`supabase db push`) if the project is linked.

Environment (`.env`, never committed):

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-or-publishable-key>
```

Netlify: build command `npm run build`, publish directory `dist`, set the two `VITE_` variables in
Site settings → Environment variables, and add the SPA redirect `/* /index.html 200` in `netlify.toml`.
In Supabase Auth → URL Configuration, add the Netlify URL to Site URL / Redirect URLs.

Production: https://ai-use-case-tracker-462.netlify.app (Netlify project `ai-use-case-tracker-462`, linked locally in
the git-ignored `.netlify/`). **Merging a PR into `main` deploys it to production automatically** (read-only deploy key +
GitHub push webhook; only `main` is built), so only merge what is ready to go live. A manual deploy, if ever needed,
runs from an up-to-date `main`: `npx netlify-cli deploy --prod`. Netlify visitor-access (login) protection is intentionally off; never set any
variable other than `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` on Netlify.

---

## 10. Coding conventions

- JavaScript ES modules, function components, hooks. No class components.
- Files: components and pages `PascalCase.jsx`; hooks `useCamelCase.js`; everything else `camelCase.js`.
- One component per file; default export for pages, named exports for everything else.
- Only `services/` imports `supabaseClient`. Services return `{ data, error }` or throw with a clear
  message; they don't swallow errors.
- Service write payloads are built from an explicit field list (see `toRow` in `useCasesService.js`); never spread
  form state into an insert/update. Updates and deletes use `.select()` and treat 0 returned rows as "not allowed"
  (RLS skips rows silently instead of raising an error).
- `use_cases` has two foreign keys to `profiles` (`user_id`, `reviewed_by`), so embeds must name the key:
  `submitter:profiles!use_cases_user_id_fkey(...)`, `reviewer:profiles!use_cases_reviewed_by_fkey(...)`.
- `vite.config.js` splits `@supabase` and other `node_modules` into their own chunks to keep the app bundle small.
- Every data view handles three states: loading (Spinner), error (Alert), empty (EmptyState).
- Tailwind utility classes only; no separate CSS files except `index.css`. Build mobile-first (`sm:`, `md:`, `lg:`).
  Use one neutral palette (slate) + one accent (indigo); status colors: pending = amber, approved = green, rejected = red.
- Accessible forms: every input has a `<label>`, buttons have clear text, focus states stay visible.
- Form fields use `text-base sm:text-sm` (16px on phones, so iOS does not zoom in on focus).
- Every page calls `usePageTitle('<Page name>')`. One-time success messages use `<Alert variant="success" onDismiss>`.
- Database: `snake_case` for tables and columns; plural table names; every migration is idempotent where practical
  (`create ... if not exists`, `drop policy if exists`).
- Policy names describe the rule: `"use_cases: employees read own"`.
- Don't add dependencies unless they are clearly needed; say why in the PR description.
- No `console.log` in committed code (use `console.error` for real errors only).

---

## 11. Git workflow

- `main` is always deployable and is what Netlify deploys. Never commit straight to `main` after the initial commit.
- One branch per major feature: `feature/<short-name>` (e.g. `feature/database-rls`, `feature/auth`).
  Fixes: `fix/<short-name>`. Docs/config: `chore/<short-name>`.
- Commit messages: imperative, short subject (`Add use case review modal`), body explains *why* if needed.
- Open a pull request into `main` for each feature (`gh pr create`). The PR description lists what changed,
  how it was tested, and **for DB changes, which RLS checks from §6.3 were run**.
- Merge only after the build and lint pass and the user approves.

### Planned stages (each = one branch + PR)

1. `chore/project-setup`: Vite + React + Tailwind scaffold, Supabase client, env example, Netlify config, custom skill
2. `feature/database-rls`: migrations: tables, triggers, privileges, RLS policies
3. `feature/auth`: signup/login/logout, AuthContext, protected and role routes, layout/navbar
4. `feature/employee-use-cases`: create, list, edit, delete own use cases
5. `feature/manager-review`: review page with filters, approve/reject with comment
6. `feature/analytics`: manager analytics page
7. `chore/polish`: responsive pass, empty/error states, README
8. `chore/deploy`: Netlify deployment and Supabase URL configuration

---

## 12. Custom Claude Code skill

Project skills live in `.claude/skills/<skill-name>/SKILL.md`. This project has **`supabase-rls-audit`**. It reviews
SQL migrations and service code against §6 (RLS enabled, privileges, guard triggers, no service_role key,
no role from metadata) and prints a pass/fail checklist. Run it before opening any PR that touches `supabase/` or `services/`.

---

## 13. Working rules for Claude

- Work one stage at a time and wait for the user's approval before starting the next stage.
- Create the stage's branch from an up-to-date `main` **before the first edit**, and check `git branch --show-current`
  before committing.
- Read this file and the relevant migrations before changing database or service code.
- If a requirement is unclear, ask instead of guessing; don't add features outside §8.
- Update this file when the architecture, schema or conventions change.
