-- Full course update, part 0: the hidden staging course harmonic-analysis-next (student database).
-- Copies units 1-2 (course harmonic-analysis-archive-1) and units 9-10 (the live course harmonic-analysis)
-- into one course, in the final order: sessions, concepts, questions, one cheat sheet (archive sections
-- first, then the live ones), and the roadmap (archive units, then live units, stage keys unchanged).
-- Sessions are renumbered by unit (archive 1-2, live 9-10) so the parts in between keep their numbers.
-- Safe to run once; it refuses if the staging course already exists. Nothing of the two source courses changes.
do $$
declare
  v_arch uuid := (select id from study.courses where slug = 'harmonic-analysis-archive-1');
  v_live uuid := (select id from study.courses where slug = 'harmonic-analysis');
  v_next uuid;
  v_sheet_a jsonb;
  v_sheet_l jsonb;
  v_rm_a jsonb;
  v_rm_l jsonb;
  m record;
begin
  if exists (select 1 from study.courses where slug = 'harmonic-analysis-next') then
    raise exception 'harmonic-analysis-next already exists';
  end if;
  if v_arch is null or v_live is null then
    raise exception 'source course missing';
  end if;

  insert into study.courses (slug, name_he, name_en, lecturer, ta, semester)
  select 'harmonic-analysis-next', name_he, name_en, lecturer, ta, semester from study.courses where id = v_live
  returning id into v_next;

  -- Session map: old id -> new id, renumbered by unit.
  create temp table sess_map on commit drop as
  select s.id as old_id, gen_random_uuid() as new_id, s.kind, s.number as old_number,
         case when s.course_id = v_arch then s.number else s.number + 8 end as new_number
    from study.sessions s where s.course_id in (v_arch, v_live);

  insert into study.sessions (id, course_id, kind, number, title, session_date, summary, transcript_md, source_files, made_by, rules_version, created_at)
  select m2.new_id, v_next, s.kind, m2.new_number, s.title, s.session_date, s.summary, s.transcript_md, s.source_files, s.made_by, s.rules_version, s.created_at
    from study.sessions s join sess_map m2 on m2.old_id = s.id;

  insert into study.concepts (course_id, key, topic, title, body_md, box_type, source_session, tag, created_at)
  select v_next, c.key, c.topic, c.title, c.body_md, c.box_type, m2.new_id, c.tag, c.created_at
    from study.concepts c left join sess_map m2 on m2.old_id = c.source_session
   where c.course_id in (v_arch, v_live);

  insert into study.questions (course_id, session_id, concept_key, kind, in_session_test, difficulty, question_md, options, correct_index, answer_md, explanation_md, pairs, created_at)
  select v_next, m2.new_id, q.concept_key, q.kind, q.in_session_test, q.difficulty, q.question_md, q.options, q.correct_index, q.answer_md, q.explanation_md, q.pairs, q.created_at
    from study.questions q left join sess_map m2 on m2.old_id = q.session_id
   where q.course_id in (v_arch, v_live);

  select content into v_sheet_a from study.cheat_sheets where course_id = v_arch order by version desc limit 1;
  select content into v_sheet_l from study.cheat_sheets where course_id = v_live order by version desc limit 1;
  -- Blocks name their session as "recitation-N": the live course's sessions are now N + 8.
  for m in select * from sess_map where new_number <> old_number loop
    v_sheet_l := replace(v_sheet_l::text, format('"session": "%s-%s"', m.kind, m.old_number), format('"session": "%s-%s"', m.kind, m.new_number))::jsonb;
  end loop;
  insert into study.cheat_sheets (course_id, version, content, made_by)
  values (v_next, 1, jsonb_build_object(
    'title', coalesce(v_sheet_l->'title', v_sheet_a->'title'),
    'refresher', coalesce(v_sheet_a->'refresher', '[]'::jsonb) || coalesce(v_sheet_l->'refresher', '[]'::jsonb),
    'glossary', coalesce(v_sheet_a->'glossary', '[]'::jsonb) || coalesce(v_sheet_l->'glossary', '[]'::jsonb),
    'sections', coalesce(v_sheet_a->'sections', '[]'::jsonb) || coalesce(v_sheet_l->'sections', '[]'::jsonb)
  ), 'claude');

  -- Roadmap: archive units, then live units. Unit subtitles ("תרגול 1") and colors are dropped: they no longer match, and the map colors units by position.
  select content into v_rm_a from study.roadmap where course_id = v_arch;
  select content into v_rm_l from study.roadmap where course_id = v_live;
  insert into study.roadmap (course_id, content)
  values (v_next, jsonb_build_object('units', (
    select jsonb_agg(u - 'subtitle' - 'color' order by ord)
      from (select u, ord from jsonb_array_elements(v_rm_a->'units') with ordinality as a(u, ord)
            union all
            select u, 100 + ord from jsonb_array_elements(v_rm_l->'units') with ordinality as l(u, ord)) x
  )));
end $$;
