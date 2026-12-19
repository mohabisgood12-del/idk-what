# Database

## 1. Technology and files

- **ORM:** Prisma 6 (`@prisma/client`, `prisma`).
- **Development / test database:** SQLite.
  - Dev DB: `apps/api/prisma/dev.db`, URL `DATABASE_URL="file:./dev.db"` (resolved relative to
    `apps/api/prisma/schema.prisma`).
  - Test DB: `apps/api/prisma/test.db`, created from the schema before each test run by
    `apps/api/tests/globalSetup.ts` (`prisma db push --force-reset`). The dev DB is never touched by tests.
- **Schema:** `apps/api/prisma/schema.prisma`.
- **Migrations:** `apps/api/prisma/migrations/`
  - `20261219053806_init` — all tables.
  - `20261219054840_add_password_reset_token` — password reset tokens.
  - `migration_lock.toml` — provider `sqlite`.
- **Seed:** `apps/api/prisma/seed.ts` + `apps/api/prisma/data/*.json`.

### Why string columns instead of Prisma enums

SQLite does not support Prisma `enum` blocks. Status/role/type fields are therefore `String` columns whose
allowed values are defined once in `packages/shared/src/index.ts` (Zod enums, TypeScript unions and arrays) and
enforced at the API boundary. When migrating to PostgreSQL these can be converted to native enums, or kept as
strings with check constraints.

### JSON stored in text columns

SQLite has no JSON column type in this Prisma setup. The following fields hold a JSON-encoded value and are
parsed with `lib/json.ts` (`parseJson`, `parseStringArray`):

`Location.altNames`, `Location.historicalNames`, `ArExperience.placementConfig`,
`ArExperience.supportedDevices`, `ArExperience.requiredAssets`, `Comparison.alignment`,
`UserQuestProgress.completedSteps`, `QuizQuestion.options`, `QuizResult.answers`, `AuditLog.metadata`.

## 2. Domain vocabularies (from `@heritage-ar/shared`)

| Concept | Values |
| --- | --- |
| Roles | `USER`, `SUPER_ADMIN`, `ADMIN`, `CONTENT_EDITOR`, `MEDIA_MODERATOR`, `CAMERA_MANAGER`, `READ_ONLY_REVIEWER` |
| Languages | `tr`, `en`, `ar` |
| Verification status | `VERIFIED`, `SINGLE_SOURCE`, `CONFLICTING`, `AI_GENERATED`, `UNVERIFIED`, `REJECTED` |
| Confidence | `HIGH`, `MEDIUM`, `LOW`, `UNKNOWN` |
| Date precision | `EXACT_DAY`, `EXACT_MONTH`, `EXACT_YEAR`, `APPROX_DECADE`, `APPROX_CENTURY`, `UNKNOWN` |
| Camera authorization | `AUTHORIZED`, `PENDING_REVIEW`, `UNAUTHORIZED`, `REVOKED` |
| Camera status | `AVAILABLE`, `TEMPORARILY_UNAVAILABLE`, `OFFLINE`, `RESTRICTED`, `EXTERNAL_ONLY`, `NOT_VERIFIED` |
| Camera stream type | `HLS`, `DASH`, `WEBRTC`, `IFRAME`, `EXTERNAL_LINK` |
| Camera category | `TOURISM_WEBCAM`, `CITY_WEBCAM`, `MUSEUM_WEBCAM`, `HISTORICAL_SITE_WEBCAM`, `PUBLIC_SQUARE_CAMERA`, `PUBLIC_LANDSCAPE_CAMERA`, `PANORAMIC_SYSTEM` |
| Submission status | `PENDING`, `NEEDS_REVIEW`, `APPROVED`, `REJECTED` |
| Submission type | `LOCATION_CORRECTION`, `HISTORICAL_INFORMATION`, `HISTORICAL_PHOTOGRAPH`, `HISTORICAL_DOCUMENT`, `SOURCE_REFERENCE` |
| Quest status | `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED` |
| AR model verification | `VERIFIED`, `PARTIALLY_VERIFIED`, `UNVERIFIED`, `AI_ASSISTED` |
| Media types | `PHOTOGRAPH`, `PAINTING`, `MAP`, `ARCHITECTURAL_DRAWING`, `NEWSPAPER`, `VIDEO`, `AUDIO`, `MODEL_3D`, `PANORAMA`, `MODERN_PHOTOGRAPH` |

Authoritative arrays are in `packages/shared/src/index.ts`; when in doubt use the shared constants rather than
inventing values here.

## 3. Models

