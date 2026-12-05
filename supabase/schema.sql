-- CaseRunner schema. Run in the Supabase SQL editor (or `supabase db push` with this as a migration).
-- All access goes through the Next.js server using the service-role key; RLS is enabled with no
-- policies so the anon key in the browser cannot read case answers or other users' data.

create extension if not exists "pgcrypto";

-- Users are Supabase auth.users. A light profile table for display names:
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.cases (
  id text primary key,
  title text not null,
  client text not null,
  industry text not null,
  summary text not null default '',
  difficulty text not null default 'Medium',
  duration_minutes int not null default 35,
  kind text not null default 'case',
  intro text not null,
  intro_exhibit_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- For databases created before drills existed
alter table public.cases add column if not exists kind text not null default 'case';

create table if not exists public.exhibits (
  id text not null,
  case_id text not null references public.cases (id) on delete cascade,
  position int not null,
  title text not null,
  kind text not null check (kind in ('table', 'bar', 'line', 'text')),
  data jsonb not null default '{}',
  primary key (case_id, id)
);

create table if not exists public.questions (
  id text not null,
  case_id text not null references public.cases (id) on delete cascade,
  position int not null,
  type text not null check (type in ('mcq', 'multi', 'rank', 'select_rank', 'numeric', 'text', 'video')),
  prompt text not null,
  preamble text,
  exhibit_ids text[] not null default '{}',
  expected_minutes numeric not null default 0,
  weight numeric not null default 1,
  config jsonb not null default '{}',   -- options, selectCount, tolerance, unit, prepSeconds, keywords, modelAnswer...
  answer jsonb,                         -- correct answer (never sent to the browser during a test)
  explanation text not null default '',
  primary key (case_id, id)
);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  case_id text not null references public.cases (id) on delete cascade,
  status text not null check (status in ('pending', 'in_progress', 'video', 'completed')),
  created_at timestamptz not null default now(),
  started_at timestamptz,             -- authoritative server start time for the case timer
  case_ended_at timestamptz,
  video_prep_started_at timestamptz,
  recording_started_at timestamptz,
  completed_at timestamptz,
  tour_taken boolean not null default false,
  end_reason text
);
create index if not exists attempts_user_idx on public.attempts (user_id, created_at desc);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  question_id text not null,
  response jsonb not null,
  submitted_at timestamptz not null default now(),
  time_spent_sec numeric not null default 0,
  correct boolean,
  score numeric not null default 0,
  feedback jsonb,
  unique (attempt_id, question_id)      -- every submission is final
);

create table if not exists public.proctor_events (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  type text not null,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists proctor_events_attempt_idx on public.proctor_events (attempt_id);

create table if not exists public.video_recordings (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null unique references public.attempts (id) on delete cascade,
  storage_path text not null,
  mime_type text not null,
  duration_sec numeric not null default 0,
  transcript text,
  feedback jsonb,
  created_at timestamptz not null default now()
);

-- Live-mode attempts and fit stories (one JSON document each)
create table if not exists public.documents (
  kind text not null,
  id text not null,
  user_id text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (kind, id)
);
alter table public.documents enable row level security;

alter table public.profiles enable row level security;
alter table public.cases enable row level security;
alter table public.exhibits enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
alter table public.answers enable row level security;
alter table public.proctor_events enable row level security;
alter table public.video_recordings enable row level security;
