-- Student app: staff can publish the weekly open question as photos (a scan or a screenshot of the exam)
-- instead of, or next to, a typed text. Up to 3 photos per question, shrunk on the phone like the answers.
-- A question needs a text or at least one photo.

alter table study.open_questions add column if not exists photos int not null default 0 check (photos between 0 and 3);
alter table study.open_questions drop constraint if exists open_questions_body_check;
alter table study.open_questions add constraint open_questions_body_check
  check (char_length(body) <= 4000 and (char_length(body) >= 1 or photos >= 1));

create table if not exists study.open_question_photos (
  question_id bigint not null references study.open_questions (id) on delete cascade,
  n int not null check (n between 0 and 2),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  data bytea not null,
  primary key (question_id, n)
);
alter table study.open_question_photos enable row level security;
grant select, insert, update, delete on study.open_question_photos to service_role;
