-- Student app: the weekly open question. Staff publish an exam question (markdown with $$ math); a
-- student pays 1000 XP (shop purchase in the cloud progress record, src/lib/shop.ts) to send one answer,
-- as text and/or up to 3 photos of a handwritten answer. Staff grade it on the staff screen with a score,
-- XP and a short note; the XP is added to the student's cloud progress record.
-- Keyed by the course slug, like study.cloud_progress, so a staging course's rows follow it at release
-- (rename the course column together with the slug).
-- The shop itself (streak revival, open every stage) needs no table: purchases live in cloud_progress.

create table if not exists study.open_questions (
  id bigint generated always as identity primary key,
  course text not null,
  title text not null check (char_length(title) between 1 and 80),
  source text not null default '' check (char_length(source) <= 80),
  body text not null check (char_length(body) between 1 and 4000),
  max_xp int not null default 2000 check (max_xp between 0 and 20000),
  opens_at timestamptz not null default now(),
  closes_at timestamptz,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists open_questions_course on study.open_questions (course, opens_at desc);
alter table study.open_questions enable row level security;
grant select, insert, update, delete on study.open_questions to service_role;
grant usage, select on sequence study.open_questions_id_seq to service_role;

create table if not exists study.open_answers (
  id bigint generated always as identity primary key,
  question_id bigint not null references study.open_questions (id) on delete cascade,
  course text not null,
  email text not null,
  name text not null default '',
  body text not null default '' check (char_length(body) <= 6000),
  photos int not null default 0 check (photos between 0 and 3),
  cost int not null,
  status text not null default 'pending' check (status in ('pending', 'graded')),
  score int check (score between 0 and 100),
  xp int check (xp between 0 and 20000),
  feedback text not null default '' check (char_length(feedback) <= 2000),
  graded_by text,
  graded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (question_id, email)
);
create index if not exists open_answers_email on study.open_answers (email, created_at desc);
alter table study.open_answers enable row level security;
grant select, insert, update, delete on study.open_answers to service_role;
grant usage, select on sequence study.open_answers_id_seq to service_role;

create table if not exists study.open_answer_photos (
  answer_id bigint not null references study.open_answers (id) on delete cascade,
  n int not null check (n between 0 and 2),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  data bytea not null,
  primary key (answer_id, n)
);
alter table study.open_answer_photos enable row level security;
grant select, insert, update, delete on study.open_answer_photos to service_role;
