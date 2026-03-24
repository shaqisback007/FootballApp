# Football / League Manager

A small league management app: static UI in `public/`, HTTP API in `api/` (Vercel-style serverless handlers), and **PostgreSQL on Supabase Cloud** via `@supabase/supabase-js` using the **service role** key on the server only.

## Environment variables (server / deployment)

| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | Project URL (e.g. `https://xxxx.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (**never** expose to the browser) |

Local unit tests set placeholder values in `npm test` so modules load without a live project.

## Repository layout

Source layout (excluding `node_modules/` and `package-lock.json` from this catalog):

```text
FootballApp/
├── api/                    # Serverless HTTP handlers
├── lib/                    # Shared pure logic (scheduling)
├── public/                 # Static frontend
├── supabase/
│   ├── config.toml
│   └── migrations/         # Postgres schema + RLS
├── test/                   # Unit tests (node:test)
├── Auth-helper.js
├── package.json
└── .gitignore
```

### Data model (high level)

```mermaid
erDiagram
  tournaments ||--o{ teams : has
  tournaments ||--o{ matches : has
  teams ||--o{ team_players : roster
  players ||--o{ team_players : assigned
  matches }o--|| teams : team_a
  matches }o--|| teams : team_b
  users {
    uuid id PK
    text username
  }
```

### System architecture

```mermaid
flowchart LR
  browser[Browser]
  apiHandlers[api_handlers]
  postgres[(Supabase_Postgres)]
  browser -->|HTTP| apiHandlers
  apiHandlers -->|supabase-js_service_role| postgres
```

---

## Dependencies ([`package.json`](package.json))

| Package | Purpose |
|---------|---------|
| `@supabase/supabase-js` | HTTP client to PostgREST / Supabase (CRUD from API handlers) |
| `bcryptjs` | Hash and verify passwords for `users` |

Runtime: Node.js (handlers use CommonJS `require`). Tests use Node’s built-in `node:test`.

---

## File and folder reference

### [`api/_supabase.js`](api/_supabase.js)

Creates a singleton Supabase client with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The service role bypasses RLS; all access control must happen in handlers.

```mermaid
flowchart LR
  env[env_vars] --> client[createClient]
  client --> export[module.exports]
```

### [`api/_auth.js`](api/_auth.js)

Decodes the custom `Authorization: Bearer <base64(json)` token and provides `requireAdmin` for mutating routes.

```mermaid
sequenceDiagram
  participant Req
  participant Auth
  participant Res
  Req->>Auth: Bearer token
  Auth->>Res: 403 if not admin
  Auth->>Req: user object if admin
```

### [`api/login.js`](api/login.js)

**POST** — Validates `username` / `password` against `users`, returns a base64 JSON token (`isAdmin` mirrors `is_admin`). Exports `createLoginHandler(client)` for tests.

```mermaid
flowchart LR
  post[POST_body] --> supa[users.select]
  supa --> bcrypt[bcrypt.compare]
  bcrypt --> token[base64_JSON]
```

### [`api/admins.js`](api/admins.js)

**POST** (admin only) — Creates a new admin row in `users` with bcrypt-hashed password.

```mermaid
flowchart LR
  adm[requireAdmin] --> hash[bcrypt.hash]
  hash --> ins[users.insert]
```

### [`api/tournaments.js`](api/tournaments.js)

- **GET** — Lists tournaments (newest date first).
- **POST / PUT / DELETE** — Admin-only mutations.

```mermaid
flowchart LR
  get[GET] --> q[tournaments.select]
  mut[POST_PUT_DELETE] --> adm[require_admin]
  adm --> w[tournaments.insert_update_delete]
```

### [`api/teams.js`](api/teams.js)

- **GET** — Teams for `?tournamentId=` with nested `team_players` / `players`.
- **POST / PUT / DELETE** — Admin: create team, edit roster, delete team.

```mermaid
flowchart LR
  get[GET] --> join[teams_plus_roster]
  put[PUT] --> action[edit_or_roster]
```

### [`api/players.js`](api/players.js)

- **GET** — All players.
- **POST / DELETE** — Admin-only.

```mermaid
flowchart LR
  get[GET] --> list[players.select]
  adm[admin] --> m[players.insert_delete]
```

### [`api/matches.js`](api/matches.js)

- **GET** — Matches for a tournament with team name/color joins; public read.
- **POST / PUT / DELETE** — **Admin only** (scores, reorder, delete, create).

```mermaid
flowchart LR
  get[GET] --> read[matches.select]
  write[POST_PUT_DELETE] --> adm[requireAdmin]
  adm --> db[mutate_matches]
```

### [`api/fixtures.js`](api/fixtures.js)

**POST** (admin) — `action: clear` deletes matches for a tournament; otherwise generates round-robin rows via [`lib/roundRobin.js`](lib/roundRobin.js) and inserts them.

```mermaid
flowchart LR
  adm[requireAdmin] --> branch{action}
  branch -->|clear| del[matches.delete]
  branch -->|generate| rr[buildRoundRobinSchedule]
  rr --> ins[matches.insert]
```

### [`lib/roundRobin.js`](lib/roundRobin.js)

Pure **circle-method** round-robin: `buildRoundRobinSchedule({ tournamentId, teams, rounds })` returns rows ready for `matches` insert.

```mermaid
flowchart LR
  teams[teams_array] --> circle[circle_method]
  circle --> rows[match_rows]
```

### [`Auth-helper.js`](Auth-helper.js)

Re-exports [`api/_auth.js`](api/_auth.js) for backward compatibility; prefer importing `api/_auth.js` in new code.

```mermaid
flowchart LR
  h[Auth-helper] --> a[_auth.js]
```

### [`public/index.html`](public/index.html)

HTML shell: navigation, tournament/dashboard sections, toasts, modals.

```mermaid
flowchart LR
  html[sections_DOM] --> app[app.js]
```

### [`public/app.js`](public/app.js)

Client-side UI: calls `/api/*`, stores base64 token in `localStorage`, polling refreshes for active tabs.

```mermaid
flowchart LR
  ui[events] --> fetch[fetch_api]
  fetch --> render[DOM_updates]
```

### [`public/style.css`](public/style.css)

Styles for layout, tabs, standings, and admin controls.

```mermaid
flowchart LR
  css[style.css] --> html[index.html]
```

### [`supabase/config.toml`](supabase/config.toml)

Local / CLI defaults for the Supabase toolchain (API + Postgres version hint). Link a cloud project with the Supabase CLI (`supabase link`).

```mermaid
flowchart LR
  cli[Supabase_CLI] --> config[config.toml]
  cli --> migrations[migrations]
```

### [`supabase/migrations/`](supabase/migrations/)

Versioned SQL: tables (`users`, `tournaments`, `teams`, `players`, `team_players`, `matches`), foreign keys with sensible `ON DELETE CASCADE`, **indexes** on filter/join columns, and **RLS enabled** with no policies for `anon` / `authenticated` (deny direct PostgREST access; service role bypasses RLS).

```mermaid
flowchart LR
  sql[migration.sql] --> ddl[tables_indexes]
  ddl --> rls[RLS_no_policies]
```

### [`test/`](test/)

`node:test` suites: `_auth`, `login` (injected client), `matches` (injected db), `lib/roundRobin`. Helpers in `test/helpers/mockRes.js`.

```mermaid
flowchart LR
  npm[npm_test] --> t[test_files]
  t --> mock[mocks]
```

### [`package.json`](package.json)

Project metadata, dependencies, `npm test` (sets placeholder Supabase env vars).

### [`.gitignore`](.gitignore)

Currently ignores `.vercel`.

---

## Supabase Cloud setup

1. Create a project in the [Supabase dashboard](https://supabase.com/dashboard).
2. Install the [Supabase CLI](https://supabase.com/docs/guides/cli) locally.
3. From the repo root: `supabase link --project-ref <your-project-ref>`.
4. Push migrations: `supabase db push` (applies [`supabase/migrations`](supabase/migrations)).
5. In **Project Settings → API**, copy the URL and **service_role** key into your deployment environment (server only).

**Postgres practices:** migrations add indexes on FKs and common filters; RLS is on with no permissive policies for JWT roles so only the backend (service role) can access tables through PostgREST. See the [Supabase Postgres best practices](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/database/overview) and query/RLS guidance in the project skill references.

### First admin user

After migrations, insert an initial admin (e.g. via Supabase SQL Editor) with a **bcrypt** hash, or call `POST /api/admins` once you have a bootstrap admin (chicken-and-egg: seed the first user in SQL).

Example SQL sketch (generate hash in Node: `require('bcryptjs').hashSync('yourpassword', 10)`):

```sql
insert into public.users (username, password, is_admin)
values ('admin', '<bcrypt_hash>', true);
```

---

## Deploy (default: Vercel + Supabase DB)

1. Push this repo to GitHub/GitLab and import it in [Vercel](https://vercel.com).
2. **Framework preset:** Other. **Build Command:** leave empty or `npm install` only if required. **Output / static:** if the dashboard asks for a public directory, use `public` so `index.html` and assets are served; API routes are picked up from `api/` automatically.
3. Set environment variables: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
4. Deploy.

### Smoke test checklist

- [ ] Open deployed site; static assets load (`/index.html`, `/app.js`, `/style.css`).
- [ ] `POST /api/login` with seeded admin returns `token`.
- [ ] `GET /api/tournaments` returns JSON.
- [ ] Admin: create tournament, team, player; generate fixtures; update a match score.
- [ ] Non-admin or no token: `POST /api/matches` returns `403`.

---

## Tests

```bash
npm test
```

Uses `node:test` and injectable handlers where noted. Placeholder `SUPABASE_*` values are set only for module load; tests mock database access.
