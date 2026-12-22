-- Undoes release_next_course.sql (student database): the old course is live again and the new one goes
-- back to staging. Progress students made meanwhile is kept: stages the old map does not have are
-- ignored by it and count again after the next release. Turn the shop off too (SHOP_COURSES=none).
do $$
declare
  v_old uuid := (select id from study.courses where slug = 'harmonic-analysis-archive-2');
  v_new uuid := (select id from study.courses where slug = 'harmonic-analysis');
begin
  if v_old is null or v_new is null then
    raise exception 'nothing to roll back';
  end if;
  if exists (select 1 from study.courses where slug = 'harmonic-analysis-next') then
    raise exception 'harmonic-analysis-next already exists';
  end if;

  update study.courses set slug = 'harmonic-analysis-next' where id = v_new;
  update study.courses set slug = 'harmonic-analysis' where id = v_old;
  update study.figures set course_slug = 'harmonic-analysis-next' where course_slug = 'harmonic-analysis';
  update study.figures set course_slug = 'harmonic-analysis' where course_slug = 'harmonic-analysis-archive-2';

  update study.cloud_progress set course = 'harmonic-analysis-next' where course = 'harmonic-analysis-preview-1';
  update study.open_questions set course = 'harmonic-analysis-next' where course = 'harmonic-analysis-preview-1';
  update study.open_answers set course = 'harmonic-analysis-next' where course = 'harmonic-analysis-preview-1';
end $$;
