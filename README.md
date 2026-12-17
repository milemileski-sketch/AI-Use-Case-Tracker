# AI Use-Case Tracker

Employees register how they use AI tools at work and estimate the hours saved each week.
Managers review the submissions, approve or reject them, and analyze adoption and time savings.

Built with React, Vite, Tailwind CSS and Supabase (PostgreSQL, Auth, Row Level Security), deployed on Netlify.
See [CLAUDE.md](CLAUDE.md) for the architecture, database design, security rules and conventions.

## Getting started

Requirements: Node.js 20+ and a Supabase project.

```bash
npm install
cp .env.example .env      # then fill in your Supabase URL and anon key
npm run dev               # http://localhost:5173
```

Only the **anon / publishable** key goes in `.env`. Never use the `service_role` key in this project.

## Scripts

| Command           | Description                       |
| ----------------- | --------------------------------- |
| `npm run dev`     | Start the dev server              |
| `npm run build`   | Build for production into `dist/` |
| `npm run preview` | Serve the production build        |
| `npm run lint`    | Lint with oxlint                  |

## Database

SQL migrations live in `supabase/migrations/`. Apply them in order in the Supabase SQL editor
(or with `supabase db push`).

Every new user is an **employee**. To make someone a manager, run this in the Supabase SQL editor:

```sql
update public.profiles set role = 'manager' where email = 'person@company.com';
```

## Deployment (Netlify)

- Build command: `npm run build`, publish directory: `dist` (already in `netlify.toml`)
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- In Supabase → Authentication → URL Configuration, add the Netlify site URL.
