# Architecture

## 1. System overview

HeritageAR is an npm-workspaces monorepo with three packages:

```
heritage-ar/
├─ apps/
│  ├─ api/          Express 4 REST API (TypeScript, ESM, run with tsx; compiled with tsc)
│  │  ├─ prisma/    schema.prisma, SQLite migrations, curated seed data + seed.ts
│  │  ├─ src/       app, config, db, routes, modules (business logic), lib, middleware
│  │  └─ tests/     Vitest + Supertest suite against an isolated SQLite test DB
│  └─ web/          React 19 + Vite 6 SPA (TypeScript)
│     └─ src/       pages, components, auth context, typed API client, minimal CSS
└─ packages/
   └─ shared/       Zod request/response schemas, domain constants, DTO types
```

The browser never talks to the database directly. The web SPA calls the API under `/api/v1` (proxied by Vite in
development) and receives DTOs whose shapes are defined once in `packages/shared`.

```
Browser (React SPA)
  │  fetch /api/v1/*  (httpOnly session cookie)
  ▼
Express API
  ├─ helmet, CORS allow-list, JSON body limit 64 kb, compression, cookie-parser
  ├─ attachSession      resolves cookie hash → Session + User → req.user
  ├─ rate limiters      global, auth, assistant, submissions
  ├─ routes/*           HTTP validation (Zod) + auth/RBAC middleware → JSON
  ├─ modules/*/service  business rules, Prisma queries, DTO mapping
  ├─ lib/*              errors, auth (scrypt/tokens), geo, URL safety, audit, mappers
  └─ Prisma Client ──► SQLite (dev/test)   [PostgreSQL path documented in DEPLOYMENT.md]
```

## 2. API design

- **Layering:** `routes/` only handles HTTP (parse, authorize, status codes); `modules/<domain>/service.ts`
  holds business logic and data access via the single Prisma client (`src/db.ts`); `lib/` contains
  cross-cutting helpers. `modules/assistant` additionally separates `retrieval.ts` and `providers/`.
- **Validation:** All request bodies/queries/params are parsed with Zod schemas (shared schemas when both sides
  need them). Validation failures from `parse()` return `400 BAD_REQUEST` with field details. (A raw ZodError
  falls through to `VALIDATION_ERROR`; malformed JSON is not specifically mapped and is treated as an
  unexpected error — see [ROADMAP.md](ROADMAP.md).)
- **Errors:** `AppError(status, code, message, details?)` is the only expected error type. The error
  middleware emits `{ error: { code, message, details? } }`. Unknown errors become a generic `500` without
  internals.
- **Sessions:** Opaque 32-byte random token sent as `heritagear_session` httpOnly cookie. Only its SHA-256 hash
  is stored in `Session.tokenHash`. `attachSession` runs globally; routes that need auth use `requireAuth` /
  `requireRole(...)`.
- **RBAC:** Role lists live in `packages/shared` (`ADMIN_ROLES`, `CONTENT_WRITER_ROLES`,
  `MEDIA_MODERATOR_ROLES`, `CAMERA_MANAGER_ROLES`, `SYSTEM_ADMIN_ROLES`) and are enforced by route middleware.
  See [SECURITY.md](SECURITY.md) for the complete matrix.
- **Audit trail:** Mutating admin/auth actions call `writeAudit()` (`AuditLog` table: actor, action, entity,
  metadata JSON, optional hashed IP). Audit writes never block or break the main request.
- **Rate limiting:** `express-rate-limit` with separate buckets for all API traffic, credential endpoints,
  assistant requests and user submissions. Disabled only when `NODE_ENV=test`.

### Domain modules

| Module | Responsibilities |
| --- | --- |
| `auth` | Register, login, logout, password change, password-reset token lifecycle, account deletion |
| `locations` | Public list/filter/nearby/bbox queries, detail assembly (timeline, claims, media, related, cameras, AR), categories |
| `search` | Normalisation, scoring and typo-tolerant matching over published locations |
| `cameras` | Public nearby-camera query, URL validation, admin health-check of publisher page |
| `exploration` | Bookmarks, quests + progress, quizzes + scoring, achievements, notifications |
| `submissions` | User submission creation/listing and moderator decision workflow |
| `assistant` | Retrieval of cited context, extractive fallback, optional provider adapters |
| `admin` | Content CRUD helpers, quarantine/restore, camera auth workflow, AR records, quests, stats, audit listing, user roles |

## 3. Public visibility rules

A location is publicly visible only when `quarantine = false` (and in practice published seed records are
`VERIFIED`/`SINGLE_SOURCE`). List, search, nearby, bbox, detail, bookmarks, quest targets and admin
"public-facing" aggregates all apply this filter. Media and claims with `verificationStatus = 'REJECTED'` are
excluded from public detail. Admin endpoints can see quarantined records.

A camera is publicly returned only when `active = true`, `authorizationState = 'AUTHORIZED'` and
`lastKnownStatus` is not `OFFLINE`, and only within the nearby radius (1.5 km for location detail).

## 4. Data model overview

~31 Prisma models grouped as:

1. **Geography & history:** `Location`, `LocationTranslation`, `Category`, `LocationCategory`, `Period`,
   `LocationPresentInfo`, `HistoricalEvent`, `Source`, `Claim`, `MediaAsset`, `Comparison`.
