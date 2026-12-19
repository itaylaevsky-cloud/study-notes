-- Difficulty 4 = a heavy question kept for jump tests only (the student app's stage quizzes, daily
-- practice and review tests skip it). Only the allowed range changes; no existing row has 4.
alter table study.questions drop constraint if exists questions_difficulty_check;
alter table study.questions add constraint questions_difficulty_check check (difficulty between 1 and 4);
