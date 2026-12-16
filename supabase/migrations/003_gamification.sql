-- FLEX gamification cloud mirror. Local SQLite remains the offline source of truth;
-- these tables sync when Supabase Auth is configured. RLS scopes every row to auth.uid().

create table if not exists achievement_unlocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  definition_id text not null,
  earned_at timestamptz not null,
  rule_version integer not null default 1,
  qualifying_event_ids jsonb not null default '[]'::jsonb,
  celebrated boolean not null default false,
  primary key (user_id, definition_id)
);

create table if not exists achievement_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  definition_id text not null,
  current numeric not null default 0,
  target numeric not null,
  evaluated_at timestamptz not null default now(),
  primary key (user_id, definition_id)
);

create table if not exists challenge_enrollments (
  user_id uuid not null references auth.users (id) on delete cascade,
  challenge_id text not null,
  started_at timestamptz not null,
  paused_at timestamptz,
  state text not null,
  progress numeric not null default 0,
  completed_at timestamptz,
  primary key (user_id, challenge_id)
);

create table if not exists streak_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_qualifying_date date,
  paused boolean not null default false,
  xp integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table achievement_unlocks enable row level security;
alter table achievement_progress enable row level security;
alter table challenge_enrollments enable row level security;
alter table streak_state enable row level security;

create policy "own achievement unlocks" on achievement_unlocks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own achievement progress" on achievement_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own challenge enrollments" on challenge_enrollments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own streak state" on streak_state
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
