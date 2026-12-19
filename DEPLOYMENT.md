# Deployment

> **Current status:** HeritageAR has only been run and tested locally (Windows 11, Node 22, SQLite). No staging or
> production deployment exists, no cloud resources were provisioned and no paid services were used. This
> document is the deployment plan and records the parts that are verified versus unverified.

## 1. What was actually verified

- `npm install`, `npm run typecheck`, `npm run build` and `npm run test` (6 test files, 59 tests) succeed on the
  development machine.
- `apps/api` runs with `tsx` (`npm run dev:api` / `npm run start -w @heritage-ar/api`) against SQLite.
- `apps/web` builds to static files in `apps/web/dist` with Vite; the dev server proxies to the API.
- Vite build output was produced (see TESTING.md), but serving it from a production reverse proxy was not
  exercised here.

## 2. Artifacts

| Artifact | Location | How produced |
| --- | --- | --- |
| API runtime | `apps/api/src` run via `tsx` | `npm run start -w @heritage-ar/api` (`tsx src/index.ts`) |
| API compiled output | `apps/api/dist` | `npm run build -w @heritage-ar/api` (`tsc -p tsconfig.build.json`) |
| Web static bundle | `apps/web/dist` | `npm run build -w @heritage-ar/web` (`tsc --noEmit && vite build`) |
| Database schema | `apps/api/prisma` | `prisma migrate deploy` / `db push` |
| Seed data | `apps/api/prisma/data` | `npm run db:seed` |

**Important runtime note:** `packages/shared` is consumed as TypeScript source (`main`/`types` point to
`src/index.ts`). The compiled `apps/api/dist` output therefore still imports `.ts` files from the shared package
and is **not directly runnable with plain `node`** (verified: `ERR_UNKNOWN_FILE_EXTENSION ".ts"`). The supported
production process today is the `start` script, which runs the API through `tsx`. To run `node dist/index.js`
you must first compile `packages/shared` to JavaScript (or bundle the API with esbuild/tsup) — a roadmap item.

## 3. Environment variables (production)

Minimum required server-side values:

| Variable | Production guidance |
| --- | --- |
| `NODE_ENV` | `production` (enables secure cookies by default and suppresses dev logs) |
| `SESSION_SECRET` | Random 64-hex/32+ chars, unique per environment; required or the API refuses to start |
| `DATABASE_URL` | Connection string for the production database (PostgreSQL recommended; see below) |
| `WEB_ORIGIN` | Exact HTTPS origin of the web app (e.g. `https://heritage.example.org`) for CORS |
| `CORS_EXTRA_ORIGINS` | Optional comma-separated extra origins |
| `COOKIE_SECURE` | `true` (default in production; keep true behind HTTPS) |
| `AI_PROVIDER` | `none` unless an AI budget and privacy review are approved |
| `AI_API_KEY` / `AI_MODEL` / `AI_BASE_URL` | Only if enabling a provider; keep secret, server-side only |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Change before seeding; do not keep the default password |
| `LOG_LEVEL` | `info` (or `warn`) |

Frontend build-time values (Vite, read from repo-root `.env` at build):

| Variable | Production guidance |
| --- | --- |
| `VITE_MAP_STYLE_URL` | Your chosen MapLibre style. Default OpenFreeMap Liberty is a free public service with usage expectations — review it or self-host a style/tiles for production |
| `VITE_API_TARGET` | Dev proxy only; in production serve the SPA and API under the same origin behind one reverse proxy (or set CORS/WEB_ORIGIN and an API base URL — the client uses relative `/api/v1` paths, so same-origin is simplest) |

Do not place any secret in `VITE_*` variables: they are embedded in the browser bundle.

## 4. Database: SQLite now, PostgreSQL before real production

SQLite is suitable for local development, tests and a single-instance low-traffic demo. For a public,
multi-user, backed-up deployment use PostgreSQL:

1. Provision a PostgreSQL 14+ database (PostGIS optional).
2. In `apps/api/prisma/schema.prisma` change `datasource db { provider = "sqlite" }` to `postgresql` and create a
   fresh migration history for PostgreSQL (`prisma migrate dev` against a dev Postgres; commit migrations).
   Do not reuse the SQLite migrations against Postgres.
3. Set `DATABASE_URL="postgresql://user:pass@host:5432/heritage?schema=public"`.
4. On deploy: `npx prisma migrate deploy` (from `apps/api`), generate client (`prisma generate` happens on install
   or run explicitly), then seed once with a strong `SEED_ADMIN_PASSWORD`.
5. Optional: add PostGIS and replace in-app haversine/bbox filtering with spatial SQL for larger datasets.

**Not executed here:** no PostgreSQL server, Docker or cloud database was available in this environment, so the
PostgreSQL path is documented, not tested. SQLite `dev.db` files are development data only and must never be
shipped as production data.

## 5. Recommended single-host layout (example, not executed)

```
Internet ──HTTPS──► Reverse proxy (Caddy / Nginx / managed LB)
                     ├─ /            → static files from apps/web/dist (SPA fallback to index.html)
                     ├─ /api/*       → http://127.0.0.1:4000 (API)
                     └─ /health      → http://127.0.0.1:4000/health
API process (Node 22 + tsx) :4000, systemd/PM2/supervisor, NODE_ENV=production
PostgreSQL :5432 (managed or local, not publicly exposed)
```

Steps:

