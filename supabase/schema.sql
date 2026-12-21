-- Comeback Queen coach: database setup.
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  first_name text not null default '',
  tier text not null default 'silver' check (tier in ('silver','gold','premium')),
  program_start date not null default current_date,
  active boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists messages_member_time on public.messages (member_id, created_at desc);

-- Lock both tables: only the app's server (service role key) can read or write.
alter table public.members enable row level security;
alter table public.messages enable row level security;

-- Emails are stored lowercase.
create or replace function public.lower_email() returns trigger language plpgsql as $$
begin new.email := lower(trim(new.email)); return new; end $$;
drop trigger if exists members_lower_email on public.members;
create trigger members_lower_email before insert or update on public.members
for each row execute function public.lower_email();

-- Let the app's server key use the tables (newer Supabase projects don't grant this automatically).
grant usage on schema public to service_role;
grant all on table public.members, public.messages to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Self-fitness assessment results (starting test and Week 4 retest), one row per member per kind.
create table if not exists public.fitness_tests (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  kind text not null check (kind in ('start','retest')),
  results jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (member_id, kind)
);
alter table public.fitness_tests enable row level security;
grant all on table public.fitness_tests to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Gold/Premium: notes a member sends to Andrea from the app.
create table if not exists public.andrea_notes (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  content text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.andrea_notes enable row level security;
grant all on table public.andrea_notes to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Andrea's Lifestyle Overview, filled in by each member inside the app.
create table if not exists public.lifestyle_overviews (
  member_id uuid primary key references public.members(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.lifestyle_overviews enable row level security;
grant all on table public.lifestyle_overviews to service_role;

-- Goals: physical, consistency and personal goals each member sets and tracks.
create table if not exists public.goals (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  kind text not null check (kind in ('physical','consistency','personal')),
  title text not null,
  measure text not null default '',
  why text not null default '',
  target_date date,
  status text not null default 'active' check (status in ('active','done','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists goals_member on public.goals(member_id);
create table if not exists public.goal_checkins (
  id bigint generated always as identity primary key,
  goal_id bigint not null references public.goals(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  progress int not null check (progress between 0 and 100),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists goal_checkins_goal on public.goal_checkins(goal_id, created_at desc);
alter table public.goals enable row level security;
alter table public.goal_checkins enable row level security;
grant all on table public.goals, public.goal_checkins to service_role;

-- Gold/Premium: custom program. She asks (request), Andrea edits a draft, then sends it (content).
create table if not exists public.custom_programs (
  member_id uuid primary key references public.members(id) on delete cascade,
  request jsonb not null default '{}'::jsonb,
  draft text not null default '',
  content text not null default '',
  status text not null default 'requested' check (status in ('requested','sent')),
  requested_at timestamptz not null default now(),
  sent_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.custom_programs enable row level security;
grant all on table public.custom_programs to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Gold/Premium: requests for a private session with Andrea.
create table if not exists public.session_requests (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  times text[] not null default '{}',
  when_note text not null default '',
  how text not null default '',
  focus text not null default '',
  status text not null default 'requested' check (status in ('requested','booked','done','cancelled')),
  created_at timestamptz not null default now()
);
alter table public.session_requests enable row level security;
grant all on table public.session_requests to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Automatic "come back to yourself" check-ins when a member has gone quiet.
alter table public.members add column if not exists nudge_emails boolean not null default true;
create table if not exists public.nudges (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  days_away int not null,
  emailed boolean not null default false,
  sent_at timestamptz not null default now()
);
create index if not exists nudges_member on public.nudges(member_id, sent_at desc);
alter table public.nudges enable row level security;
grant all on table public.nudges to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Last names, and Squarespace orders already turned into members (so each order is handled once).
alter table public.members add column if not exists last_name text not null default '';
create table if not exists public.store_orders (
  order_id text primary key,
  order_number text not null default '',
  email text not null,
  tier text,
  result text not null,
  created_at timestamptz not null default now()
);
alter table public.store_orders enable row level security;
grant all on table public.store_orders to service_role;

-- Tiny Habits: each member's habits, and one row per day (habits done, energy, mood, note).
create table if not exists public.habits (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  title text not null,
  detail text not null default '',
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists habits_member on public.habits(member_id);
create table if not exists public.habit_days (
  member_id uuid not null references public.members(id) on delete cascade,
  day date not null,
  done bigint[] not null default '{}',
  energy int check (energy between 1 and 5),
  mood int check (mood between 1 and 5),
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (member_id, day)
);
alter table public.habits enable row level security;
alter table public.habit_days enable row level security;
grant all on table public.habits, public.habit_days to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Habit reminders: phone notifications at the times she picks.
alter table public.habits add column if not exists remind_times text[] not null default '{}';
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  tz text not null default 'America/Toronto',
  created_at timestamptz not null default now()
);
create table if not exists public.reminder_log (
  habit_id bigint not null references public.habits(id) on delete cascade,
  day date not null,
  at text not null,
  sent_at timestamptz not null default now(),
  primary key (habit_id, day, at)
);
-- Server-only settings (e.g. the app's push notification keys, made on first use).
create table if not exists public.app_settings (
  key text primary key,
  value text not null
);
alter table public.push_subscriptions enable row level security;
alter table public.reminder_log enable row level security;
alter table public.app_settings enable row level security;
grant all on table public.push_subscriptions, public.reminder_log, public.app_settings to service_role;

-- Plan my week (Sunday check-in, weekly steps, micro schedule) + Sunday emails
create table if not exists public.weekly_plans (
  member_id uuid not null references public.members(id) on delete cascade,
  week_start date not null,
  feeling int,
  wins text not null default '',
  struggles text not null default '',
  help text not null default '',
  steps jsonb not null default '[]',
  schedule jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  primary key (member_id, week_start)
);
alter table public.weekly_plans enable row level security;
grant all on public.weekly_plans to service_role;
alter table public.members add column if not exists sunday_emails boolean not null default true;

-- Vision board (photos live in the private Storage bucket "vision", created by the app on first upload)
create table if not exists public.vision_items (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  kind text not null check (kind in ('photo', 'words')),
  text text not null default '',
  path text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists vision_items_member on public.vision_items(member_id, sort, id);
alter table public.vision_items enable row level security;
grant all on public.vision_items to service_role;
grant usage, select on all sequences in schema public to service_role;

-- My exercises (each member's own moves; private to her, her coach and Andrea)
create table if not exists public.member_exercises (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  name text not null,
  place text not null default 'home' check (place in ('home','gym')),
  how text not null default '',
  link text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists member_exercises_member on public.member_exercises(member_id);
alter table public.member_exercises enable row level security;
grant all on public.member_exercises to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Workout log: Andrea records each client's session (typed or by voice); the client sees shared ones
create table if not exists public.workout_logs (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  session_date date not null default current_date,
  title text not null default '',
  content text not null default '',
  shared boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workout_logs_member on public.workout_logs(member_id, session_date desc);
alter table public.workout_logs enable row level security;
grant all on public.workout_logs to service_role;
grant usage, select on all sequences in schema public to service_role;
