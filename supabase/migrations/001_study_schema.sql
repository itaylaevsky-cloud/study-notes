-- Study Notes lives in the Recipe Book Supabase project, in its own schema. Never touch public/auth/storage.
create schema if not exists study;

create table if not exists study.rules (
  id int primary key default 1 check (id = 1),
  version int not null,
  content_md text not null,
  updated_at timestamptz not null default now()
);

create table if not exists study.courses (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_he text not null,
  name_en text,
  semester text,
  lecturer text,
  ta text,
  color text,
  created_at timestamptz not null default now()
);

create table if not exists study.sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references study.courses(id) on delete cascade,
  kind text not null check (kind in ('lecture','recitation')),
  number int not null,
  title text not null,
  session_date date,
  summary text,
  transcript_md text,
  source_files text[],
  made_by text not null check (made_by in ('claude','gemini')),
  rules_version int not null,
  created_at timestamptz not null default now(),
  unique (course_id, kind, number)
);

create table if not exists study.concepts (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references study.courses(id) on delete cascade,
  key text not null,
  topic text not null,
  title text not null,
  body_md text not null,
  box_type text not null check (box_type in ('concept','intuition','important','formula','example','proof')),
  source_session uuid references study.sessions(id) on delete set null,
  tag text not null check (tag in ('lecture','recitation')),
  created_at timestamptz not null default now(),
  unique (course_id, key)
);

create table if not exists study.cheat_sheets (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references study.courses(id) on delete cascade,
  version int not null,
  content jsonb not null,
  made_by text not null,
  hand_edited boolean not null default false,
  created_at timestamptz not null default now(),
  unique (course_id, version)
);

create table if not exists study.questions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references study.courses(id) on delete cascade,
  session_id uuid references study.sessions(id) on delete cascade,
  concept_key text,
  kind text not null check (kind in ('mcq','open')),
  in_session_test boolean not null default true,
  difficulty int not null default 2 check (difficulty between 1 and 3),
  question_md text not null,
  options jsonb,
  correct_index int,
  answer_md text,
  explanation_md text,
  created_at timestamptz not null default now(),
  check ((kind = 'mcq' and options is not null and correct_index is not null) or (kind = 'open' and answer_md is not null))
);

create table if not exists study.attempts (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references study.courses(id) on delete cascade,
  test_kind text not null check (test_kind in ('session','review','exam')),
  answers jsonb not null,
  score numeric,
  taken_at timestamptz not null default now()
);

create table if not exists study.concept_scores (
  course_id uuid not null references study.courses(id) on delete cascade,
  concept_key text not null,
  strength numeric not null default 0.5,
  seen int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (course_id, concept_key)
);

alter table study.rules enable row level security;
alter table study.courses enable row level security;
alter table study.sessions enable row level security;
alter table study.concepts enable row level security;
alter table study.cheat_sheets enable row level security;
alter table study.questions enable row level security;
alter table study.attempts enable row level security;
alter table study.concept_scores enable row level security;

create index if not exists sessions_course_idx on study.sessions (course_id);
create index if not exists concepts_course_idx on study.concepts (course_id);
create index if not exists questions_course_idx on study.questions (course_id);
create index if not exists questions_session_idx on study.questions (session_id);
create index if not exists cheat_sheets_course_idx on study.cheat_sheets (course_id);
create index if not exists attempts_course_idx on study.attempts (course_id);
