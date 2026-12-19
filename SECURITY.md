# Security

This document describes the security controls that exist in the code and those that are intentionally deferred.
It is a description of the current MVP, not a certification or penetration-test report. The automated API tests
exercise several of these controls (see [TESTING.md](TESTING.md)); no professional audit has been performed.

## 1. Authentication

- **Passwords:** hashed with Node's built-in `crypto.scrypt` (N=16384, r=8, p=1, 64-byte key, random 16-byte
  salt). Stored format `scrypt$N$r$p$saltHex$hashHex`; verification uses `timingSafeEqual`. No plaintext or
  reversible storage.
- **Password policy:** minimum 10 characters, maximum 200; hashed server-side with Zod validation. No
  composition rules or breach-list check.
- **Registration:** email normalised to lower-case; duplicate email returns `409`. Race conditions are
  prevented by the unique index. Emails are not verified.
- **Login:** same generic `401` message and status for unknown email and wrong password. The password is only
  verified when the account exists, so login timing may differ between unknown and known emails; no dummy-hash
  verification is performed. No account lockout beyond the rate limiter.
- **Sessions:** 32 random bytes (hex, 64 chars) sent as the `heritagear_session` cookie. The database stores
  only SHA-256 of the token. Sessions expire after `SESSION_TTL_HOURS` (default 7 days = 168 h) and are deleted
  lazily. Cookie flags: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `COOKIE_SECURE=true` (default in
  production). `lastUsedAt` is touched at most hourly.
- **Logout** deletes the session row and clears the cookie.
- **Password change** verifies the current password, revokes all other sessions of the user and keeps the
  calling session.
- **Account deletion** requires the current password and hard-deletes the user; related rows cascade (see
  DATABASE.md).

### Password reset

`POST /auth/forgot-password` always returns the same `202` message. For an existing account it creates a
`PasswordResetToken` row storing only the SHA-256 hash, with a one-hour expiry and single-use semantics;
previous unused tokens for the user are invalidated. `POST /auth/reset-password` consumes a valid token, changes
the password and revokes sessions.

**Delivery is not implemented.** No email/SMS provider is configured. In non-production the raw reset link/token
is written to the server log so the flow can be tested locally; production returns the generic response without
delivering anything until a transport is integrated. Because the token is not delivered, this endpoint cannot
currently be used to take over an account remotely — but the token-handling code should be reviewed when email
delivery is added.

## 2. Authorization (RBAC)

Roles are stored on `User.role` (string, constant-typed in `packages/shared`) and read from the database on
every authenticated request by `attachSession`. Route middleware enforces them; the web UI merely hides or shows
sections.

Shared role groups:

- `ADMIN_ROLES` (admin area access / read): `SUPER_ADMIN`, `ADMIN`, `CONTENT_EDITOR`, `MEDIA_MODERATOR`,
  `CAMERA_MANAGER`, `READ_ONLY_REVIEWER`.
- `CONTENT_WRITER_ROLES`: `SUPER_ADMIN`, `ADMIN`, `CONTENT_EDITOR`.
- `MEDIA_MODERATOR_ROLES`: `SUPER_ADMIN`, `ADMIN`, `MEDIA_MODERATOR`.
- `CAMERA_MANAGER_ROLES`: `SUPER_ADMIN`, `ADMIN`, `CAMERA_MANAGER`.
- `SYSTEM_ADMIN_ROLES`: `SUPER_ADMIN`, `ADMIN`.

| Capability | USER | READ_ONLY_REVIEWER | CONTENT_EDITOR | MEDIA_MODERATOR | CAMERA_MANAGER | ADMIN | SUPER_ADMIN |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Own profile, bookmarks, quiz results, notifications, submissions | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| View admin stats, audit log, locations, cameras, camera health, submission queue | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Create/update locations, events, claims, sources, AR models/experiences, quests | — | — | ✓ | — | — | ✓ | ✓ |
| Create media metadata record | — | — | ✓ | ✓ | — | ✓ | ✓ |
| Change media verification status / moderate submissions | — | — | — | ✓ | — | ✓ | ✓ |
| Create/edit/retire/check camera sources | — | — | — | — | ✓ | ✓ | ✓ |
| Set camera authorization state (with notes) | — | — | — | — | — | ✓ | ✓ |
| Quarantine / restore locations | — | — | — | — | — | ✓ | ✓ |
| View user directory | — | — | — | — | — | ✓ | ✓ |
| Change user roles | — | — | — | — | — | — | ✓ |

Important details:

- **Self-authorization is blocked by role separation:** a `CAMERA_MANAGER` (even if also not an admin) cannot
  set `AUTHORIZED`; an `ADMIN`/`SUPER_ADMIN` can, and only with recorded notes. New camera records cannot be
  created as `AUTHORIZED` at all.
- A role change made by a `SUPER_ADMIN` takes effect on the target's next request (no cached claims).
- Tests assert that a normal `USER` receives `403` on every admin endpoint sampled, that a camera manager cannot
  self-authorize, and that a content editor cannot moderate submissions or authorize cameras.

## 3. Input handling and injection resistance

- All bodies, query strings and route params are validated with Zod before reaching the database. Unknown keys
  are stripped by Zod's default object behaviour. Prisma parameterises SQL; no raw SQL is built from input
  except `SELECT 1` in the health check.
- JSON bodies limited to 64 kb; string lengths are bounded per schema.
- Admin location update uses an allow-list of assignable fields (`updateLocation` in `admin/service.ts`);
  unexpected keys are ignored/rejected.
