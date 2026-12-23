-- Student app: the weekly open question is timed (src/lib/openQuestion.ts OPEN_CLOSE_MIN). Buying it makes the
-- student's row right away with status 'started' (created_at = the moment of purchase); sending the answer
-- turns it to 'pending'. A row whose time passed with nothing sent becomes 'expired' and its XP goes back.
-- The unique (question_id, email) keeps it one purchase per question, so an expired one cannot be tried again.

alter table study.open_answers drop constraint if exists open_answers_status_check;
alter table study.open_answers add constraint open_answers_status_check
  check (status in ('started', 'pending', 'graded', 'expired'));
alter table study.open_answers add column if not exists submitted_at timestamptz;
