-- Student app, staff tools. Each signed-in phone reports a summary of its progress (stages passed with
-- stars, XP, streak, practice days), never answers; the staff screen shows it. Feedback from students
-- goes to study.feedback, readable only on the staff screen.
create table if not exists study.student_progress (
  email text primary key,
  stages jsonb not null default '{}'::jsonb,
  xp int not null default 0,
  streak int not null default 0,
  last_day date,
  practice_days int not null default 0,
  lessons int not null default 0,
  updated_at timestamptz not null default now()
);
alter table study.student_progress enable row level security;
grant select, insert, update, delete on study.student_progress to service_role;

create table if not exists study.feedback (
  id bigint generated always as identity primary key,
  email text not null,
  name text not null default '',
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read boolean not null default false
);
create index if not exists feedback_email_time on study.feedback (email, created_at);
alter table study.feedback enable row level security;
grant select, insert, update, delete on study.feedback to service_role;
