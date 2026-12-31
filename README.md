# Exam Atmos · by DATA TEEM

Uzbek (Latin) university session practice for TATU. Independent practice only. The five catalog subjects are loaded separately from the schema. **No university questions or reviewed source material are included.**

## Run locally

Use Node 24 and npm from the repository root.

```sh
npm ci
npm run dev
```

Open the address printed by Vite (127.0.0.1 port 5173). Use exactly this host for the Origin check. Choose DEMO, then University Session Exam → TATU → AKT sohasi Iqtisodiyot va Menejment → Amaliy matematika. Choose 1–5 questions and a duration in minutes, review, start and submit. Other subjects start empty. Sign out to switch to Demo admin. The local server listens on loopback and proxies /api to port 8788. Never expose this development server publicly.

PGlite runs PostgreSQL locally in ignored .local/ and persists across restarts. To start over, stop the dev server and move that directory to a private backup location. demo.ts supplies synthetic roles and five original square-root examples to this **separate development database only**. The Worker entry never enables the demo routes. Do not copy the demo database to production.

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
npx wrangler deploy --dry-run
```

Alternatively set CHROMIUM to an installed Chromium binary for the browser tests. Playwright starts or reuses the demo server and adds attempts to its local student history. Run with a fresh demo database if you changed the catalog. API tests use fresh in-memory PostgreSQL instances. The OIDC test uses a locally signed token and simulated Google endpoints. No hosted integration is implied.

## Architecture and implementation sequence

1. src/ and index.html implement the responsive React/Vite UI. Hash routes keep direct navigation on one static page. Uzbek copy is in the components. Keep API values independent of translation, use stable IDs for relationships and extract copy before adding a second locale. Math uses inline dollar delimiters with KaTeX trust disabled.
2. db/ contains numbered PostgreSQL migrations. migrate.ts applies each file once in an atomic DO block. Run one migrator at a time. Add new versions instead of editing applied files. The catalog view filters inactive ancestors.
3. api/worker.ts runs Hono with Neon HTTPS transactions for authentication, catalog and history, and request-scoped WebSocket connections for interactive transactions. api/auth.ts handles Google authorization code, state, nonce, PKCE and jose signature and claim checks. DB sessions store only SHA-256 digests of random seven-day tokens. Logout removes the session. SameSite Lax HttpOnly cookies, Secure on HTTPS, exact Origin and JSON checks protect writes. Cloudflare limits API requests per IP. Keep callback query strings, cookies, student data and request bodies out of logs.
4. GET /api/catalog returns the active joined hierarchy, availability and configurable limits. GET /api/history?page=0 returns ten attempts plus one lookahead. POST /api/attempts accepts id (client UUID for safe retry), subject (UUID), total and minutes. Practice defaults are 100 questions maximum, 180 minutes maximum, one point per correct answer, zero otherwise and immediate review. These are provisional product settings.
5. api/exams.ts uses row locks for serialized changes and one-time grading. GET /api/attempts/:id returns the owned snapshot and adds review data only after finalization. PUT /api/attempts/:id/answers/:item takes a one-based selected position or null, flag and increasing seq. POST /api/attempts/:id/submit finalizes. Expired attempts finalize on access or history load. Retry uses in-memory pending changes. Only acknowledged saves survive leaving the page. A conflicting edit in another tab requires refresh.
6. PostgreSQL text arrays and a single checked answer index replace separate option rows. Each item owns its randomized index array, constrained selection, flag, sequence and snapshot of source attribution. Existing version content stays immutable through the API. Sources and catalog entries use reversible deactivation, questions use archiving. New exam formats will need separate grading and rendering logic.
7. tests/ covers PostgreSQL lifecycle, simulated OIDC, settings and Chromium flows. See operations below before any pilot.

## Content review

Use Admin → Manbalar to record a legally authorized source, type and citation or URL. Add a draft manually or paste a JSON array or CSV in Import. Copy the real subject and source UUIDs from Fanlar and Manbalar. Example template with placeholders (never publish this example):

```json
[{"subject":"SUBJECT_UUID","source":"SOURCE_UUID","topic":"DEMO","body":"DEMO · $2+2$","options":["3","4"],"correct":2,"explanation":"DEMO · 2 + 2 = 4","locator":"DEMO","difficulty":"","shuffle":true}]
```

CSV uses the same headers and a JSON array inside a quoted cell, for example `"[""3"",""4""]"`. One-based correct index, 2–8 distinct nonblank options. Optional locator, difficulty and shuffle (default false). Limit 100 rows, 400,000 text characters, 512,000 request bytes. Preview reports row errors. Commit revalidates the entire batch and inserts drafts atomically. Before publication verify rights, relevance, explanation, exactly one factually valid answer, and whether order is safe to shuffle. Automated validation cannot establish factual accuracy. Leave shuffle off for order-dependent answers. Editing creates a draft version and removes the question from new attempts until approved. Deactivating a source excludes its questions. Do not reassign an existing source to different material.

## Schema and deployment checks

- `npm run migrate` installs the schema only. It records schema versions in migrations. It leaves application tables empty on a fresh database.
- Only when catalog loading is authorized, run `npm run seed:catalog` against the intended database. This also applies any pending schema versions. It keeps the original 002.sql marker for previously seeded databases. No demo users or questions are added.
- GitHub Actions runs tests, the frontend build, Worker dry run and Chromium on push and pull request. It has no deployment step and needs no live credentials.
- The Neon MCP key is only for development tooling. The Worker requires its own database URL. After configuring the Worker, GET /api/mode on the configured HTTPS origin should return {"local":false}. HTTP 503 indicates missing settings or a mismatched origin. This check does not validate credentials. Verify the OAuth callback and authenticated catalog separately.

## Hosted setup after owner approval

- Verify free quotas, provider regions, Uzbek personal data obligations, processing agreements and retention policy first. Neon may resume from idle. No paid add-ons or artificial keep-alive. Confirm faculty spelling, logo, grading, timing, target load and approved questions with the owner. Complete privacy and contact details before real use.
- Choose an authorized HTTPS origin with no trailing slash. Register that origin and its exact /api/auth/google/callback URL in a Google Web OAuth client. Request only openid, email and profile. Use a provider address unless domain control is verified.
- Provision a separate Neon database. Use its TLS connection string as DATABASE_URL in a secure shell for `npm run migrate`. Node does not automatically load .env here. Give the runtime role only required access to the application tables and views, with no DDL. For Google and Cloudflare use secure provider secret storage. .env.example lists names only.
- Set Worker secrets DATABASE_URL and GOOGLE_CLIENT_SECRET with `npx wrangler secret put NAME` on the authorized target. Configure GOOGLE_CLIENT_ID and ORIGIN and optional MAX_COUNT, MAX_MINUTES, POINTS as Worker variables. Never prefix secrets with VITE_. Ensure rate-limit namespace 1001 is unique in this account. Build and dry-run first. Only on explicit release approval run `npx wrangler deploy` with wrangler.jsonc (same-origin assets and API). Never deploy local.ts.
- Verify sign-in, logout, returning identity and negative authorization checks in private staging. After verifying the owner's Google subject independently, a database operator can run a parameterized update `UPDATE users SET role='admin' WHERE provider='google' AND sub=$1 RETURNING id` and verify exactly one row. No email-based or public role assignment.
- Run a small pilot only after owner-supplied materials have been reviewed and imported. The admin overview currently loads the whole bank. Paginate it and profile random selection before scaling. IP rate limits may affect shared campuses.

## Operations

Monitor aggregate Worker 429/5xx, latency and CPU, Neon storage, compute and connection usage. Alert before free quotas are reached. Use only redacted metrics. Remove expired sessions regularly with `DELETE FROM sessions WHERE expires <= now()`. For load checks on authorized staging, use synthetic accounts and a separate bank. Replay create → read → one save per question → submit → history with independent cookies and UUIDs. Start at one concurrent session, increase gradually within approved quotas, measure p95, cold start, errors and duplicate grades. Stop on sustained failures or quota warnings.

Before migrations, use a restricted libpq service profile and `pg_dump -Fc -f backup.dump service=exam` outside the checkout on encrypted storage. Test `pg_restore --exit-on-error --no-owner -d service=restore backup.dump` into an empty isolated database. Clear restored sessions, verify migrations, counts and representative scores, then switch the connection only after approval. Rotate backups per retention policy and confirm provider restore windows.

Before public use, publish the owner's verified support channel and privacy notice. For deletion requests verify the authenticated account, revoke sessions, remove items then attempts then the student within a transaction. Resolve reviewer references separately for staff, record completion without sensitive content and apply backup expiry. No real student data should be collected until these processes and legal requirements are approved.

## v2.3 — Personal accounts

Google sign-in remains available. Personal accounts use a unique, case-insensitive login and bcrypt password hashes. Recovery uses a one-time recovery code (store it offline); email-based recovery is not available without a configured mail service. Existing users and exam data are not migrated or replaced. Before deploying, apply `npm run migrate:005` with `MIGRATION_DATABASE_URL` set securely; the migration is idempotent. The Cloudflare `AUTH_LIMIT` binding limits authentication requests.

## Custom domain cutover (examatmos.uz) — staged, no database changes

Do not deploy this prepared change while the domain is pending nameserver verification. Keep the existing workers.dev service and both Google OAuth client origins/callbacks until the new site is tested. No migration, new database, or new OAuth client is needed.

1. Wait for the Cloudflare zone to be Active. Add `examatmos.uz` as a Custom Domain on the existing production Worker and wait for HTTPS. Do not attach a second Worker or change the Neon connection.
2. Verify the existing Google OAuth client contains both `https://exam-atmos.datateem.workers.dev/api/auth/google/callback` and `https://examatmos.uz/api/auth/google/callback`, and both HTTPS JavaScript origins. Do not change the client ID or secret.
3. Before the approved deployment, leave the existing `ORIGIN=https://exam-atmos.datateem.workers.dev`; configure `SECONDARY_ORIGIN=https://examatmos.uz` and `REDIRECT_SECONDARY_HOME=false`. Deployment enables the two exact hosts without weakening Origin/CSRF checks. Cookies remain host-only; users need to sign in again on the new domain, but existing linked accounts, attempts and scores remain in the same database. Keep other origins/preview hosts rejected for API and home navigation.
4. Run `npm test`, `npm run build`, and `npx wrangler deploy --dry-run` before the release. After owner approval deploy, then test HTTPS, `/api/mode` on both hosts, Google sign-in, personal login, logout, protected profile/catalog, admin access and a test exam. Confirm the sitemap and robots URLs serve their actual XML/plain-text files; confirm canonical metadata and sharing preview. These production checks cannot be replaced by local tests.
5. Only after both hosts work, update `ORIGIN=https://examatmos.uz` and `SECONDARY_ORIGIN=https://exam-atmos.datateem.workers.dev` together; enable `REDIRECT_SECONDARY_HOME=true` only after announcing the cutover. The old homepage sends an uncached temporary 302 to the new domain; API and OAuth callback requests remain on their original approved host, so in-flight requests are not redirected. Keep both Google callbacks while the old host remains usable. For a permanent redirect, plan a later release after verifying stability. Rollback: disable the redirect, restore the previous primary/secondary settings, and if necessary deploy the previously verified Worker version. Do not delete users or sessions.
6. Add a Google Search Console Domain property for `examatmos.uz`, verify ownership via its actual TXT record in Cloudflare DNS, then submit `https://examatmos.uz/sitemap.xml`. Search indexing is not instant or guaranteed. The SPA switches language in the browser without distinct URLs; this release intentionally does not create hreflang URLs or pretend private exam/profile pages are public. Add real localized routes later if needed.

## Shared catalog (migration 006)

Create faculty and subject names once under Content management (one name per line, case-insensitive duplicate protection). Assign an existing faculty to each university in Faculty assignments, and assign a subject to an existing university/faculty and exam type in Subject assignments. A subject owns a single shared question bank; the offering IDs remain separate for exam history. Inactive assignments do not remove questions or historical attempts. Active universities without available questions are shown as Coming soon.

Before deployment, back up the production database and run `npm run migrate:006` with the secure `MIGRATION_DATABASE_URL`. Verify university, question, version, approved pool, user, attempt and item counts and existing subject IDs before and after the migration. Then deploy the worker and verify the student catalog and admin linking UI. Do not create sample data in production. The older worker can continue reading existing offerings during migration, but leave new assignments disabled until the upgraded worker is active.
