# API Reference

Base path: **`/api/v1`** (default server `http://localhost:4000`). All request and response bodies are JSON
(UTF-8). Errors use one shape:

```json
{ "error": { "code": "BAD_REQUEST", "message": "Invalid request data", "details": { } } }
```

`details` is present for Zod field errors. Documented error codes in the codebase:
`BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `AI_PROVIDER_UNAVAILABLE`,
`AI_PROVIDER_ERROR`, `INTERNAL_ERROR`, plus the raw `VALIDATION_ERROR` variant described in ARCHITECTURE.

Liveness probes: `GET /health` (no `/api/v1` prefix) returns `{ status: "ok", service: "heritage-ar-api" }`.

## 1. Authentication and conventions

- **Session cookie:** `heritagear_session` — httpOnly, SameSite=Lax, `Secure` when configured (default true in
  production). The API responses never contain the raw token. Use a cookie jar (`credentials: 'include'` in the
  browser, `request.agent(app)` in tests).
- **CORS:** only `WEB_ORIGIN` and `CORS_EXTRA_ORIGINS` are allowed (requests without an `Origin` header, such as
  server-to-server and curl, are accepted).
- **Rate limits** (per IP, `429 RATE_LIMITED`): API-wide 300 req/min; auth endpoints 20 req/15 min; assistant
  15 req/min; submissions 10 req/hour. Disabled when `NODE_ENV=test`.
- **Request body limit:** 64 kb.
- **Auth column legend:** `—` public, `User` any authenticated account, `AdminArea` any role in `ADMIN_ROLES`
  (`SUPER_ADMIN`, `ADMIN`, `CONTENT_EDITOR`, `MEDIA_MODERATOR`, `CAMERA_MANAGER`, `READ_ONLY_REVIEWER`).
  Role lists refer to shared constants in `packages/shared/src/index.ts`.
- **Public visibility:** quarantined locations, rejected claims/media, and non-authorized/offline cameras are
  never returned by public endpoints.

## 2. Auth — `/api/v1/auth`

| Method | Path | Auth | Body / query | Success |
| --- | --- | --- | --- | --- |
| POST | `/register` | — | `{ email, password (min 10), displayName?, preferredLanguage? }` | `201 { user }` + cookie |
| POST | `/login` | — | `{ email, password }` | `200 { user }` + cookie |
| POST | `/logout` | optional | — | `204`, clears cookie |
| GET | `/me` | User | — | `200 { user }` |
| PATCH | `/me` | User | `{ displayName?, preferredLanguage? }` | `200 { user }` |
| POST | `/change-password` | User | `{ currentPassword, newPassword (min 10) }` | `204`; other sessions revoked, current kept |
| POST | `/forgot-password` | — | `{ email }` | `202 { message }` (same message for known/unknown email) |
| POST | `/reset-password` | — | `{ token, newPassword }` | `204`; invalid/used/expired token → `400` |
| DELETE | `/account` | User | `{ password }` | `204`; account hard-deleted, cascade as in DATABASE.md |

`user` shape: `{ id, email, role, displayName, preferredLanguage, createdAt }` (never `passwordHash`).
Registration errors: duplicate email `409 CONFLICT`, invalid input `400`. Login failure is always
`401 UNAUTHENTICATED` with the generic message `Invalid email or password`.

Password reset delivery is **not implemented** (no mail transport). See [SECURITY.md](SECURITY.md#password-reset).

## 3. Locations, map and search

### `GET /api/v1/locations` — public

Query: `limit` (1–100, default 20), `offset` (default 0), `category` (a `LOCATION_CATEGORIES` slug), `city`,
`period` (period slug), `country`. Response: `{ items: LocationSummaryDTO[], total }`. Only non-quarantined
locations.

### `GET /api/v1/locations/categories` — public

Response `{ categories: CategoryDTO[] }`.

### `GET /api/v1/locations/nearby` — public

Query: `lat` (−90..90), `lng` (−180..180), `radiusKm` (0.05–200, default 10), `category?`, `limit` (1–50,
default 20). Uses a bounding box prefilter + haversine distance; response `{ items: LocationSummaryDTO[] (with
distanceKm, nearest first), radiusKm }`.

### `GET /api/v1/locations/bbox` — public

Query: `west`, `south`, `east`, `north`, optional `category`, `limit` (1–500). Response `{ items }`. Used by the
map.

### `GET /api/v1/locations/:id` — public

`:id` is the internal id, the **slug**, or a **Wikidata id** (e.g. `Q12506`). Response `LocationDetailDTO`:

`id, slug, officialName, altNames, city, region, country, latitude, longitude, categories,
periodLabel, verificationStatus, hasArExperience, hasAuthorizedCamera, thumbnailUrl, historicalNames,
description, datePrecision, confidence, address, elevationM, constructionDateText, currentCondition,
historicalSignificance, wikidataId, wikipediaUrl, lastVerifiedAt, updatedAt, timeline[], claims[],
historicalMedia[], currentMedia[], cameras { cameras[], searchRadiusKm, message }, arExperiences[],
comparisons[], relatedLocations[], presentInfo`.

- `timeline[]`: events with `title, description, startYear, endYear, datePrecision, confidence,
  verificationStatus, claims[]`; each claim includes its `source` (`title, publisher, url, ...`) or `null`.
- `claims[]`: location-level claims not attached to an event.
- `cameras`: result of the nearby-camera policy (1.5 km); `message` is non-null only when the list is empty.
- Unknown or quarantined id → `404 NOT_FOUND`.

### `GET /api/v1/locations/:id/cameras`, `/timeline`, `/media` — public

Convenience projections of the detail response: `cameras` object; `{ timeline }`; `{ historicalMedia,
currentMedia }`.

### `GET /api/v1/cameras/nearby` — public

Query: `lat`, `lng` required; `radiusKm` (0.05–200, **default 1.5**), `limit` optional. Response
`{ cameras: CameraDTO[], searchRadiusKm, message }`. Filters: `active=true`, `authorizationState='AUTHORIZED'`,
`lastKnownStatus != 'OFFLINE'`, within radius. `message` is an honest empty-state sentence when nothing
qualifies, otherwise `null`. Never returns pending, unauthorized, revoked, inactive or offline records.

`CameraDTO` includes `id, name, publisher, publisherWebsite, category, latitude, longitude, viewerPageUrl,
streamUrl, streamType, embeddable, accessConditions, license, coverage, authorizationState, lastKnownStatus,
lastVerifiedAt, lastCheckedAt, distanceKm`.

### `GET /api/v1/search` — public

Query: `q` (required, 1–120 chars), optional `category`, `period`, `city`, `language`, `limit` (1–50, default 20),
`offset` (max 10000). Response: `{ results: [{ type: "location", id, slug, name, city, country, matchedField,
score }], total, tookMs }` (empty `results` for no match, never an error).

Matching normalises case and Turkish diacritics (`ı→i`, `İ→i`, `ş→s`, `ğ→g`, `ü→u`, `ö→o`, `ç→c`), scores exact,
prefix, word-prefix, substring and Levenshtein-fuzzy matches across official name, alternative names,
historical names, city, country and description, weighted by field. Quarantined locations are excluded.

## 4. Assistant — `/api/v1/assistant`

### `POST /api/v1/assistant/ask` — public (rate-limited)

Body: `{ locationId?, question (2–500 chars), language? (tr|en|ar) }`.

Response `AssistantAnswerDTO`:

```json
{
  "answer": "string",
  "mode": "extractive_fallback",
  "provider": null,
  "locationId": "…or null",
  "citations": [{ "label": "…", "url": "https://…", "sourceName": "…" }],
  "uncertainties": ["…"],
  "language": "en"
}
```

- `mode` is `"extractive_fallback"` when no provider is configured or the provider fails, and `"ai"` when a
  configured provider answered. `provider` is the provider name in `ai` mode, otherwise `null`.
- With no `locationId`, the service tries to resolve a named location from the question; if none is found the
  answer says the database has no matching location, with empty citations.
- `AI_PROVIDER=none` (default) makes **no network calls**. Details: [AI_SYSTEM.md](AI_SYSTEM.md).

## 5. Exploration — `/api/v1`

| Method | Path | Auth | Body | Success |
| --- | --- | --- | --- | --- |
| GET | `/quests` | — (progress if signed in) | — | `200 { quests }` with per-quest `progress` |
| GET | `/quests/:id` | — | — | `200` quest detail |
| POST | `/quests/:id/progress` | User | `{ stepIndex }` | `200 { questId, status, completedSteps, completedAt }` |
| GET | `/quizzes` | — | — | `200 { quizzes }` (no answers) |
| GET | `/quizzes/:id` | — | — | `200` quiz with questions and options only |
| POST | `/quizzes/:id/submit` | optional | `{ answers: number[] }` (length must equal question count) | `200 { quizId, score, total, review[] }` |
| GET | `/achievements` | User | — | `200 { achievements }` with `earned`/`earnedAt` |
| GET | `/notifications` | User | — | `200 { notifications }` |
| POST | `/notifications/:id/read` | User | — | `204` |

Quiz review entries include `questionId`, `correct`, `correctIndex`, `explanation`, and the user's answer.
Anonymous quiz attempts are scored and returned but not stored; signed-in attempts are stored and may award
`quiz-master` for a perfect score on any quiz.

## 6. Bookmarks — `/api/v1/me` (all require `User`)

| Method | Path | Body | Success |
| --- | --- | --- | --- |
| GET | `/bookmarks` | — | `200 { bookmarks: [{ id, createdAt, location }] }` |
| POST | `/bookmarks` | `{ locationId }` | `201 { ok: true }`; duplicate `409`, missing/quarantined location `404` |
| DELETE | `/bookmarks/:locationId` | — | `204` |
| GET | `/quests` | — | `200 { quests }` (same data as `/quests`) |
| GET | `/achievements` | — | `200 { achievements }` (same data as `/achievements`) |

Bookmarking triggers achievement evaluation (`first-bookmark` at 1 bookmark, `explorer-five` at 5) and
notifications.

## 7. Submissions — `/api/v1/submissions`

| Method | Path | Auth | Body | Success |
| --- | --- | --- | --- | --- |
| POST | `/` | User (10/hour) | see below | `201 { submission }` with `status: "PENDING"` |
| GET | `/mine` | User | — | `200 { submissions }` |

Body: `locationId?`, `type` (`LOCATION_CORRECTION`, `HISTORICAL_INFORMATION`, `HISTORICAL_PHOTOGRAPH`,
`HISTORICAL_DOCUMENT`, `SOURCE_REFERENCE`), `title` (3–160), `description` (10–5000), `sourceUrl?` (valid URL
or empty string), `sourceName?`, `rightsConfirmed: true` (literal `true` required).

Pending submissions never appear on public location records. Approval does **not** automatically merge content
into verified records.

## 8. Admin — `/api/v1/admin` (all under `requireAdminArea`)

Every mutation writes an `AuditLog` entry. Role checks below are per the route middleware.

### 8.1 Read-only (any `AdminArea` role)

| Method | Path | Result |
| --- | --- | --- |
| GET | `/stats` | counts for locations, events, claims, cameras, pending submissions, etc. |
| GET | `/audit-logs?limit&offset` | `{ total, logs[] }` (limit 1–200, default 50) |
| GET | `/locations` | all locations including quarantined |
| GET | `/cameras` | all cameras including unauthorized/inactive |
| GET | `/cameras/:id/health` | last 50 `CameraHealthCheck` rows (oldest→newest not guaranteed; ordered newest first) |
| GET | `/submissions?status=` | moderation queue, optionally filtered |
| GET | `/users` | user directory (`SYSTEM_ADMIN_ROLES` only) |

### 8.2 Content (roles as noted)

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| POST | `/locations` | `CONTENT_WRITER_ROLES` | Zod `locationCreateSchema`; unknown category/period → 400 |
| PATCH | `/locations/:id` | `CONTENT_WRITER_ROLES` | restricted assignable fields (name, description, country, region, city, address, coordinates, elevation, dates, condition, significance, verification status/confidence, wikidata/Wikipedia URLs, category/period). 404 if missing |
| POST | `/locations/:id/quarantine` | `SYSTEM_ADMIN_ROLES` | `204`; hides from all public endpoints |
| POST | `/locations/:id/restore` | `SYSTEM_ADMIN_ROLES` | `204` |
| POST | `/locations/:id/events` | `CONTENT_WRITER_ROLES` | event input with optional nested `claims` |
| PATCH | `/events/:id` | `CONTENT_WRITER_ROLES` | |
| DELETE | `/events/:id` | `CONTENT_WRITER_ROLES` | `204` |
| POST | `/locations/:id/claims` | `CONTENT_WRITER_ROLES` | `{ text, sourceId?, verificationStatus?, confidence? }` |
| POST | `/sources` | `CONTENT_WRITER_ROLES` | `{ title, publisher?, url?, publicationDate?, accessDate?, sourceType?, license? }` |
| POST | `/locations/:id/media` | `CONTENT_WRITER_ROLES` or `MEDIA_MODERATOR_ROLES` | creates a media metadata record (no upload) |
| PATCH | `/media/:id/status` | `MEDIA_MODERATOR_ROLES` | changes `verificationStatus` |
| POST | `/models` | `CONTENT_WRITER_ROLES` | registers an `ArModel` referencing a hosted model URL |
| POST | `/locations/:id/ar-experiences` | `CONTENT_WRITER_ROLES` | links an existing model to a location |
| POST | `/quests` | `CONTENT_WRITER_ROLES` | create quest with steps |
| PATCH | `/quests/:id/active` | `CONTENT_WRITER_ROLES` | activate/deactivate |

### 8.3 Cameras

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| POST | `/cameras` | `CAMERA_MANAGER_ROLES` | Create. `authorizationState: 'AUTHORIZED'` is rejected (`400 BAD_REQUEST`): new cameras must start as `PENDING_REVIEW`/`UNAUTHORIZED` etc. URLs must be absolute http(s); unknown location/category → 400. Created with `lastKnownStatus: "NOT_VERIFIED"`. Returns `201 { id, authorizationState }`. |
| PATCH | `/cameras/:id` | `CAMERA_MANAGER_ROLES` | Partial edit incl. `active` |
| DELETE | `/cameras/:id` | `CAMERA_MANAGER_ROLES` | `204`; **retires** the record (`active=false`, `authorizationState='REVOKED'`, `lastKnownStatus='NOT_VERIFIED'`), not a physical delete |
| PATCH | `/cameras/:id/authorization` | `SYSTEM_ADMIN_ROLES` (not camera manager) | `{ authorizationState, notes? }`; `AUTHORIZED` requires non-blank `notes`; updates `lastVerifiedAt`, `verifiedBy`, writes audit. Returns `{ id, authorizationState, lastVerifiedAt }` |
| POST | `/cameras/:id/check` | `CAMERA_MANAGER_ROLES` | Fetches the publisher **viewer page** with timeout (default 8 s), records a `CameraHealthCheck`, updates `lastKnownStatus`/`lastCheckedAt`, returns `{ status, httpStatus, latencyMs, note }` |

URL safety for the health check: only http/https, no credentials in URL, hostname must resolve to public
addresses (private/loopback/link-local blocked). See [CAMERA_INTEGRATION.md](CAMERA_INTEGRATION.md).

### 8.4 Submissions and users

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| POST | `/submissions/:id/moderate` | `MEDIA_MODERATOR_ROLES` | `{ decision: 'APPROVED' \| 'NEEDS_REVIEW' \| 'REJECTED', reviewNotes? }`. Writes `ModerationRecord`, updates submission, notifies the contributor, writes audit `submission.approved` / `submission.needs_review` / `submission.rejected`. Same-status decision → 400. Response: `{ id, status }` |
| PATCH | `/users/:id/role` | `SUPER_ADMIN` only | `{ role }` from shared `ROLES`; `204`; audit `user.role_changed`. Takes effect on the user's next request because the role is read from the database per request |

## 9. Status codes used

`200` OK, `201` Created, `202` Accepted (forgot-password), `204` No Content, `400` validation/business rule,
`401` unauthenticated, `403` forbidden role, `404` not found (including quarantined resources), `409` conflict,
`429` rate-limited, `500` unexpected, `502` AI provider upstream failure (degraded to fallback by the assistant
service instead of surfacing), `503` health check when DB unreachable.

## 10. Example requests

```bash
# List locations
curl "http://localhost:4000/api/v1/locations?city=Istanbul&limit=5"

# Location detail by slug
curl "http://localhost:4000/api/v1/locations/hagia-sophia"

# Typo-tolerant search
curl "http://localhost:4000/api/v1/search?q=ayasofya"

# Login and keep the cookie, then read the session
curl -i -c cookies.txt -H "Content-Type: application/json" \
  -d '{"email":"admin@heritagear.local","password":"change-me-locally"}' \
  http://localhost:4000/api/v1/auth/login
curl -b cookies.txt http://localhost:4000/api/v1/auth/me

# Assistant (fallback mode by default)
curl -H "Content-Type: application/json" \
  -d '{"question":"When was Hagia Sophia built?","language":"en"}' \
  http://localhost:4000/api/v1/assistant/ask

# Register a camera (camera manager), then authorize it (system admin)
curl -b camera-cookies.txt -H "Content-Type: application/json" -d @camera.json \
  http://localhost:4000/api/v1/admin/cameras
curl -b admin-cookies.txt -X PATCH -H "Content-Type: application/json" \
  -d '{"authorizationState":"AUTHORIZED","notes":"Terms checked; public tourism webcam."}' \
  http://localhost:4000/api/v1/admin/cameras/<cameraId>/authorization
```
