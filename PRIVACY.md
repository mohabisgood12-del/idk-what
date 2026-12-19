# Privacy

> This is a plain-language engineering description of how the current code handles personal data. It is **not
> legal advice** and is not a GDPR/KVKK compliance programme. A public operator must adapt it to applicable law,
> appoint a contact point and review third-party processors. The in-app `/privacy` page carries a shorter
> summary of the same practices.

## 1. Data we store

| Category | Data | Where / notes |
| --- | --- | --- |
| Account | Email (lower-cased), optional display name, preferred language (`tr`/`en`/`ar`), role, salted scrypt password hash, timestamps | `User` table. Passwords are never stored or logged in plain text. |
| Sessions | SHA-256 hash of session token, expiry, last-used time, optional user-agent string, optional hashed IP | `Session` table. Raw cookie token exists only in the user's browser. |
| Password reset | SHA-256 hash of reset token, expiry, used timestamp | `PasswordResetToken`. No email is currently sent. |
| Activity | Bookmarks, quest progress, quiz answers/scores, achievements, in-app notifications | Linked to the user id; deleted when the account is deleted. |
| Contributions | Submission type, title, description, optional location id, optional source URL/name, moderation status and reviewer notes, moderation history | Visible to the contributor and to moderators. Not shown publicly while pending; approval does not automatically publish. |
| Governance | Audit log rows (actor id, action, entity, small metadata JSON, optional hashed IP, timestamp) | Kept for integrity/accountability. `actorId` becomes null if the account is deleted. |
| Server logs | Request id, method, path, status, duration; warnings/errors | No query strings, bodies, raw IP addresses or cookie values in access logs. Standard process output may still be captured by the hosting platform. |

We do **not** currently collect: uploaded files, payment data, phone numbers, postal addresses, contacts,
advertising identifiers, precise device location stored on the server, or analytics/tracking events.

## 2. Location data

The map's "near me" feature asks the browser for the user's position only after an explicit action. The
coordinates are sent to the API query (`/locations/nearby` or `/cameras/nearby`) to compute distances and are
**not stored** in the database or associated with the account. As with any request, the server/hosting provider
may transiently process the request (including client IP) to serve it.

## 3. Cookies and browser storage

- `heritagear_session`: strictly necessary, first-party, `HttpOnly`, `SameSite=Lax`, `Secure` in production,
  expires after `SESSION_TTL_HOURS` (default 7 days). It only identifies the login session.
- The SPA does not set analytics or marketing cookies and does not use advertising identifiers.
- No consent banner is implemented because no optional tracking cookies exist. If analytics are added later, a
  consent mechanism would be required in applicable jurisdictions.

## 4. Third parties and external requests

The browser makes requests to external hosts when displaying content:

- **Map:** map style, glyphs, sprites and vector tiles are fetched from the provider configured in
  `VITE_MAP_STYLE_URL` (default `https://tiles.openfreemap.org/styles/liberty`, OpenFreeMap, with
  OpenStreetMap data). The provider receives the user's IP address and technical request data. Review the
  provider's privacy/usage terms before production use or self-host the style/tiles.
- **Media and source links:** historical/current images are loaded from external URLs (e.g.
  `upload.wikimedia.org`) and source/attribution links lead to Wikimedia, Wikipedia, UNESCO, official sites and
  Wikidata. Those servers receive normal request data (IP, user agent, referrer depending on policy). Their own
  privacy policies apply.
- **3D/AR assets (when configured):** model URLs are fetched by `<model-viewer>` from the host specified in
  `ArModel.url`. No models are seeded.
- **AI assistant (optional, off by default):** with `AI_PROVIDER=none`, no question leaves the HeritageAR server.
  If an operator configures `openai-compatible` or `anthropic`, the user's question and the retrieved database
  context passages (which describe public historical information) are sent to that provider. Do not enable a
  provider without a data-processing agreement, and inform users that an AI provider receives the question.
- **Camera health checks (admin only):** the server, not the user's browser, performs a `GET` to a publisher's
  public viewer page when an administrator requests a check.
- **Email:** no email provider is configured. Reset links are not delivered.

No analytics, ad networks, session replay or third-party scripts are integrated in the web app.

## 5. Purposes and legal bases (template)

- Account authentication and session management — performance of the service/contract.
- Storing preferences, bookmarks, quiz progress and achievements — service functionality.
- Processing contributions and moderation — service functionality and legitimate interest in maintaining data
  quality.
- Security, rate limiting, audit logging and abuse prevention — legitimate interest in protecting the service.
- Optional AI assistance when enabled by the operator — consent/contract as appropriate for the deployment.

Operators must identify their own legal bases, retention periods and supervisory authority. Users in Türkiye
should be given a KVKK aydınlatma metni; users in the EU/EEA a GDPR privacy notice. This engineering document is
not a substitute.

## 6. Retention

- Sessions: until expiry (default 7 days) or logout/password change; expired sessions are deleted lazily and
  opportunistically per user on login.
- Password reset tokens: expire after 1 hour; single-use; invalidated when used.
- Account and activity: retained until the user deletes the account (or the operator removes it manually).
- **Account deletion:** the profile page calls `DELETE /api/v1/auth/account` with the current password. The
  user row is hard-deleted and database relations cascade (sessions, tokens, bookmarks, submissions and their
  moderation records, quest progress, quiz results, achievements, notifications). Audit logs remain with
  `actorId` set to null. Notes:
  - Backup copies, replicas, logs and any exports are outside this request-time cascade and may persist until
    their own retention cycle expires. Operators must document and honour those cycles.
  - If an account must be preserved for legal reasons, that must be defined by the operator before launch.
- Contributions intentionally submitted for public knowledge may be kept in an anonymised/moderated form if
  the operator's policy says so; the current implementation deletes them with the account.

## 7. User controls

From the profile page a signed-in user can:

- view and update display name and preferred language;
- change password (other sessions are signed out);
- view bookmarks, achievements, notifications and submissions;
- delete the account (password confirmation required).

Access/export requests and corrections are not automated; until an operator tool exists they must be handled
manually by the operator via the admin API/database. There is no self-service data export yet.

## 8. Children

The service is not directed at children and no age assurance is implemented. Do not publish a deployment
targeted at children without an appropriate legal review.

## 9. Security

See [SECURITY.md](SECURITY.md). In short: scrypt password hashing, hashed session/reset tokens, httpOnly
cookies, server-side validation, RBAC, rate limiting and audit logging. No system is perfectly secure; report
issues privately to the deployment operator (contact details must be supplied by the operator before launch —
none are configured in this repository).

## 10. Changes and contact

This document describes the code as of the 0.1.0 MVP. Material changes to data practices should update this
file, the `/privacy` page and, where required, notify users. For a public deployment, add the operator's legal
entity, contact address and any representative information.