2. **AR:** `ArModel`, `ArExperience`.
3. **Cameras:** `CameraSource`, `CameraHealthCheck`.
4. **Identity & governance:** `User`, `Session`, `PasswordResetToken`, `AuditLog`.
5. **Exploration:** `Quest`, `QuestStep`, `UserQuestProgress`, `Quiz`, `QuizQuestion`, `QuizResult`,
   `Achievement`, `UserAchievement`, `Bookmark`.
6. **Community:** `UserSubmission`, `ModerationRecord`, `Notification`.

Full field-level documentation is in [DATABASE.md](DATABASE.md).

## 5. Web application architecture

- **Routing:** React Router (`src/App.tsx`). Public pages: home, search, map, location detail, quests, quizzes,
  assistant, privacy, auth pages. Authenticated: profile, submit. Admin-area roles: `/admin` (the page itself
  renders role-appropriate sections; the API independently enforces every permission).
- **Auth context (`src/auth.tsx`):** loads `GET /api/v1/auth/me` on startup, exposes `user`, `refresh`,
  `logout`. The httpOnly cookie is never read by JavaScript.
- **API client (`src/lib/api.ts`):** one typed function per endpoint, using `credentials: 'include'`, shared DTO
  types and consistent error extraction (`ApiError`).
- **Location page:** tabbed layout (overview, timeline, media, "present", cameras, AR, assistant, sources).
  Shows verification badges, confidence, source links and the honest no-camera / no-AR fallbacks.
- **Map page:** MapLibre GL map with markers loaded from the bbox endpoint, popups, geolocation control, and an
  explicit error notice when `VITE_MAP_STYLE_URL` is missing. OpenStreetMap attribution/copyright is left to
  the style/provider; see [DEPLOYMENT.md](DEPLOYMENT.md).
- **AR:** `ArViewer.tsx` wraps `@google/model-viewer` with WebGL detection and load-error fallback. Only
  database records (`ArExperience`) are shown; the seed ships none.
- **Assistant:** `AssistantPanel.tsx` calls the assistant endpoint; it displays `mode`, provider (if any),
  citations and uncertainty notes so AI-generated text is distinguishable from sourced facts.
- **Styling:** minimal neutral light-mode CSS; no UI framework or brand assets, deliberately.

## 6. Data ingestion and verification

Seed data is curated offline (`prisma/data/*.json`) and loaded by `prisma/seed.ts`. The seed reuses taxonomy,
achievements and the admin account idempotently and recreates locations, quests and quizzes. External research
(Wikidata/Wikimedia) is **not** called at runtime; it was only used to build the curated files. Public media
files are referenced by absolute `upload.wikimedia.org` URLs with creator, licence, source page and attribution
text; the app does not re-host media.

Verification vocabulary (`VERIFIED`, `SINGLE_SOURCE`, `CONFLICTING`, `AI_GENERATED`, `UNVERIFIED`, `REJECTED`)
and confidence (`HIGH`, `MEDIUM`, `LOW`, `UNKNOWN`) are stored on locations, events, claims, media and AR
models. UI badges show them verbatim; nothing is upgraded automatically. AI answers are returned as `mode:
"ai"` and flagged as AI-generated summaries.

## 7. Key architectural decisions and trade-offs

| Decision | Rationale | Trade-off |
| --- | --- | --- |
| SQLite via Prisma for dev/test | Zero external services; tests run fast and deterministically | Production target Postgres/PostGIS requires provider switch; geo queries computed in API, not in SQL |
| Haversine + bounding box in application code | Portable across SQLite and Postgres; simple to test | Not index-accelerated at large scale; fine for the launch dataset |
| Shared Zod/DTO package | One source of truth for API contracts; catches drift at typecheck | Shared package is source-only (no build step) |
| Opaque server-side sessions with hashed tokens | Revocable, no JWT key management, safe cookie handling | Requires DB lookup per authenticated request |
| No camera discovery, admin-only onboarding | Legal/ethical requirement; avoids scraping/SSRF | No automated coverage of public cameras |
| Extractive fallback as default assistant | Works offline, never invents facts, deterministic tests | Answers are quotations/summaries, not fluent generation |
| Camera health check only fetches publisher page | Avoids trying to parse/stream arbitrary video and limits abuse | `AVAILABLE` means the page responded OK, not that video is confirmed live |
| No 3D models seeded | Cannot fabricate reconstructions or ship assets with unclear licences | AR section shows a transparent empty state |
| Admin edits limited to selected fields | Safer than exposing raw Prisma writes | Some fields (e.g. translations, media upload) require direct DB work or future endpoints |

## 8. Extension points

- **New AI provider:** implement `AssistantProvider` in `modules/assistant/providers/index.ts` and map a new
  `AI_PROVIDER` value in `config.ts`.
- **PostgreSQL/PostGIS:** change Prisma datasource provider, regenerate migrations, move DTO enum fields from
  `String` to Prisma enums if desired (they were strings because SQLite lacks enum support in Prisma), and
  optionally replace haversine/bbox queries with PostGIS functions.
- **Email delivery:** implement a mail transport inside `requestPasswordReset()` in `modules/auth/service.ts`;
  the token lifecycle is already in place.
- **Native AR / GPS anchoring:** currently out of scope; `<model-viewer>` is a web component boundary behind
  `ArViewer.tsx`.
- **Media uploads:** would need object storage + malware scanning; the current design intentionally references
  external media only.