### 3.1 Identity, sessions, governance

| Model | Key fields | Notes |
| --- | --- | --- |
| `User` | `id`, `email` (unique), `passwordHash` (scrypt), `displayName`, `role` default `USER`, `preferredLanguage` default `tr`, `deletedAt` | Soft delete via `deletedAt`; email is lower-cased on write. Email is not verified. |
| `Session` | `id`, `tokenHash` (unique, SHA-256 of raw cookie token), `userId`, `expiresAt`, `lastUsedAt`, `userAgent`, `ipHash` | Cascade delete with user. Expired sessions are deleted lazily on access. |
| `PasswordResetToken` | `id`, `userId`, `tokenHash` (unique), `expiresAt`, `usedAt`, `createdAt` | Single-use; raw token only returned over the (not yet implemented) delivery channel. |
| `AuditLog` | `id`, `actorId` (nullable, SetNull on user deletion), `action`, `entityType`, `entityId`, `metadata` JSON, `ipHash`, `createdAt` | Append-only by convention; written by `writeAudit()`. |

### 3.2 Heritage content

| Model | Key fields | Notes |
| --- | --- | --- |
| `Category` | `slug` (unique), `nameEn`, `nameTr`, `nameAr`, `description` | Many-to-many with `Location` through `LocationCategory`; each location also has a primary `categoryId`. |
| `Period` | `slug` (unique), `name`, `nameTr`, `startYear`, `endYear` | Optional link from `Location.periodId`. |
| `Location` | `slug` (unique), `officialName`, `altNames` JSON, `historicalNames` JSON, `description`, `country`, `region`, `city`, `address`, `latitude`, `longitude`, `elevationM`, `categoryId`, `periodId`, construction fields (`constructionStartYear`, `constructionEndYear`, `constructionDateText`, `datePrecision`), `currentCondition`, `historicalSignificance`, `verificationStatus`, `confidence`, `wikidataId`, `wikipediaUrl`, `officialUrl`, `lastVerifiedAt`, `quarantine` default false, `importProvenance` | Central entity. Public visibility is controlled by `quarantine = false`. |
| `LocationTranslation` | `locationId`, `language`, `name`, `description` | Schema support for translated records; not exposed by the current public API. |
| `LocationCategory` | `locationId`, `categoryId` | Composite join table. |
| `LocationPresentInfo` | `locationId` (unique), `presentName`, `accessibility`, `openingHours`, `restorationStatus`, `visitorInfo`, `recentUpdates`, `officialUrl`, `sourceUrl`, `lastUpdatedAt` | "Present" tab data; fields are text and should not be treated as live opening hours. |
| `HistoricalEvent` | `locationId`, `title`, `description`, `startYear`, `endYear`, `datePrecision`, `periodLabel`, `confidence`, `verificationStatus`, `sortOrder` | Timeline entries; a location's timeline is ordered by `startYear`/sort order. |
| `Source` | `title`, `publisher`, `url`, `publicationDate`, `accessDate`, `sourceType` (default `OTHER`), `license` | Referenced by claims and quiz questions. |
| `Claim` | optional `locationId`, optional `eventId`, `text`, optional `sourceId` (SetNull), `verificationStatus`, `confidence` | Attached either to a location directly (general claim) or to an event (timeline claim). |
| `MediaAsset` | `locationId`, optional `eventId`, `type`, `title`, `description`, `url`, `thumbnailUrl`, `externalPageUrl`, `creator`, `sourceName`, `sourceUrl`, `license`, `licenseUrl`, `copyrightStatus`, `historicalDateText`, `historicalStartYear/EndYear`, `datePrecision`, `capturedLat/Lng`, `viewpointNote`, `verificationStatus`, `attributionRequired`, `attributionText` | Assets are external URLs, not uploaded files. Historic photos are separated from `MODERN_PHOTOGRAPH` in the location detail response. |
| `Comparison` | `locationId`, `historicalMediaId`, `currentMediaId`, `viewpointNote`, `alignment` JSON, `confidence`, `approximate` | Present in schema and returned as `comparisons: []`; no editor UI/feature yet. |

### 3.3 Cameras

