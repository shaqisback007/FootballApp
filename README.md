# Football / League Manager

A small league management app: static UI in `public/`, HTTP API in `api/` (Vercel-style serverless handlers), and **PostgreSQL on Supabase Cloud** via `@supabase/supabase-js` using the **service role** key on the server only.

## Environment variables (server / deployment)

| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | Project URL (e.g. `https://xxxx.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (**never** expose to the browser) |
| `AUTH_TOKEN_SECRET` | Secret used to sign admin login tokens for API/Edge Functions; required in every backend runtime |
| `ALLOW_ORIGIN` | Optional. Enables **CORS** and **`OPTIONS` preflight** on all `api/*` handlers. Use a comma-separated list of allowed browser origins (must match `Origin` on requests), a **single** origin, or `*`. Omit for default **same-origin** deployments (recommended with Vercel hosting both UI and API). |

Local unit tests set placeholder values in `npm test` so modules load without a live project.

### Frontend API base (split hosting only)

By default the UI calls **`/api`** on the current host (works when static files and API share one origin, e.g. a single Vercel project).

For **GitHub Pages** (or any host where the API lives on another origin), set the full API root **before** `app.js` loads, for example in `public/index.html`:

```html
<script>window.__API_BASE__ = "https://your-project.supabase.co/functions/v1";</script>
<script src="app.js"></script>
```

The client accepts either a Vercel-style `/api` root or a Supabase Edge Functions `/functions/v1` root.

## Hosting matrix

| Approach | Client config | API CORS (`ALLOW_ORIGIN`) |
|----------|---------------|---------------------------|
| **Same Vercel project** (recommended) | None — keep default `/api` | Omit — same-origin, no CORS needed |
| **GitHub Pages + Supabase Edge Functions** | Set `window.__API_BASE__` to `https://snedhwkdcpsxmohbzcwi.supabase.co/functions/v1` | Set to `https://shaqisback007.github.io/FootballApp` |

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

### [`api/_cors.js`](api/_cors.js)

Wraps handlers with optional CORS and **`OPTIONS`** handling when `ALLOW_ORIGIN` is set (split hosting). No env → pass-through (same-origin default).

### [`api/_auth.js`](api/_auth.js)

Decodes the signed `Authorization: Bearer <token>` value and provides `requireAdmin` for mutating routes.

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

**POST** — Validates `username` / `password` against `users`, returns a signed token (`isAdmin` mirrors `is_admin`). Exports `createLoginHandler(client)` for tests.

```mermaid
flowchart LR
  post[POST_body] --> supa[users.select]
  supa --> bcrypt[bcrypt.compare]
  bcrypt --> token[signed_token]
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

Client-side UI: calls backend endpoints, stores the signed bearer token in `localStorage`, and polls to refresh active tabs.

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

`node:test` suites: `_auth`, `_cors`, `login` (injected client), `matches` (injected db), `lib/roundRobin`. Helpers in `test/helpers/mockRes.js`.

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

**Recommended:** deploy **static UI and `api/` together** on Vercel so the browser stays on one origin and `fetch("/api/…")` works without CORS.

1. Push this repo to GitHub/GitLab and import it in [Vercel](https://vercel.com).
2. **Framework preset:** Other. **Build Command:** leave empty or `npm install` only if required. **Output / static:** if the dashboard asks for a public directory, use `public` so `index.html` and assets are served; API routes are picked up from `api/` automatically.
3. Set environment variables: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. Add `ALLOW_ORIGIN` only if the UI is served from a **different** origin (see **Hosting matrix**).
4. Deploy.

### Smoke test checklist

- [ ] Open deployed site; static assets load (`/index.html`, `/app.js`, `/style.css`).
- [ ] `POST /api/login` with seeded admin returns `token`.
- [ ] `GET /api/tournaments` returns JSON.
- [ ] Admin: create tournament, team, player; generate fixtures; update a match score.
- [ ] Non-admin or no token: `POST /api/matches` returns `403`.

---

## Tests

### Unit / API (`node:test`)

```bash
npm test
```

Uses `node:test` and injectable handlers where noted. Placeholder `SUPABASE_*` values are set only for module load; tests mock database access.

### End-to-end (Playwright, `public/`)

Smoke tests live in [`e2e/`](e2e/) and run against a **local static server** by default (mocks `/api/*` in the browser so you do not need Supabase or `vercel dev`).

**First-time setup** (install browsers once):

```bash
npm install
npx playwright install chromium
```

**Run E2E** (starts `serve public` automatically unless you override the base URL):

```bash
npm run test:e2e
```

**Against a preview or production URL** (no local static server — skip the configured `webServer`):

```bash
PLAYWRIGHT_SKIP_WEBSERVER=1 PLAYWRIGHT_BASE_URL=https://your-deployment.vercel.app npm run test:e2e
```

Override the local listen port if `4173` is taken: `PLAYWRIGHT_PORT=5183 npm run test:e2e`.

**CI:** set `CI=1` (already avoids reusing a random local server). Install browser binaries with `npx playwright install chromium` (or `npx playwright install --with-deps chromium` on Linux runners that need system libraries).


## Secure Deployment Checklist

1. Create a dedicated Supabase project for this app and keep the project ref out of client code except where it appears in the public functions URL.
2. Generate a long random `AUTH_TOKEN_SECRET` and store it only in Supabase project secrets and GitHub Actions secrets. Do not commit it and do not expose it to GitHub Pages.
3. Keep `SUPABASE_SERVICE_ROLE_KEY` server-side only. It belongs in Supabase secrets and CI secrets, never in `public/`, never in browser code, and never in committed `.env` files.
4. Set `ALLOW_ORIGIN` to the exact GitHub Pages origin, for example `https://username.github.io`, instead of `*`.
5. Deploy database migrations before deploying functions so handlers and schema stay in sync.
6. Use CI-based deploys for repeatability; avoid ad hoc local deploys from random machines once production is live.

## Recommended Production Setup

### Frontend

- Host `public/` on GitHub Pages.
- This branch hardcodes `window.__API_BASE__` to `https://snedhwkdcpsxmohbzcwi.supabase.co/functions/v1` in `public/index.html`.
- Configure Supabase `ALLOW_ORIGIN` as `https://shaqisback007.github.io/FootballApp`.
- Keep the frontend static. No secrets are required in GitHub Pages.

### Backend

- Use Supabase Edge Functions from `supabase/functions/`.
- Push `supabase/migrations/` with the Supabase CLI before function deploys.
- Configure these secrets in the Supabase project:
  - `AUTH_TOKEN_SECRET`
  - `ALLOW_ORIGIN`
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`

### CI/CD

- Store these GitHub repository secrets before enabling the workflow:
  - `SUPABASE_ACCESS_TOKEN`
  - `SUPABASE_PROJECT_REF`
  - `AUTH_TOKEN_SECRET`
  - `ALLOW_ORIGIN`
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
- Use `.github/workflows/deploy-supabase-functions.yml` to deploy the backend.
- Use `.github/workflows/deploy-github-pages.yml` to publish the static frontend from `public/`.

## Local and Manual Deployment

Install the CLI locally:

```bash
npm install supabase --save-dev
```

Link the repo to the target project:

```bash
npx supabase link --project-ref <project-ref>
```

Log in with a personal access token or export one for the session:

```bash
export SUPABASE_ACCESS_TOKEN=...
```

Push schema changes:

```bash
npx supabase db push --project-ref <project-ref>
```

Set production function secrets:

```bash
npx supabase secrets set \
  AUTH_TOKEN_SECRET=... \
  ALLOW_ORIGIN=https://username.github.io \
  SUPABASE_URL=https://<project-ref>.supabase.co \
  SUPABASE_SERVICE_ROLE_KEY=... \
  --project-ref <project-ref>
```

Deploy all functions:

```bash
for fn in login tournaments teams players matches fixtures admins; do
  npx supabase functions deploy "$fn" --project-ref <project-ref>
done
```

Verify after deploy:

- `POST /functions/v1/login` returns a signed token for a valid admin user.
- `GET /functions/v1/tournaments` loads from GitHub Pages with `ALLOW_ORIGIN` set to the exact site origin.
- Browser devtools show no service-role key or token secret exposed to client-side code.

## GitHub Pages + Supabase Edge Functions

- Frontend code runs in the browser from `public/` and is published by `.github/workflows/deploy-github-pages.yml`.
- API and auth logic run in Supabase Edge Functions under `https://snedhwkdcpsxmohbzcwi.supabase.co/functions/v1`.
- Database reads and writes run in Supabase Postgres through those functions.
- This branch hardcodes the frontend API base to `https://snedhwkdcpsxmohbzcwi.supabase.co/functions/v1`.
- Set Supabase `ALLOW_ORIGIN` to `https://shaqisback007.github.io/FootballApp` before deploying the backend.
