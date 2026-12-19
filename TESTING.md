# Testing

This document records the checks that were actually executed in the development environment (Windows 11,
Node.js v22.14.0, npm) and their results. Nothing here is aspirational; items that were not run are called out
explicitly.

## 1. Summary of executed checks

| Check | Command | Result |
| --- | --- | --- |
| TypeScript (API + web) | `npm run typecheck` | **Pass** — no errors in `@heritage-ar/api` or `@heritage-ar/web` |
| Production build | `npm run build` | **Pass** — web `tsc --noEmit` + Vite build succeeded (output in `apps/web/dist`), API `tsc -p tsconfig.build.json` emitted `apps/api/dist` |
| API tests | `npm run test` (`vitest run` in `apps/api`) | **Pass** — 6 test files, **59 tests passed**, 0 failed (duration ≈17 s) |
| Database migrate + seed | `prisma migrate dev` / migrate deploy applied earlier and `npm run db:seed` | **Pass** — 18 locations, 49 events, 55 claims, 44 sources, 25 media, 3 quests/11 steps, 2 quizzes/7 questions, 4 achievements, 1 admin; see below |
| Seed re-run (idempotency) | `npm run db:seed` run repeatedly during development | **Pass** — counts stable; seed deletes/recreates locations/quests/quizzes and upserts taxonomy/achievements/admin |
| HTTP smoke against seeded dev DB | started API, called public endpoints | see §5 |
| Browser/E2E UI test | — | **Not run** — no Playwright/browser harness installed or configured |
| PostgreSQL path | — | **Not run** — no PostgreSQL server available |
| AI provider adapters with real keys | — | **Not run** — no keys, no paid resources used |
| Physical device AR / camera checks | — | **Not run** — no AR-capable device or live authorized camera used |
| Linting | — | **Not configured** — no ESLint/Prettier config exists; typecheck + build serve as static checks |
| Docker build | — | **Not run** — no Dockerfile; Docker unavailable |

## 2. Automated API test suite

Location: `apps/api/tests/`. Runner config: `apps/api/vitest.config.ts`.

- `globalSetup.ts` deletes `apps/api/prisma/test.db` and recreates it with
  `npx prisma db push --force-reset --skip-generate` with `DATABASE_URL=file:./test.db`,
  `NODE_ENV=test`, `LOG_LEVEL=error`. It never touches `prisma/dev.db`.
- `setup.ts` calls `seedFixtures()` (from `fixtures.ts`) before tests: it wipes all tables and inserts synthetic
  users (SUPER_ADMIN, MEDIA_MODERATOR, CAMERA_MANAGER, USER, CONTENT_EDITOR), five published locations plus one
  quarantined record, events/claims/sources, media records, four cameras in distinct states (authorized,
  unauthorized, offline, inactive), a quest, a quiz, achievements and two sources.
- `fileParallelism` is disabled because files share the isolated test database; rate limiting is skipped in
  test mode.

### Test files and coverage

