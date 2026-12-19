-- ============================================================
-- Check me - Supabase Schema
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================

-- 1. Single-user study tracker JSON state (synced across web, app, and GitHub cron)
create table if not exists public.tracker_state (
  id text primary key default 'primary',
  passcode text not null default 'TRACKER-2026',
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Mobile device FCM tokens (for GitHub Actions cron push notifications)
create table if not exists public.fcm_tokens (
  token text primary key,
  platform text not null default 'android',
  passcode text not null default 'TRACKER-2026',
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (optional: tighten policies once you add Supabase Auth)
alter table public.tracker_state enable row level security;
alter table public.fcm_tokens enable row level security;

-- Service role bypasses RLS automatically.
-- These policies allow the mobile app (using anon key) to register its FCM token
-- and read/write its tracker_state document.
drop policy if exists "Allow anon read/write tracker_state" on public.tracker_state;
create policy "Allow anon read/write tracker_state"
  on public.tracker_state
  for all
  using (true)
  with check (true);

drop policy if exists "Allow anon read/write fcm_tokens" on public.fcm_tokens;
create policy "Allow anon read/write fcm_tokens"
  on public.fcm_tokens
  for all
  using (true)
  with check (true);

-- 3. Automated social posts queue & history (X, LinkedIn, YouTube recaps)
create table if not exists public.automation_posts (
  id text primary key,
  date text not null,
  platform text not null,
  preset text not null default 'builder_log',
  content text not null,
  is_evergreen boolean not null default false,
  status text not null default 'scheduled',
  attempts integer not null default 0,
  error_message text,
  external_id text,
  scheduled_for timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Automation error alerts (mirrored to push notifications & To-Do banner)
create table if not exists public.automation_alerts (
  id text primary key,
  platform text not null,
  title text not null,
  message text not null,
  post_id text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. Detected YouTube Live / VOD stream sessions for fast-forwarded recap clips
create table if not exists public.stream_sessions (
  id text primary key,
  video_id text unique,
  title text not null,
  url text,
  started_at timestamptz not null default now(),
  duration_minutes integer not null default 0,
  speed_factor integer not null default 12,
  clip_target_seconds integer not null default 45,
  status text not null default 'detected',
  summary text,
  created_at timestamptz not null default now()
);

alter table public.automation_posts enable row level security;
alter table public.automation_alerts enable row level security;
alter table public.stream_sessions enable row level security;

drop policy if exists "Allow anon read/write automation_posts" on public.automation_posts;
create policy "Allow anon read/write automation_posts"
  on public.automation_posts for all using (true) with check (true);

drop policy if exists "Allow anon read/write automation_alerts" on public.automation_alerts;
create policy "Allow anon read/write automation_alerts"
  on public.automation_alerts for all using (true) with check (true);

drop policy if exists "Allow anon read/write stream_sessions" on public.stream_sessions;
create policy "Allow anon read/write stream_sessions"
  on public.stream_sessions for all using (true) with check (true);
