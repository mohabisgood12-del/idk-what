-- HeritageAR — Supabase (PostgreSQL) schema
-- Run this once in the Supabase SQL editor (or `supabase db push`) before starting the server
-- with SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY configured.
--
-- Security model:
--   * RLS is enabled on every table and NO policies are granted to `anon` or `authenticated`.
--     All privileges are revoked from those roles, so the public API key (anon key) can read
--     and write NOTHING, even if it leaks.
--   * Only the server (holding SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS) can access data.
--     Never ship the service-role key to the browser or the Android app.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Users & authentication
-- ---------------------------------------------------------------------------
create table if not exists public.app_users (
  id                 text primary key,
  email              text not null unique,
  password_hash      text not null,
  display_name       text not null,
  role               text not null default 'USER',
  preferred_language text not null default 'en',
  created_at         timestamptz not null default now(),
  google_sub         text unique,
  avatar_url         text
);

-- Idempotent upgrade for databases created before Google Sign-In was added.
alter table public.app_users add column if not exists google_sub text;
alter table public.app_users add column if not exists avatar_url text;
create unique index if not exists app_users_google_sub_idx on public.app_users (google_sub) where google_sub is not null;

create table if not exists public.app_sessions (
  id           text primary key,
  token_hash   text not null unique,
  user_id      text not null references public.app_users(id) on delete cascade,
  expires_at   bigint not null,
  last_used_at bigint not null,
  user_agent   text,
  ip_hash      text
);
create index if not exists app_sessions_user_idx on public.app_sessions (user_id);
create index if not exists app_sessions_expires_idx on public.app_sessions (expires_at);

create table if not exists public.app_reset_tokens (
  id         text primary key,
  user_id    text not null references public.app_users(id) on delete cascade,
  token_hash text not null unique,
  expires_at bigint not null,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists app_reset_tokens_user_idx on public.app_reset_tokens (user_id);

-- ---------------------------------------------------------------------------
-- Exploration data
-- ---------------------------------------------------------------------------
create table if not exists public.app_bookmarks (
  id          text primary key,
  user_id     text not null references public.app_users(id) on delete cascade,
  location_id text not null,
  created_at  timestamptz not null default now()
);
create index if not exists app_bookmarks_user_idx on public.app_bookmarks (user_id);

create table if not exists public.app_quest_progress (
  key             text primary key,
  user_id         text not null references public.app_users(id) on delete cascade,
  quest_id        text not null,
  status          text not null default 'IN_PROGRESS',
  completed_steps jsonb not null default '[]'::jsonb,
  started_at      timestamptz,
  completed_at    timestamptz
);
create index if not exists app_quest_progress_user_idx on public.app_quest_progress (user_id);

create table if not exists public.app_quiz_results (
  id           text primary key,
  quiz_id      text not null,
  user_id      text not null references public.app_users(id) on delete cascade,
  score        integer not null,
  total        integer not null,
  answers      jsonb not null default '[]'::jsonb,
  completed_at timestamptz not null default now()
);
create index if not exists app_quiz_results_user_idx on public.app_quiz_results (user_id);

create table if not exists public.app_user_achievements (
  user_id        text not null references public.app_users(id) on delete cascade,
  achievement_id text not null,
  earned_at      timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

-- ---------------------------------------------------------------------------
-- Community submissions, notifications, audit trail
-- ---------------------------------------------------------------------------
create table if not exists public.app_submissions (
  id              text primary key,
  user_id         text not null references public.app_users(id) on delete cascade,
  location_id     text,
  type            text not null,
  title           text not null,
  description     text not null,
  source_url      text,
  source_name     text,
  rights_confirmed boolean not null default true,
  status          text not null default 'PENDING',
  reviewer_id     text,
  review_notes    text,
  promoted_to     text,
  created_at      timestamptz not null default now(),
  reviewed_at     timestamptz
);
create index if not exists app_submissions_user_idx on public.app_submissions (user_id);
create index if not exists app_submissions_status_idx on public.app_submissions (status);

create table if not exists public.app_notifications (
  id         text primary key,
  user_id    text not null references public.app_users(id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text not null,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists app_notifications_user_idx on public.app_notifications (user_id, created_at desc);

-- Offline-first Android app progress snapshot, one row per user.
create table if not exists public.app_user_states (
  user_id         text primary key references public.app_users(id) on delete cascade,
  visited_slugs   jsonb not null default '[]'::jsonb,
  completed_steps jsonb not null default '[]'::jsonb,
  quiz_scores     jsonb not null default '{}'::jsonb,
  saved_news_ids  jsonb not null default '[]'::jsonb,
  submissions     jsonb not null default '[]'::jsonb,
  updated_at      timestamptz not null default now()
);

create table if not exists public.app_audit_logs (
  id          text primary key,
  actor_id    text,
  actor_email text,
  action      text not null,
  entity_type text not null,
  entity_id   text not null,
  metadata    jsonb not null default '{}'::jsonb,
  ip_hash     text,
  created_at  timestamptz not null default now()
);
create index if not exists app_audit_logs_created_idx on public.app_audit_logs (created_at desc);
create index if not exists app_audit_logs_action_idx on public.app_audit_logs (action);

-- ---------------------------------------------------------------------------
-- Content snapshot (seeded + curator-edited locations, cameras, AR records)
-- kind is one of: location | camera | ar_model | ar_experience
-- ---------------------------------------------------------------------------
create table if not exists public.app_content (
  kind       text not null,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);

-- ---------------------------------------------------------------------------
-- Lock everything down: RLS on, no anon/authenticated access. Service role only.
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
  tables text[] := array[
    'app_users', 'app_sessions', 'app_reset_tokens', 'app_bookmarks', 'app_quest_progress',
    'app_quiz_results', 'app_user_achievements', 'app_submissions', 'app_notifications',
    'app_audit_logs', 'app_content', 'app_user_states'
  ];
begin
  foreach t in array tables loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

-- Defense-in-depth: a view for the dashboard that never exposes password hashes or token hashes.
create or replace view public.app_users_public as
  select id, email, display_name, role, preferred_language, created_at from public.app_users;
revoke all on public.app_users_public from anon, authenticated;
grant select on public.app_users_public to service_role;