| File | Tests | What it verifies |
| --- | --- | --- |
| `geo-search.test.ts` | 11 | Haversine distance (Hagia Sophia ↔ Galata Tower ≈ 1.5–2.5 km), zero/identical coordinates, rounded km, bounding box containment/exclusion; Turkish diacritic/case normalisation; Levenshtein distance; `/search` finds Hagia Sophia by `ayasofya`, finds Galata Tower with a typo (`galata towr`), matches Silivri by name and historical name `Selymbria`, returns empty results (not an error) for gibberish, never returns quarantined locations, rejects empty query with `400 BAD_REQUEST` |
| `locations-cameras.test.ts` | 15 | List returns only published locations (5, no quarantined), category filter; detail includes timeline, source-linked claims (`SINGLE_SOURCE` preserved), historical vs current media split, related locations, empty AR list, `datePrecision`/`confidence`; Galata detail exposes only the authorized camera (not unauthorized/offline/inactive); Hagia Sophia detail returns no cameras with the fallback message and 1.5 km radius; unknown/quarantined detail → `404 NOT_FOUND`; lookup by Wikidata id `Q12506`; `/nearby` radius filtering and distance ordering, Silivri nearby isolation, invalid coordinates → 400; `/bbox` filtering; `/cameras/nearby` default radius 1.5 km, only authorized+active+non-offline camera returned, honest empty message without claiming a live stream, offline camera excluded even at its exact coordinates; `/api/v1/health` reports `database: "ok"` |
| `auth-rbac.test.ts` | 13 | Registration sets `heritagear_session` cookie with `HttpOnly` and `SameSite=Lax`, response contains no password hash/token field, DB stores only a 64-char hash (not the raw token), `/auth/me` works, duplicate email → `409`, short password/bad email → `400`; invalid password and unknown email both → `401` with the same generic message; login/me/logout flow (logout invalidates session → `401 UNAUTHENTICATED`); missing/forged cookie → 401; profile PATCH updates display name/language; password change rejects wrong current password, changes password, keeps current session, revokes another session, old password fails and new password logs in; forgot-password returns identical `202` for known/unknown email and stores only a hashed token, reset with bad token → `400`; RBAC: unauthenticated access to bookmarks/achievements/notifications/submissions → 401; normal USER receives **403 on all sampled admin endpoints** (stats, locations, cameras, submissions, audit-logs, users, create camera, create source); SUPER_ADMIN can read stats (counts locations/cameras/pending submissions) and users (no `scrypt$` leakage); moderator and camera manager cannot list users; camera manager can read stats but not users; content editor can read stats but **cannot authorize cameras** (403) |
| `assistant.test.ts` | 7 | With no provider configured (`AI_PROVIDER=none`): answer uses retrieved database text (532/537/Justinian etc.), `mode: "extractive_fallback"`, `provider: null`, citations include the Wikipedia source and have labels/source names, `uncertainties` array present; without `locationId` the question text resolves Hagia Sophia and answer mentions 1934 conversion; unrelated question returns `locationId: null`, no citations and the "No matching historical location" message; Turkish and Arabic requests return localized templates/language codes; a matched-location question whose best passages lack inline source tags still returns 1–3 location citations (Wikipedia/UNESCO); question length / unsupported language → 400; provider is null for Galata question (no AI configured) |
| `exploration-submissions.test.ts` | 7 | New user bookmarking five locations: create 201, duplicate 409, unknown/quarantined location 404; achievements `first-bookmark` earned after 1, `explorer-five` only after 5; bookmark list length 5 and excludes quarantined; "Achievement unlocked" notification created and can be marked read (204); removing a bookmark 204 and list decrements. Quests: 2 steps, progress `NOT_STARTED` → `IN_PROGRESS` with completedSteps `[0]`, invalid stepIndex → 400, completing both → `COMPLETED` with completedAt, `quest-finisher` achievement earned and "Quest completed" notification created; anonymous progress POST → 401. Quizzes: quiz payload has no `correctIndex`/`explanation`; wrong answers score 0 with review explanations/correctIndex returned only after submit and no quiz-master; correct answers score 2 and earn `quiz-master`; anonymous submit scores without persistence; wrong answer count → 400; unknown quiz → 404. Submissions: `rightsConfirmed` missing → 400; valid creation 201 `PENDING` and not visible in public location detail; contributor sees it in `/submissions/mine`; another user gets 403 on admin queue and moderation; content editor gets 403 on moderation; MEDIA_MODERATOR sees it with contributor email, moves it `NEEDS_REVIEW` with notes, then `APPROVED`; contributor sees `APPROVED` status and a "Submission approved" notification; audit log contains `submission.created`, `submission.needs_review` and `submission.approved` |
| `admin-cameras.test.ts` | 6 | Camera manager cannot create a camera directly as `AUTHORIZED` (400); bad URL scheme (`ftp://`) → 400; creates `PENDING_REVIEW` camera 201 and it is not publicly visible nearby; camera manager cannot authorize own camera (403); system admin authorization without notes or with blank notes → 400; authorization with notes → 200 with `AUTHORIZED`/`lastVerifiedAt`, camera becomes publicly visible with status `NOT_VERIFIED`; revoking with notes hides it again; content editor cannot delete (403); camera manager delete returns 204, record is retained as inactive/`REVOKED`, second delete of missing id → 404; audit log contains `camera.created`, `camera.authorization.authorized`, `camera.authorization.revoked`, `camera.revoked`; admin health endpoint returns a checks array; invalid latitude/category → 400. Locations admin: content editor PATCH `verificationStatus: UNVERIFIED` reflected publicly; editor cannot quarantine (403); system admin quarantine hides detail (404) and search result; restore makes it public again; audit log contains `location.updated`, `location.quarantined`, `location.restored`; invalid latitude → 400, unknown location → 404. Role changes: SUPER_ADMIN promotes USER to `CONTENT_EDITOR` (204) and that user can then read admin stats; SUPER_ADMIN changes another role (204); audit log contains `user.role_changed` |

Total: 11 + 15 + 13 + 7 + 7 + 6 = **59 tests**, matching Vitest's reported 59 passed. The combined basic
reporter output printed only the last file's per-file line (`geo-search.test.ts (11 tests)`), so per-file counts
above are from counting `it(...)` cases in each file and agree with the total.

## 3. Typecheck and build details

- `npm run typecheck` runs `tsc --noEmit` in `apps/api` and `apps/web`; both completed with exit code 0 after
  the final code changes (including the camera default-radius schema change and test updates).
- `npm run build` ran the web build (`tsc --noEmit && vite build`) and API build (`tsc -p tsconfig.build.json`).
  Vite transformed 177 modules; notable emitted chunks: `index-*.js` (~1.46 MB, gzip ~416 kB), `MapPage-*.js`
  (~1.06 MB, gzip ~287 kB), `AdminPage-*.js` (~16.5 kB); `index.html` 0.55 kB. No build warnings other than the
  chunk-size situation (limit raised to 1500 kB in Vite config).
