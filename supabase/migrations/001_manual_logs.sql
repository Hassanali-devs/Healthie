-- Draft only. Not applied to a hosted database.
-- Imported health samples are intentionally absent. They stay on device.

create table if not exists profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  goal text,
  unit_system text not null default 'metric',
  onboarding_complete boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists plans (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  version integer not null,
  status text not null,
  rationale text not null,
  schedule_json jsonb not null,
  accepted_at timestamptz
);

alter table profiles enable row level security;
alter table plans enable row level security;

create policy "own profile" on profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own plans" on plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
