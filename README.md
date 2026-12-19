# HeritageAR

HeritageAR is a historical-location discovery application: explore the present, discover the past, and view
reconstructed heritage in 3D/AR where real, properly licensed assets exist. The launch dataset covers
**Istanbul and Silivri, Türkiye**.

> **Honest status:** this repository is a working local MVP (API + web app + curated seed data + automated tests).
> It has **not** been deployed to a public server. Several capabilities that depend on external accounts, paid
> resources, media assets or assets we cannot legally ship (AI provider keys, camera feeds, 3D models, email
> delivery, PostgreSQL hosting) are implemented only as documented, gated paths or explicit fallbacks. See
> [Implemented vs. not implemented](#implemented-vs-not-implemented) below and the linked documents.

---

## 1. What is in this repository

| Path | Contents |
| --- | --- |
| `apps/api` | Express 4 + TypeScript REST API, Prisma schema, SQLite migrations, seed script and Vitest test suite |
| `apps/web` | React 19 + Vite 6 + MapLibre GL + `<model-viewer>` single-page application |
| `packages/shared` | Shared TypeScript/Zod contracts: request schemas, enums, DTO types |
| root docs | Architecture, database, API, security, privacy, cameras, AR, AI, deployment, testing, contributing, roadmap |

The web interface is currently English-only. User preferred language (`tr` / `en` / `ar`), assistant answer
language and search normalisation for Turkish characters are supported; the `LocationTranslation` table exists
but the seed data and public API do not yet expose translated location records.

## 2. Quick start (local development)

Requirements: **Node.js 22+** and npm 10+. No Docker is required for the default SQLite development setup.

```bash
# 1. Install all workspaces (root)
npm install

# 2. Environment: copy the example and adjust
copy .env.example .env            # Windows (bash: cp .env.example .env)
# apps/api/.env is read by the API; the minimum is:
#   DATABASE_URL="file:./dev.db"
# Other API settings can live in the repo-root .env.

# 3. Create the database and apply migrations
npm run db:migrate -w @heritage-ar/api      # prisma migrate dev (development)

# 4. Seed the curated Istanbul + Silivri dataset
npm run db:seed

# 5. Run the API (http://localhost:4000) and the web app (http://localhost:5173) in separate terminals
npm run dev:api
npm run dev:web
```

Seed admin account (development only): `admin@heritagear.local` / `change-me-locally` (override with
`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`; change it before any shared deployment).

The Vite dev server proxies `/api` and `/health` to `VITE_API_TARGET` (default `http://localhost:4000`).
The map uses `VITE_MAP_STYLE_URL` (default OpenFreeMap "Liberty"; free, no API key).

## 3. Scripts

Run from the repository root:

| Command | Purpose |
| --- | --- |
| `npm run dev:api` | Start API in watch mode (`tsx watch`) on port 4000 |
| `npm run dev:web` | Start Vite dev server on port 5173 |
| `npm run build` | Type-check and build the web bundle, then compile the API |
| `npm run typecheck` | `tsc --noEmit` for API and web |
| `npm run test` | Run the API Vitest suite against an isolated SQLite test database |
| `npm run db:migrate` | `prisma migrate dev` for the API workspace |
| `npm run db:seed` | Run `apps/api/prisma/seed.ts` |
| `npm run db:generate` | Regenerate the Prisma client |

API workspace extras: `npm run db:deploy -w @heritage-ar/api` (`prisma migrate deploy`, production-style),
`npm run test:watch -w @heritage-ar/api`.

## 4. Implemented vs. not implemented

### Implemented and exercised locally

- **Historical locations**: list, filter, nearby radius search (haversine), bounding-box query, detail view with
  timeline events, claims with sources, present-day info, related locations, historical and current media records,
  and an empty comparison/AR record list.
- **Source-backed facts**: every claim and timeline event carries `verificationStatus` and `confidence`; the UI
  shows explicit badges and never presents unverified/single-source/AI content as verified.
- **Search**: diacritic- and case-insensitive matching across official, alternative and historical names,
  city, country and description, with Levenshtein typo tolerance and matched-field reporting.
- **Map**: MapLibre GL with markers from the published dataset, bbox loading, geolocation ("near me") and an
  explicit error if no style URL is configured.
- **Accounts and sessions**: registration, login, logout, profile update, password change, forgot/reset password
  token flow, account deletion (password-confirmed), scrypt hashing, hashed server-side sessions, httpOnly
  cookie, per-endpoint RBAC and rate limits.
- **Exploration**: bookmarks, quests with server-side step tracking, quizzes with server-side scoring (correct
  answers never sent before submission), achievements, in-app notifications.
- **User submissions**: authenticated contribution form with rights confirmation, held as `PENDING` and never
  published automatically; moderation queue with `APPROVED` / `NEEDS_REVIEW` / `REJECTED` decisions and
  notifications. Approved submissions are still not merged into verified content automatically.
- **Admin area**: stats, audit log, locations (create/update/quarantine/restore), events, claims, sources,
  media records and status, cameras, AR records, quests, submissions queue, user role management. Every
  mutation writes an audit log entry.
- **Camera governance**: no camera sources are seeded and no discovery/scanning exists. Records can be entered
  manually by a `CAMERA_MANAGER`/admin; only a `SUPER_ADMIN`/`ADMIN` can set `AUTHORIZED` and must record notes.
  Public endpoints only return `AUTHORIZED`, active, non-`OFFLINE` cameras within 1.5 km, and show an explicit
  fallback message when none qualify. Offline cameras are never shown as live.
- **Assistant**: retrieval-grounded answer pipeline with a no-network extractive fallback (default). Provider
  adapters (`openai-compatible`, `anthropic`) exist for when `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` are set;
  failures degrade to the extractive fallback. Answers carry citations and uncertainty notes; the AI path is
  marked `mode: "ai"` and must be treated as `AI_GENERATED` content.
- **3D/AR viewer**: `<model-viewer>` component with WebGL capability check, error fallback and AR-capability
  notice. Used only when an `ArExperience` record references a real model URL.
- **Automated checks**: `npm run typecheck`, `npm run build` and `npm run test` (6 test files / 59 tests) pass in
  this environment. Details and actual results are in [TESTING.md](TESTING.md).

### Not implemented, gated, or not verifiable in this environment

- **Production deployment**: no server, domain, TLS, CI pipeline or managed database has been provisioned.
  The PostgreSQL/PostGIS path is documented but was not executed here (see [DEPLOYMENT.md](DEPLOYMENT.md)).
- **Email delivery**: no mail transport is configured. `forgot-password` records a single-use hashed reset token;
  in non-production it is logged so the flow can be exercised locally. In production it would return the same
  generic response without delivering mail until a transport is integrated.
- **Camera feeds**: zero authorized public camera sources are seeded. Live feeds were not verified against real
  publishers, so the camera feature is functionally complete but has no production data. The health check tests
  reachability of the publisher *page*, not the video stream (see [CAMERA_INTEGRATION.md](CAMERA_INTEGRATION.md)).
- **3D reconstructions**: zero AR models/experiences are seeded. No reconstructions were fabricated. The viewer
  is ready for verified, licensed `.glb` (and `.usdz` for iOS Quick Look) assets (see [AR_SYSTEM.md](AR_SYSTEM.md)).
- **Native mobile app / native ARCore/ARKit integration**: not built. AR placement relies on `<model-viewer>`'s
  WebXR/Scene Viewer/Quick Look paths; no GPS-anchored AR overlay is implemented.
- **AI provider calls**: adapters have not been tested against live provider APIs (no keys were available and
  no paid resources were used). The default tested behaviour is the extractive fallback.
- **Media uploads**: not accepted. Media is referenced by external URL with attribution/licence metadata;
  the admin UI creates records and the API accepts media metadata (no file storage).
- **Email verification / OAuth / MFA / account recovery email**: not implemented.
- **PostgreSQL + PostGIS runtime**: schema currently uses Prisma's `sqlite` provider; geo queries use
  haversine and bounding boxes computed in the API (exact for nearby/bbox use cases).
- **Comparison views**: `Comparison` model exists in the schema; no API/UI feature uses it yet.
- **Full content moderation of user-submitted claims into the timeline**: approved submissions do not
  automatically modify location records; a content editor must curate them manually.

## 5. Seed dataset

`npm run db:seed` loads `apps/api/prisma/data/seed-curated.json` (curated textual historical data),
`historical-media-meta.json` (Wikimedia Commons metadata for public-domain historical files),
and `wikidata-raw.json` (raw Wikidata entity extracts used during curation). Current local database after
seeding:

- 18 locations (16 in Istanbul, 2 for Silivri/Selymbria)
- 49 historical events, 55 claims, 44 sources, 25 media records
- 3 quests (11 steps), 2 quizzes (7 questions), 4 achievements
- 1 local admin user, **0 camera sources, 0 AR models**

The dataset is not presented as complete or scholarly. Most claims are `SINGLE_SOURCE`; the
verification badges reflect what the sources support, not a claim of academic review. See
[DATABASE.md](DATABASE.md#seed-data) for provenance.

## 6. Environment variables

See [.env.example](.env.example) for the full annotated list. Secrets (`SESSION_SECRET`, `AI_API_KEY`,
`SEED_ADMIN_PASSWORD`) must never be committed; `.env` files are gitignored.

## 7. Documentation

[DATABASE.md](DATABASE.md) · [API.md](API.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [SECURITY.md](SECURITY.md) ·
[PRIVACY.md](PRIVACY.md) · [CAMERA_INTEGRATION.md](CAMERA_INTEGRATION.md) · [AR_SYSTEM.md](AR_SYSTEM.md) ·
[AI_SYSTEM.md](AI_SYSTEM.md) · [DEPLOYMENT.md](DEPLOYMENT.md) · [TESTING.md](TESTING.md) ·
[CONTRIBUTING.md](CONTRIBUTING.md) · [ROADMAP.md](ROADMAP.md)

## 8. Visual design

Visual design, branding, palette and typography are intentionally left to the product owner. The current web
UI uses minimal neutral, light-mode-only styling with plain semantic HTML and light-bordered components so
functionality can be evaluated without prescribing a visual identity.
