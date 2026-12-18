-- Cloud mirror of on-device diet_plans (plan sync only; meal diary stays local).

create table if not exists diet_plans (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  version integer not null,
  status text not null,
  rationale text not null,
  week_key text not null,
  schedule_json jsonb not null,
  targets_snapshot_json jsonb,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create index if not exists idx_diet_plans_user_status on diet_plans (user_id, status);

alter table diet_plans enable row level security;

create policy "own diet plans" on diet_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