- Note: `apps/api/dist` is produced, but running it with plain `node` fails because `@heritage-ar/shared` is
  consumed as TypeScript source (verified `ERR_UNKNOWN_FILE_EXTENSION ".ts"`). The API runs via `tsx`
  (`npm run dev:api` / `npm run start -w @heritage-ar/api`). See DEPLOYMENT.md.

## 4. Database checks

- Migrations `20261219053806_init` and `20261219054840_add_password_reset_token` applied to SQLite;
  `prisma migrate deploy` style flow used during development.
- `npm run db:seed` executed against `apps/api/prisma/dev.db`. A direct Prisma count script (not part of the
  repository) returned: user 1, location 18, historicalEvent 49, claim 55, mediaAsset 25, source 44,
  cameraSource 0, arModel 0, arExperience 0, quest 3, questStep 11, quiz 2, quizQuestion 7, achievement 4,
  userSubmission 0, auditLog 0.
- Seeded location query confirmed 18 rows: 16 with city Istanbul and 2 with city Silivri (Silivri, Selymbria);
  verification statuses: 6 `VERIFIED`, 12 `SINGLE_SOURCE`.
- The test database (`prisma/test.db`) is recreated on every test run; `dev.db` was not used by tests.

## 5. Manual HTTP smoke run against the seeded dev database

Performed twice: once with PowerShell `Invoke-RestMethod` against `npm run dev:api`, and a final time with a
small Node script (`fetch`) that started `npm run start -w @heritage-ar/api` (`tsx src/index.ts`) against
`apps/api/prisma/dev.db`, called the endpoints, and terminated the process. Final run output (2026-12-19):

```
health: ok db=ok locations=18 authorizedCameras=0
locations: total=18 returned=18
detail: Hagia Sophia status=VERIFIED timeline=5 locationClaims=0 historicalMedia=1 currentMedia=1 cameras=0
camera fallback: No authorized public camera has been verified within 1.5 km of this location. Historical and present-day photographs are shown instead.
search ayasofya: Hagia Sophia (altNames), Little Hagia Sophia (altNames)
silivri: Silivri alt=Selymbria (ancient name)
nearby galata (5km): galata-tower, spice-bazaar, suleymaniye-mosque, topkapi-palace, grand-bazaar
cameras nearby default radius: 1.5 km, count=0, message=No authorized public camera has been verified within 1.5 km of this location. Historical and present-day photographs are shown instead.
assistant: status=200 mode=extractive_fallback provider=null citations=2 sources=Wikipedia (Wikimedia Foundation) | UNESCO World Heritage Centre
assistant answer (first 160 chars): From the recorded HeritageAR material about Hagia Sophia: Description: Hagia Sophia is a monumental former cathedral in Istanbul, built in the 6th century under
quizzes=2 quests=3
admin/stats without session: status=401 code=UNAUTHENTICATED
```

Observations and caveats:

- All public endpoints answered `200`; the unauthenticated admin call returned `401 UNAUTHENTICATED` as expected.
- Hagia Sophia detail has 5 timeline events and zero *location-level* claims; its claims are attached to timeline
  events (visible as `timeline[].claims`), which is why `locationClaims=0`.
- Cameras: 0 authorized sources exist in the seeded database, so the honest empty message is shown. The default
  camera endpoint radius was fixed to 1.5 km during this work (it previously inherited the 10 km location-search
  default); the smoke run and a test confirm 1.5 km.
- The first smoke question ("When was Hagia Sophia built?") initially returned 0 citations because the
  fallback's best-scoring passage was an untagged description. The fallback was changed to attach up to 3
  location citations when selected passages contain no inline source tags; the final run shows 2 citations and
  a new test covers this (see §2). No re-test of the earlier 0-citation output is needed because it was
  superseded by the final run above.
- The smoke procedure initially left the `tsx watch` process running; it was terminated and the port verified
  closed. A `Get-CimInstance` query used during cleanup hung in this environment and is not part of any check.

No browser automation was available; the SPA production build and typecheck are verified, but DOM rendering,
map tiles and the AR viewer/CSS were not exercised in a real browser by an automated test in this session.

## 6. How to run the checks

```bash
npm run typecheck
npm run test
npm run build
# optional, for schema/seed work on a disposable database:
npm run db:migrate -w @heritage-ar/api
npm run db:seed
```

To run a single test file in watch mode:

```bash
cd apps/api
npx vitest run tests/locations-cameras.test.ts
npx vitest
```

Tests use port-free in-process Supertest requests against `createApp()` — no running server is needed.

## 7. Known testing gaps

- No web component/unit/E2E tests (login UI, map rendering, AR viewer behaviour, admin forms are untested by
  automation).
- No coverage measurement configured.
- No tests for live AI provider calls, real email delivery (not implemented), PostgreSQL/PostGIS, actual camera
  HTTP reachability (tests do not trigger `/check` against the network; only health history shape is checked),
  or rate-limit behaviour (limiter is disabled in test mode).
- No accessibility, performance or load testing.
- No lint/format check in CI (no CI).
- Tests are deterministic but share one SQLite test DB sequentially, so they are not parallel-safe.