- URL fields in user submissions and admin camera/source/media inputs are validated as URLs (submission
  `sourceUrl` is a Zod `.url()`; camera URLs additionally limited to absolute http/https).
- Search is CPU-bounded by query length limits and a bounded candidate set from the published dataset.

### SSRF protection for camera health checks

`assertSafeExternalUrl()` in `lib/urlSafety.ts`:

1. Parses the URL and requires `http:` or `https:`.
2. Rejects URLs containing embedded credentials.
3. Rejects blocked hostnames (`localhost`, `localhost.localdomain`, `metadata.google.internal`,
   `instance-data`).
4. Resolves the hostname via DNS (`dns.lookup(all: true)`) and rejects the request if **any** resolved address
   is private, loopback, link-local, CGNAT, multicast/reserved or an IPv6 unique-local/link-local address.
   IP literals are checked directly.
5. The fetch uses a timeout (`CAMERA_CHECK_TIMEOUT_MS`, default 8000 ms) and drains/cancels the body.

Residual risk: DNS rebinding between the lookup and `fetch`'s own resolution is not fully eliminated (no
pinning of the resolved IP). Checks are only triggered manually by authorized camera staff on manually entered
records, which limits exposure. See [ROADMAP.md](ROADMAP.md) for hardening.

## 4. API hardening

- `helmet()` default headers on API responses (CSP disabled because the API only returns JSON; the web host must
  set CSP/HSTS/etc., see DEPLOYMENT.md).
- `x-powered-by` disabled; `X-Request-Id` added per request.
- CORS: reflection is disabled; only configured origins receive CORS headers, with credentials enabled.
- Body/rate limits as described in API.md. `trust proxy` is set to `1`; deploy behind exactly one trusted proxy
  for correct client IPs in rate limiting. If exposed directly, adjust this setting.
- Error handler returns generic messages for unknown errors and does not send stack traces to clients.
- Request logs contain method/path/status/duration and an id, not query strings, bodies, raw IPs or cookie
  values. Auth/service logs avoid secrets (password-reset raw token is logged only outside production, by
  design for local testing).
- Hashing of client IP for sessions/audit uses `hashIp()` with the server-side `SESSION_SECRET`.

## 5. Auditing

Security-relevant and content mutations call `writeAudit()`: `auth.register`, `auth.login`, `auth.logout`,
`auth.password_changed`, `auth.password_reset_requested`, `auth.password_reset_completed`,
admin content CRUD (`location.created`, `location.updated`, `location.quarantined`, `location.restored`,
`event.*`, `claim.created`, `source.created`, `media.created`, `media.status_changed`, `model.created`,
`ar_experience.created`, `quest.created`), camera events (`camera.created`, `camera.updated`, `camera.revoked`,
`camera.authorization.<state>`, `camera.checked`), `submission.created`, `submission.<decision>`,
`user.role_changed`. Account deletion is currently **not** given its own audit entry (roadmap item). Audit entries contain actor
id, action, entity type/id, small metadata and optionally hashed IP — never passwords or tokens. Audit logging
failures are logged but do not fail the request. The audit log is an application table without tamper-proofing
or external shipping; a production deployment should restrict DB access and consider shipping logs off-host.

## 6. Secrets and configuration

- Secrets are read from environment files (`.env`, not committed; `.gitignore` excludes `.env`, `.env.*` except
  `.env.example`, and SQLite files). `.env.example` contains no real secrets.
- Production refuses to start if `SESSION_SECRET` is missing or shorter than 32 chars. AI keys are read only
  server-side (`AI_API_KEY`) and are never sent to the browser.
- The seeded admin password is a known development credential; change `SEED_ADMIN_PASSWORD` and the password
  before any shared or public deployment.
- No dependency audit or secret-scanning pipeline is configured in the repository yet.

## 7. AI-specific safety

- Default mode is non-AI, no-network extractive answering (`AI_PROVIDER=none`).
- Provider answers are constrained by a system prompt to the retrieved database context, and the response marks
  `mode: "ai"` with an uncertainty note telling users to verify citations. Prompt injection through database
  text or questions cannot be fully prevented at the model layer; output is treated as `AI_GENERATED` content
  and the UI labels it as such.
- The service falls back to extractive mode if the provider errors, times out or returns empty text.
- See [AI_SYSTEM.md](AI_SYSTEM.md) for limits, and ROADMAP for output validation / moderation ideas.

## 8. Known gaps and non-goals

- No CSRF tokens; protection relies on `SameSite=Lax` cookies, CORS allow-listing and JSON-only request bodies.
  Add synchroniser tokens or Origin checks on state-changing routes before high-assurance deployment.
- No email verification, MFA, OAuth, or breach-password checks.
- No password-reset delivery transport.
- No file uploads, so no upload malware scanning is needed; media is external-link based.
- No automated dependency vulnerability scanning, WAF, DDoS protection, or production monitoring.
- Rate limiting is in-process memory (single instance). Multi-instance deployments need a shared store.
- Quest step completion is reported by the client and recorded server-side without independent verification of
  the user's actual actions (low-stakes gamification).
- Malformed JSON request bodies are not explicitly mapped to `400` (see ROADMAP).
- Health-check DNS rebinding residual risk noted above.
- The app does not host live camera streams; it links to publisher pages. Embedding third-party streams would
  require separate review of publisher terms and CSP `frame-src` policy.
- Third-party media/model URLs mean the app's CSP (when set by the host) must allow those origins; do not
  weaken CSP casually.
