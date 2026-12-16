-- Full profile payload for device sync. Indexed columns stay for queries/RLS.

alter table profiles
  add column if not exists profile_json jsonb not null default '{}'::jsonb;

alter table plans
  add column if not exists created_at timestamptz not null default now();