```bash
npm ci
npm run build                       # typecheck + web bundle + API compile check
npm run db:deploy -w @heritage-ar/api   # prisma migrate deploy (after configuring PostgreSQL)
npm run db:seed                     # once, with strong admin credentials
npm run start -w @heritage-ar/api   # API process (or process manager equivalent)
# serve apps/web/dist with the reverse proxy; SPA fallback to /index.html for client routes
```

Reverse-proxy requirements:

- Terminate TLS (HTTPS only), redirect HTTP → HTTPS. Cookies are marked `Secure` in production.
- Forward `X-Forwarded-For`/`X-Forwarded-Proto` and ensure exactly **one** trusted proxy hop (API sets
  `trust proxy = 1`; adjust `app.ts` if your chain differs, otherwise rate limits may see the proxy IP).
- Do **not** cache `/api/*` responses with `Set-Cookie`; allow caching of static assets with hashed names.
- The web client calls relative `/api/v1/...` paths, so the SPA must be served on the same origin that proxies
  `/api` and `/health`.

### Security headers for the web host

The API sends Helmet headers, but the **HTML/static response** must be configured at the proxy/CDN:

- `Content-Security-Policy`: at minimum `default-src 'self'`; allow your Vite asset origin; `img-src 'self' data:
  https://upload.wikimedia.org <other media hosts you store>`; `connect-src 'self' https://<map tile/style host>;
  `worker-src 'self' blob:` and `script-src 'self'` (MapLibre may need `blob:`/worker allowances; model-viewer
  may need `https://<model host>` in `connect-src`/`media-src`; test the exact policy). Do not use `unsafe-eval`
  unless you confirm a dependency requires it.
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` (once HTTPS is stable).
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` (or stricter),
  `Permissions-Policy` restricting geolocation to your own origin.
- SPA fallback for routes like `/location/hagia-sophia`, `/map`, `/admin` (serve `index.html` for non-file
  paths). Unknown `/api/*` paths must reach the API or return JSON 404, not the SPA.

No Nginx/Caddy configuration files are committed because no deployment target has been chosen; the above is a
specification, not a tested config.

## 6. Docker and CI

- No `Dockerfile`, `docker-compose.yml` or CI workflow exists in this repository. Docker was not available in
  the development environment. A container image should run the API with Node 22 + `tsx` (or after building the
  shared package), run `prisma migrate deploy` as a release step, and serve the web bundle from a static
  server/CDN.
- A CI pipeline should at minimum run `npm ci`, `npm run typecheck`, `npm run test`, `npm run build`, plus
  dependency and secret scanning. None of these are configured; they were run manually.

## 7. Operations

- **Health checks:** `GET /health` (liveness, no DB) and `GET /api/v1/health` (DB `SELECT 1`, counts, 200/503).
- **Logs:** JSON-ish line logs to stdout/stderr. No external log shipping or metrics are configured.
  Access logs omit query strings, bodies and raw IPs.
- **Backups:** not implemented. Back up the PostgreSQL database regularly (point-in-time recovery if possible)
  and test restores. SQLite demo copies require stopping the API or using SQLite backup APIs.
- **Migrations:** always back up before `prisma migrate deploy`; Prisma migrations are forward-only.
- **Secrets rotation:** rotate `SESSION_SECRET` to invalidate sessions/IP hashes (all users signed out);
  rotate AI keys at the provider. No automated rotation.
- **Rate limiting:** in-memory per API instance. Run a single API instance or move to a shared store
  (e.g. Redis rate-limit store) before horizontal scaling. Also configure basic edge rate limits.
- **Scaling:** API is stateless apart from DB; web bundle is static. Session/DB lookups scale with traffic;
  the current nearby/camera queries load bounded candidate sets (hundreds) and compute distances in memory.

## 8. Cost expectations (no paid service was purchased)

- Local development: free (Node, SQLite, OpenFreeMap style, Prisma open source).
- Hosting: a small VPS/container + managed PostgreSQL is typically a low monthly cost, but pricing depends on
  the provider chosen by the owner — not included here.
- Map tiles: OpenFreeMap's public instance is free with no API key but has usage expectations; high-traffic or
  commercial deployments should review its policy or self-host/use a commercial tile provider (possible cost).
- AI provider: paid per token if enabled; default `none` has zero cost. Do not enable without budget approval.
- Domain, TLS (Let's Encrypt is free), email transport (for future password reset) may add cost or setup.

## 9. Launch checklist

- [ ] Choose host, domain, PostgreSQL provider and approve any costs.
- [ ] Switch Prisma to PostgreSQL and verify migrations on a staging database.
- [ ] Strong `SESSION_SECRET`, strong seeded admin password, create role-specific staff accounts.
- [ ] HTTPS reverse proxy, SPA fallback, CSP/security headers, `/api` and `/health` proxying, single trusted hop.
- [ ] Build web with production `VITE_MAP_STYLE_URL` and review tile provider terms/attribution.
- [ ] Run smoke checks: `/health`, `/api/v1/health`, home, location detail, search, map, login/logout, admin
      role restrictions, assistant fallback, forgot-password response.
- [ ] Decide whether to remain camera-less / AR-less until real authorized data exists.
- [ ] Publish operator identity and privacy contact; adapt PRIVACY.md to applicable law.
- [ ] Set up backups, log retention, monitoring and a restore drill.
- [ ] Add CI and dependency/secret scanning.
- [ ] Only after that, invite real users.
