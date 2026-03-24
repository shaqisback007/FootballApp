# AGENT.md — guidance for AI assistants and developers

This file summarizes how **FootballApp / football-vercel-backend** is built so tools like Cursor can work on it safely and consistently. For human-oriented setup and deployment, see [README.md](README.md).

## What this project is

- **Backend**: Node.js, CommonJS (`require` / `module.exports`). Each file under `api/` is a **Vercel-style serverless route** (`/api/<filename>`).
- **Database**: **Supabase Cloud Postgres**, accessed only from the server via `@supabase/supabase-js`.
- **Frontend**: Static assets in `public/` (vanilla JS in `public/app.js`), calling paths like `/api/tournaments`.

## Architecture (mental model)

```mermaid
flowchart LR
  Browser[Browser_public]
  Api[api_handlers_Node]
  SB[(Supabase_Postgres)]
  Browser -->|HTTPS| Api
  Api -->|"supabase-js + service role"| SB
```

Never expose **Supabase service role** keys to the browser or commit them. Use deployment environment variables only.

## Environment variables

Required wherever `api/_supabase.js` runs (e.g. Vercel):

| Name | Role |
|------|------|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key; bypasses RLS — **all auth must be in handlers** |

Local **unit tests** set placeholder values in `npm test` so modules load; tests mock the DB client where needed.

## Repository map

| Path | Purpose |
|------|---------|
| `api/` | HTTP handlers; `_supabase.js` (client), `_auth.js` (token helpers) |
| `lib/` | Pure logic (e.g. `roundRobin.js` for fixture generation) |
| `public/` | `index.html`, `app.js`, `style.css` |
| `supabase/migrations/` | Versioned SQL (schema, indexes, RLS) |
| `test/` | `node:test` suites and mocks |

Ignore `node_modules/` and generated lockfile churn unless changing dependencies.

## Authentication and authorization

- **Not Supabase Auth JWT.** Login issues a **custom token**: base64-encoded JSON in `Authorization: Bearer <token>` (`api/login.js`).
- **Admin**: payload includes `isAdmin: true` (from `users.is_admin`). Use `requireAdmin` from `api/_auth.js` for destructive or admin-only routes.
- **Defense in depth**: Postgres has **RLS enabled** with no permissive policies for anon/authenticated API roles; the app relies on the **service role** from trusted server code. Still enforce rules in handlers—do not rely on RLS alone if keys leak.

When adding routes: decide **public GET** vs **admin mutation** explicitly; match patterns in `tournaments.js`, `teams.js`, `matches.js`, etc.

## Supabase and Postgres

- Schema changes belong in **new migration files** under `supabase/migrations/` (timestamp prefix). Apply via Supabase CLI (`supabase link`, `supabase db push`) per [README.md](README.md).
- Prefer **indexes** on FK and filter columns used in API queries. Follow Supabase Postgres guidance when tuning schema and RLS (see project references to `supabase-postgres-best-practices` in README).

## Frontend

- `public/app.js` uses `const API = "/api"` — same-origin as the deployed site is assumed.
- Changing API shapes requires updating **both** the relevant `api/*.js` handler and client fetch code.

## Testing

- **Runner**: Node built-in (`node:test`).
- **Command**: `npm test` (sets dummy `SUPABASE_*` for imports).
- **Patterns**: `createLoginHandler(client)` and `createMatchesHandler(db)` exist for injection; add similar factories if you need to unit-test other handlers without a live DB.

After substantive API or lib changes, run `npm test` before claiming work is done.

## Conventions for edits (for LLMs)

1. **Minimize scope**: touch only files needed for the task; avoid drive-by refactors.
2. **Match existing style**: CommonJS, async handlers `(req, res)`, early returns with status codes.
3. **Reuse** `api/_auth.js` instead of duplicating token parsing.
4. **Reuse** the shared Supabase client from `api/_supabase.js`; do not create ad-hoc `createClient` calls in every file unless there is a strong reason.
5. **Migrations**: additive or carefully ordered changes; document breaking schema changes in README if operators must act.
6. **Secrets**: never commit `.env`; `.gitignore` already lists common env patterns.

## Quick commands

```bash
npm ci          # clean install from lockfile
npm test        # unit tests
```

## Where to look first

| Task | Start here |
|------|------------|
| New API route | `api/*.js` peers; copy method routing and auth pattern |
| Fixture / scheduling math | `lib/roundRobin.js`, `api/fixtures.js` |
| DB columns / RLS | `supabase/migrations/`, then grep `api/` for `.from("` |
| Client API usage | `public/app.js` grep `/api/` |

---

Keep this file accurate when the architecture changes (new folders, auth model, or host).
