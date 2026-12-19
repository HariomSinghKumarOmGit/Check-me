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
