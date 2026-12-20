-- Run this once in Supabase: SQL Editor > New query > paste > Run
create table if not exists public.app_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.app_data enable row level security;

create policy "read own data"   on public.app_data for select using (auth.uid() = user_id);
create policy "create own data" on public.app_data for insert with check (auth.uid() = user_id);
create policy "update own data" on public.app_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