| Model | Key fields | Notes |
| --- | --- | --- |
| `CameraSource` | optional `locationId`, `name`, `publisher`, `publisherWebsite`, `category`, `latitude`, `longitude`, optional `streamUrl`, `viewerPageUrl`, `streamType`, `embeddable`, `accessConditions`, `license`, `coverage`, `authorizationState` default `PENDING_REVIEW`, `lastKnownStatus` default `NOT_VERIFIED`, `lastCheckedAt`, `lastVerifiedAt`, `verifiedBy`, `verificationNotes`, `active` default true | Only records with `active=true`, `authorizationState='AUTHORIZED'` and `lastKnownStatus != 'OFFLINE'` are ever public. |
| `CameraHealthCheck` | `cameraId`, `checkedAt`, `status`, `httpStatus`, `latencyMs`, `note` | Append-only history from admin-triggered reachability checks. |

### 3.4 AR

| Model | Key fields | Notes |
| --- | --- | --- |
| `ArModel` | `title`, `format` default `GLB`, `url`, `thumbnailUrl`, `fileSizeBytes`, `creator`, `sourceMaterial`, `reconstructionMethod`, `periodLabel`, `architecturalReferences`, `estimatedAccuracy`, `knownUncertainties`, `license`, `licenseUrl`, `version`, `verificationStatus` | Provenance-rich model record. `url` must point to an actual hosted asset. |
| `ArExperience` | `locationId`, `title`, `periodLabel`, `modelId` (Restrict), `anchorType` default `SURFACE`, `placementConfig` JSON, `supportedDevices` JSON, `requiredAssets` JSON, `verificationStatus`, `version`, `active` | Joins a model to a location. Public detail returns experiences where `active` is true (and model not rejected, per service filter). |

### 3.5 Exploration and community

| Model | Key fields | Notes |
| --- | --- | --- |
| `Quest` | `title`, `description`, optional `locationId` (SetNull), `completionCriteria`, `reward`, `difficulty`, `estimatedMinutes`, `active` | |
| `QuestStep` | `questId`, `sortOrder`, `title`, `description`, `actionType`, `targetId` | Client reports `stepIndex`; server validates range and records it (the client is trusted for step completion — see SECURITY/ROADMAP). |
| `UserQuestProgress` | `userId`, `questId`, `status` default `IN_PROGRESS`, `completedSteps` JSON, `startedAt`, `completedAt` | Status becomes `COMPLETED` when all steps are recorded. |
| `Quiz` / `QuizQuestion` | quiz `title`, `description`, optional `locationId`, `active`; question `sortOrder`, `question`, `options` JSON, `correctIndex`, `explanation`, optional `sourceId` | `correctIndex` and `explanation` are never returned before submission. |
| `QuizResult` | `quizId`, `userId`, `score`, `total`, `answers` JSON, `completedAt` | Stored only for authenticated users; anonymous attempts are scored without persistence. |
| `Achievement` / `UserAchievement` | `slug` unique, `title`, `description`, `icon`, `criteria`; join rows with `earnedAt` | Seeded achievements: `first-bookmark`, `explorer-five`, `quest-finisher`, `quiz-master`. Awarded by `evaluateAchievements` after bookmark/quest/quiz actions. |
| `Bookmark` | `userId`, `locationId`, `createdAt` | Unique per user+location (enforced in service). |
| `UserSubmission` | `userId`, optional `locationId`, `type`, `title`, `description`, optional `sourceUrl`, `sourceName`, `rightsConfirmed`, `status` default `PENDING`, `reviewerId`, `reviewNotes`, `reviewedAt` | Never published automatically. |
| `ModerationRecord` | `submissionId`, `reviewerId`, `action`, `notes`, `createdAt` | One row per moderator decision. |
| `Notification` | `userId`, `type`, `title`, `body`, `readAt`, `createdAt` | Created for moderation outcomes, achievements and quest completion. |

## 4. Relationships and deletion behaviour

- Deleting a `User` (exposed as `DELETE /api/v1/auth/account` after password confirmation) hard-deletes the
  row and cascades to sessions, reset tokens, bookmarks, submissions (and their moderation records), progress,
  quiz results, achievements and notifications; audit logs keep `actorId = null` (`SetNull`). Backups are
  outside this cascade — see [PRIVACY.md](PRIVACY.md).
- Deleting a `Location` cascades to its translations, present info, events, claims, media, cameras (SetNull),
  AR experiences, comparisons, quest/quizzes (SetNull).
- Deleting a `Source` sets `Claim.sourceId` to null (the claim survives without a source and should be treated
  as unsupported).
- `ArExperience.modelId` uses `Restrict` so a model referenced by an experience cannot be deleted directly.
- `CameraSource` deletion through the API is a **retirement** (sets `active=false`, `authorizationState=REVOKED`,
  `lastKnownStatus=NOT_VERIFIED`) so audit history and health checks survive.

## 5. Indexes and integrity

