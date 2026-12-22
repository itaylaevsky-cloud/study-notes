-- Release of the full course update (student database): the staging course becomes the live one.
-- Only slugs change, in one transaction. Everything a student has (cloud progress, XP, streak, leagues,
-- messages, notes on the phone) is keyed by email and by the slug "harmonic-analysis", so it stays in
-- place, and the stage keys of the old units are the same in both courses.
-- The staff's trial records from the staging course (progress, open questions and answers) move to
-- "harmonic-analysis-preview-1", so the live course starts clean and nothing is deleted.
-- Way back: rollback_release.sql.
do $$
declare
  v_live uuid := (select id from study.courses where slug = 'harmonic-analysis');
  v_next uuid := (select id from study.courses where slug = 'harmonic-analysis-next');
  v_missing text;
begin
  if v_live is null or v_next is null then
    raise exception 'live or staging course missing (already released?)';
  end if;
  if exists (select 1 from study.courses where slug = 'harmonic-analysis-archive-2') then
    raise exception 'harmonic-analysis-archive-2 already exists';
  end if;

  -- Every stage of the live map must exist in the new one, or students would lose passed stages.
  select string_agg(s->>'key', ', ') into v_missing
    from study.roadmap r, jsonb_array_elements(r.content->'units') u, jsonb_array_elements(u->'stages') s
   where r.course_id = v_live
     and s->>'key' not in (
       select s2->>'key' from study.roadmap r2, jsonb_array_elements(r2.content->'units') u2, jsonb_array_elements(u2->'stages') s2
        where r2.course_id = v_next);
  if v_missing is not null then
    raise exception 'stages missing in the new course: %', v_missing;
  end if;

  update study.cloud_progress set course = 'harmonic-analysis-preview-1' where course = 'harmonic-analysis-next';
  update study.open_questions set course = 'harmonic-analysis-preview-1' where course = 'harmonic-analysis-next';
  update study.open_answers set course = 'harmonic-analysis-preview-1' where course = 'harmonic-analysis-next';

  update study.courses set slug = 'harmonic-analysis-archive-2' where id = v_live;
  update study.courses set slug = 'harmonic-analysis' where id = v_next;
  update study.figures set course_slug = 'harmonic-analysis-archive-2' where course_slug = 'harmonic-analysis';
  update study.figures set course_slug = 'harmonic-analysis' where course_slug = 'harmonic-analysis-next';
end $$;
