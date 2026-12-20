# Supabase persistence setup

HeritageAR keeps a fast in-memory store and mirrors every change to Supabase Postgres.

## 1. Create the project and schema

1. Create a Supabase project (or reuse an existing one; see note below about deleting other bases).
2. Open **SQL Editor** and run `migrations/0001_heritagear_init.sql`.
   - Alternatively with the Supabase CLI: `supabase db push`.
3. In **Project Settings → API**, copy:
   - `Project URL` → `SUPABASE_URL`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY`

Put both in `.env` (server-side only — never commit `.env`, never put the service-role key in `VITE_*` variables or the Android app).

## 2. Security model

- Row Level Security is enabled and **forced** on every `app_*` table.
- `anon` and `authenticated` roles have all privileges revoked, so the public anon key can read/write nothing even if leaked.
- Only the server (service-role key, bypasses RLS) accesses the tables.
- Passwords are stored only as scrypt hashes from `server/lib/security.ts`; session/reset tokens only as SHA-256 hashes.
- `public.app_users_public` view exposes non-sensitive columns for dashboard use.

## 3. How syncing works

- On startup the server loads all tables into memory (`server/db/persistence.ts`) and takes a diff baseline.
- Any successful mutating API request schedules a debounced diff-sync (150 ms) that upserts changed rows and deletes removed rows.
- A 30 s periodic sync is a safety net (captures failed-login audit entries etc.).
- On `SIGTERM`/`SIGINT` the server flushes pending writes before exiting.
- If Supabase is unreachable at startup or during a sync, the app keeps serving from memory and logs the error; the next sync retries.

## 4. Deleting other Supabase databases

Deleting a Supabase project is destructive and cannot be undone from here (no Supabase credentials/CLI are configured on this machine). Do it in the Supabase dashboard:
**Project Settings → General → Delete project** (type the project name to confirm). Only then create/point to the new project and run the migration above.

## 5. Multi-instance note

The in-memory store is authoritative during runtime; diff-sync assumes a single writer process. If you later run multiple instances, switch the store itself to Supabase queries (or use a single instance behind a proxy) to avoid last-writer-wins conflicts.