- Unique: `User.email`, `Session.tokenHash`, `PasswordResetToken.tokenHash`, `Category.slug`, `Period.slug`,
  `Location.slug`, `Achievement.slug`, `LocationPresentInfo.locationId`, and composite primary keys on join
  tables.
- Prisma relations enforce foreign keys in SQLite (`PRAGMA foreign_keys` via Prisma).
- Application-level uniqueness: bookmark per `(userId, locationId)`; achievement per `(userId, achievementId)`.
- No database-level full-text search; search operates over loaded candidate rows (fine for the launch dataset,
  see ROADMAP for PostgreSQL `pg_trgm`/tsvector).

## 6. Seed data

Command: `npm run db:seed` (runs `tsx prisma/seed.ts`; reads `DATABASE_URL` from `.env`/environment).

Seed inputs:

| File | Role |
| --- | --- |
| `prisma/data/seed-curated.json` | Curated locations, events, claims, sources, media references, quests, quizzes. |
| `prisma/data/historical-media-meta.json` | Wikimedia Commons metadata (creator, licence, source page, attribution) for 7 public-domain historical files. |
| `prisma/data/wikidata-raw.json` | Raw Wikidata extracts retained for provenance/audit of coordinates and identifiers; not loaded directly. |

Actual counts after seeding the local SQLite database (verified by querying `dev.db`):

| Table | Rows |
| --- | --- |
| `Location` | 18 |
| `HistoricalEvent` | 49 |
| `Claim` | 55 |
| `Source` | 44 |
| `MediaAsset` | 25 |
| `Quest` / `QuestStep` | 3 / 11 |
| `Quiz` / `QuizQuestion` | 2 / 7 |
| `Achievement` | 4 |
| `User` | 1 (local admin) |
| `CameraSource`, `ArModel`, `ArExperience` | 0 |

Locations (16 in Istanbul, 2 in Silivri):

- Istanbul: Hagia Sophia, Sultan Ahmed Mosque, Süleymaniye Mosque, Topkapı Palace, Basilica Cistern, Chora
  Church, Galata Tower, Grand Bazaar, Spice Bazaar, Dolmabahçe Palace, Maiden's Tower, Little Hagia Sophia,
  Pammakaristos Church, Walls of Constantinople, Column of Constantine, Aqueduct of Valens.
- Silivri: Silivri, Selymbria.

Verification distribution: most records are `SINGLE_SOURCE`; a small number (e.g. Hagia Sophia, Sultan Ahmed
Mosque, Süleymaniye Mosque, Topkapı Palace, Chora Church, Walls of Constantinople) are marked `VERIFIED` based
on the cited sources. Verification labels describe source support, not independent academic peer review.

### Data provenance and licensing cautions

- Factual data was compiled from public references (Wikipedia, Wikidata, UNESCO and similar public
  sources). Each claim links to a `Source` row; the seed preserves per-claim status and source URLs.
- Historical media are **not** copied into the repository or re-hosted. Only metadata and links to Wikimedia
  Commons are stored. Each record carries creator, licence, source page and attribution text; `PUBLIC_DOMAIN`
  files with attribution requirements remain credited. Review Commons licence terms before redistribution or
  commercial use.
- Wikidata/Wikipedia text is used factually and paraphrased; the repository does not include bulk copied
  Wikipedia articles. If you extend the seed, follow the licences and record sources.

### Resetting and re-seeding

```bash
npm run db:reset -w @heritage-ar/api   # prisma migrate reset --force (drops & recreates dev DB, runs seed)
npm run db:seed                        # idempotent re-seed
```

`seed.ts` upserts taxonomy, achievements and the admin user; it deletes and recreates locations, quests and
quizzes. Do not run it against a database with user-created content unless you accept that loss.

## 7. PostgreSQL / PostGIS path

The schema is structured to move to PostgreSQL with modest changes:

1. Set `provider = "postgresql"` in `schema.prisma` and point `DATABASE_URL` at the server.
2. Regenerate migrations (`prisma migrate dev` in development; commit and use `prisma migrate deploy` in
   deployment). JSON-in-text columns can become `Json`/`Jsonb`.
3. Optionally add PostGIS (`geometry(Point, 4326)`) and replace `boundingBox`/`haversineKm` filtering with
   `ST_DWithin`/`ST_Distance`; add GIN/GiST indexes for scale.
4. Optionally adopt native enums or `CHECK` constraints for status columns.

This path has **not** been executed or tested in this environment (no PostgreSQL server available); it is a
documented migration plan, not a verified configuration.
