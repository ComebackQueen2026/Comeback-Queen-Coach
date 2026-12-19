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
