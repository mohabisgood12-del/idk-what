# Roadmap

This roadmap lists known gaps and sensible next steps. It is not a promise of dates or scope; priorities must be
confirmed by the product owner, especially anything involving cost, third-party licences or real-world data.

## Now — before any public pilot

| Item | Why | Notes |
| --- | --- | --- |
| Choose deployment target and provision PostgreSQL/HTTPS | SQLite and local-only runs are not a public service | Follow DEPLOYMENT.md; not yet executed |
| Strong production secrets and staff accounts | Seeded admin uses a known dev password | `SESSION_SECRET`, `SEED_ADMIN_PASSWORD`, role-specific accounts |
| Reverse-proxy security headers, SPA fallback, same-origin `/api` | API Helmet headers do not cover the HTML | Documented in DEPLOYMENT.md; write and test the actual proxy config |
| A minimal web smoke/E2E test | Only typecheck/build + API tests exist | Confirms routes render and connect to the API |
| CI workflow | Checks currently run manually | `npm ci`, typecheck, tests, build, secret/dependency scan |
| Privacy notice adaptation | PRIVACY.md is an engineering draft, not legal text | Operator identity/contact required |

## Next — correctness and hardening

- **Run compiled API with plain Node:** build `packages/shared` to JS (or bundle the API) so `apps/api/dist`
  does not import `.ts` sources; then switch the production start script from `tsx` to `node dist/index.js`.
- **Error handling polish:** map malformed JSON bodies to `400` (currently falls through as unexpected error);
  review remaining raw error paths and add `VALIDATION_ERROR` consistency.
- **Login timing:** verify a dummy scrypt hash for unknown emails to reduce user-enumeration timing signal.
- **CSRF hardening:** add Origin checks or synchroniser tokens for state-changing cookie endpoints.
- **Audit completeness:** write an audit entry on account deletion; consider pagination/filtering in the admin
  audit UI and log retention policy.
- **SSRF hardening for camera checks:** re-validate redirect targets and pin resolved addresses; keep checks
  manual or tightly rate-limited.
- **Account recovery:** integrate a transactional email provider for password-reset delivery and email
  verification; add a delivery abstraction and test with a local capture transport.
- **Shared rate-limit store** if running more than one API instance.
- **Database constraints:** consider native enums/checks on PostgreSQL, unique indexes for bookmarks and user
  achievements, and optional PostGIS queries/indexes.
- **Pagination/limits** review for admin lists and search on larger datasets.
- **Dependency/secret scanning** in CI; produce a security policy with a private reporting contact.

## Content and data

- Expand verified coverage for Istanbul and Silivri with explicit multi-source corroboration; record source
  conflicts honestly.
- Populate `LocationTranslation` records (Turkish and Arabic) and expose them in the API/UI; localise the web
  interface (currently English only).
- Add more public-domain historical/current media pairs and build the **comparison view** (model exists; no API
  or UI feature yet).
- Establish a repeatable curation/import pipeline with provenance notes for Wikidata/Commons metadata; keep
  runtime independent of external APIs.
- Review media hotlinking and licensing; consider proxying/caching only where licences permit.
- Content review workflow: allow moderators to turn an approved submission into a draft source/claim/event that
  a content editor verifies and publishes (approved submissions are currently not merged automatically).

## Cameras

- Identify and verify real public, publisher-authorized camera sources for Istanbul/Silivri (none seeded; no
  live cameras were validated). Follow the checklist in CAMERA_INTEGRATION.md.
- Decide whether any publisher permits embedding; if not, keep link-out only.
- Optional: scheduled checks with conservative frequency and alerting; never label `AVAILABLE` as confirmed
  live video without playback verification.
- Optional: camera admin UI already supports create/authorize/check; improve health history display and filters.

## AR / 3D

- Commission or select evidence-based, appropriately licensed reconstructions (`.glb` + poster; `.usdz` for
  iOS); record full provenance, accuracy and uncertainties.
- Add admin UI for registering models and linking AR experiences (currently API-only).
- Add model asset hosting, glTF validation and size optimisation; define a content review process for
  reconstructions.
- Device QA on Android (Scene Viewer/WebXR) and iOS (Quick Look); document actual capability matrix.
- Later research: QR/image-target triggers, site-aligned placement, optional GPS-anchored experiences with
  explicit accuracy caveats. Native ARCore/ARKit apps are out of scope until justified.

## AI assistant

- Test the `openai-compatible` and `anthropic` adapters against live endpoints in a staging setup with approved
  budget; verify timeout/fallback behaviour and citation replacement.
- Protect paid usage: authentication or tighter global/IP budgets for `/assistant/ask` when a provider is on.
- Build a small evaluation set of grounded questions (including Turkish/Arabic) to measure citation accuracy
  and abstention on unknown questions.
- Consider streaming/conversation history and better entity resolution, while keeping strict database grounding
  and `mode: "ai"` labelling. Add output moderation/validation if needed.

## Gamification and community

- More quests/quizzes tied to verified content with source citations; currently 3 quests, 2 quizzes.
- Verify quest steps independently where feasible (currently client-reported step indices).
- Contributor profiles/leaderboards only with privacy review; anti-abuse measures for submissions beyond the
  rate limit.
- Notification preferences/read-all UI improvements.

## Quality, accessibility, design

- Add web unit/component tests and Playwright smoke flows (map, location, auth, admin).
- Accessibility audit (keyboard navigation, focus states, ARIA for tabs, contrast) once visual design is set.
- Apply the product owner's branding/visual design; current CSS is deliberately minimal and neutral.
- Performance: bundle splitting for MapLibre/model-viewer, image thumbnails, loading states; evaluate map
  provider usage limits.
- Observability: structured logs, uptime checks, error tracking (only with privacy review).
