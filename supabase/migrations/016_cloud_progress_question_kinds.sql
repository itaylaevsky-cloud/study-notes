-- Full course update, part 0.
-- 1. Cloud progress (student app): one JSON record per (email, course slug), merged with the phone's
--    own record on every sync (src/lib/cloudProgress.ts). Keyed by the course slug, not its id, so the
--    record follows the slug when the staging course is renamed at release.
-- 2. Two new question kinds: tf (true/false, exactly 2 options) and match (3 to 5 pairs to connect,
--    in the new column pairs: [{"item": "...", "target": "..."}]; targets may repeat).

create table if not exists study.cloud_progress (
  email text not null,
  course text not null,
  data jsonb not null,
  version int not null default 1,
  updated_at timestamptz not null default now(),
  primary key (email, course)
);
alter table study.cloud_progress enable row level security;
grant select, insert, update, delete on study.cloud_progress to service_role;

alter table study.questions add column if not exists pairs jsonb;

alter table study.questions drop constraint if exists questions_kind_check;
alter table study.questions add constraint questions_kind_check check (kind in ('mcq','open','tf','match'));

alter table study.questions drop constraint if exists questions_check;
alter table study.questions add constraint questions_check check (
  (kind = 'mcq' and options is not null and correct_index is not null)
  or (kind = 'open' and answer_md is not null)
  or (kind = 'tf' and jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 2 and correct_index in (0, 1))
  or (kind = 'match' and jsonb_typeof(pairs) = 'array' and jsonb_array_length(pairs) between 3 and 5)
);

create or replace function study.push_package(pkg jsonb)
returns jsonb
language plpgsql
set search_path = study, pg_temp
as $fn$
declare
  v_rules int;
  v_course uuid;
  v_session uuid;
  v_kind text;
  v_ver int;
  v_prev jsonb;
  v_sheet jsonb;
  v_concepts int := 0;
  v_questions int := 0;
  c jsonb;
  q jsonb;
begin
  select version into v_rules from study.rules where id = 1;
  if (pkg->>'rules_version')::int is distinct from v_rules then
    raise exception 'package rules_version % does not match current rules version %', pkg->>'rules_version', v_rules;
  end if;
  if pkg->>'made_by' not in ('claude','gemini') then
    raise exception 'made_by must be claude or gemini';
  end if;

  insert into study.courses (slug, name_he, name_en, lecturer, ta, semester)
  values (pkg->'course'->>'slug', pkg->'course'->>'name_he', pkg->'course'->>'name_en',
          nullif(pkg->'course'->>'lecturer',''), nullif(pkg->'course'->>'ta',''), nullif(pkg->'course'->>'semester',''))
  on conflict (slug) do update set
    name_he = excluded.name_he,
    name_en = coalesce(excluded.name_en, study.courses.name_en),
    lecturer = coalesce(excluded.lecturer, study.courses.lecturer),
    ta = coalesce(excluded.ta, study.courses.ta),
    semester = coalesce(excluded.semester, study.courses.semester)
  returning id into v_course;

  v_kind := pkg->'session'->>'kind';
  insert into study.sessions (course_id, kind, number, title, session_date, summary, transcript_md, source_files, made_by, rules_version)
  values (v_course, v_kind, (pkg->'session'->>'number')::int, pkg->'session'->>'title',
          nullif(pkg->'session'->>'date','')::date, pkg->'session'->>'summary', pkg->'session'->>'transcript_md',
          array(select jsonb_array_elements_text(coalesce(pkg->'session'->'source_files','[]'::jsonb))),
          pkg->>'made_by', v_rules)
  returning id into v_session;

  for c in select * from jsonb_array_elements(coalesce(pkg->'concepts','[]'::jsonb)) loop
    insert into study.concepts (course_id, key, topic, title, body_md, box_type, source_session, tag)
    values (v_course, c->>'key', c->>'topic', c->>'title', c->>'body_md', c->>'box_type', v_session, v_kind)
    on conflict (course_id, key) do update set
      topic = excluded.topic, title = excluded.title, body_md = excluded.body_md, box_type = excluded.box_type;
    v_concepts := v_concepts + 1;
  end loop;

  select version, content into v_ver, v_prev from study.cheat_sheets
   where course_id = v_course order by version desc limit 1;

  if pkg ? 'cheat_sheet' then
    v_sheet := pkg->'cheat_sheet';
  elsif pkg ? 'cheat_sheet_append' then
    if v_prev is null then
      raise exception 'cheat_sheet_append needs an existing sheet; send the full cheat_sheet for a new course';
    end if;
    v_sheet := jsonb_set(v_prev, '{glossary}',
                 coalesce(v_prev->'glossary','[]'::jsonb) || coalesce(pkg->'cheat_sheet_append'->'glossary','[]'::jsonb));
    v_sheet := jsonb_set(v_sheet, '{sections}',
                 coalesce(v_prev->'sections','[]'::jsonb) || coalesce(pkg->'cheat_sheet_append'->'sections','[]'::jsonb));
  else
    raise exception 'package needs cheat_sheet or cheat_sheet_append';
  end if;

  insert into study.cheat_sheets (course_id, version, content, made_by)
  values (v_course, coalesce(v_ver,0) + 1, v_sheet, pkg->>'made_by');

  for q in select * from jsonb_array_elements(coalesce(pkg->'questions','[]'::jsonb)) loop
    if q->>'kind' = 'mcq' and jsonb_array_length(q->'options') <> 4 then
      raise exception 'mcq must have exactly 4 options: %', left(q->>'question_md', 60);
    end if;
    if q->>'kind' = 'tf' and (jsonb_typeof(q->'options') is distinct from 'array' or jsonb_array_length(q->'options') <> 2) then
      raise exception 'tf must have exactly 2 options: %', left(q->>'question_md', 60);
    end if;
    if q->>'kind' = 'match' and (jsonb_typeof(q->'pairs') is distinct from 'array' or jsonb_array_length(q->'pairs') not between 3 and 5) then
      raise exception 'match must have 3 to 5 pairs: %', left(q->>'question_md', 60);
    end if;
    insert into study.questions (course_id, session_id, concept_key, kind, in_session_test, difficulty,
                                 question_md, options, correct_index, answer_md, explanation_md, pairs)
    values (v_course, v_session, q->>'concept_key', q->>'kind', coalesce((q->>'in_session_test')::boolean, true),
            coalesce((q->>'difficulty')::int, 2), q->>'question_md', q->'options',
            (q->>'correct_index')::int, q->>'answer_md', q->>'explanation_md',
            case when q->>'kind' = 'match' then q->'pairs' else null end);
    v_questions := v_questions + 1;
  end loop;

  return jsonb_build_object('course', v_course, 'session', v_session,
                            'concepts', v_concepts, 'questions', v_questions,
                            'cheat_sheet_version', coalesce(v_ver,0) + 1);
end;
$fn$;

revoke all on function study.push_package(jsonb) from public, anon, authenticated;
grant execute on function study.push_package(jsonb) to service_role;
