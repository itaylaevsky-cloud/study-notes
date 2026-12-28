-- Order questions (owner's database only, like hint_md and visual): kind 'order' puts cards from a bank
-- (`options`, wrong cards allowed) into numbered slots. `orders` holds every accepted order as indices into
-- `options`, all of the same length; more than one when several orders are right.
-- The student app never reads this column (questionCols in src/lib/server/study.ts).
alter table study.questions add column if not exists orders jsonb;

alter table study.questions drop constraint if exists questions_kind_check;
alter table study.questions add constraint questions_kind_check check (kind in ('mcq','open','tf','match','order'));

-- True when an order question is well formed (same checks as orderProblem in src/lib/pkg.ts).
create or replace function study.order_ok(opts jsonb, ords jsonb)
returns boolean language sql immutable set search_path = study, pg_temp as $$
  select jsonb_typeof(opts) = 'array' and jsonb_array_length(opts) between 3 and 10
     and jsonb_typeof(ords) = 'array' and jsonb_array_length(ords) between 1 and 6
     and not exists (
       select 1 from jsonb_array_elements(ords) o(v)
        where jsonb_typeof(o.v) <> 'array'
           or jsonb_array_length(o.v) <> jsonb_array_length(ords->0)
           or jsonb_array_length(o.v) not between 2 and 8
           or exists (select 1 from jsonb_array_elements(o.v) x(v)
                       where jsonb_typeof(x.v) <> 'number' or x.v::text !~ '^[0-9]+$' or x.v::text::int >= jsonb_array_length(opts))
           or (select count(distinct x.v::text) from jsonb_array_elements(o.v) x(v)) <> jsonb_array_length(o.v))
$$;

alter table study.questions drop constraint if exists questions_check;
alter table study.questions add constraint questions_check check (
  (kind = 'mcq' and options is not null and correct_index is not null)
  or (kind = 'open' and answer_md is not null)
  or (kind = 'tf' and jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 2 and correct_index in (0, 1))
  or (kind = 'match' and jsonb_typeof(pairs) = 'array' and jsonb_array_length(pairs) between 3 and 5)
  or (kind = 'order' and study.order_ok(options, orders))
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
    if q->>'kind' = 'order' and not study.order_ok(q->'options', q->'orders') then
      raise exception 'order needs 3 to 10 options and 1 to 6 orders of the same length (2 to 8 distinct option indices): %', left(q->>'question_md', 60);
    end if;
    insert into study.questions (course_id, session_id, concept_key, kind, in_session_test, difficulty,
                                 question_md, options, correct_index, answer_md, explanation_md, pairs, calc, hint_md, visual, orders)
    values (v_course, v_session, q->>'concept_key', q->>'kind', coalesce((q->>'in_session_test')::boolean, true),
            coalesce((q->>'difficulty')::int, 2), q->>'question_md', q->'options',
            (q->>'correct_index')::int, q->>'answer_md', q->>'explanation_md',
            case when q->>'kind' = 'match' then q->'pairs' else null end,
            coalesce((q->>'calc')::boolean, false), nullif(btrim(q->>'hint_md'), ''),
            case when jsonb_typeof(q->'visual') = 'object' then q->'visual' else null end,
            case when q->>'kind' = 'order' then q->'orders' else null end);
    v_questions := v_questions + 1;
  end loop;

  return jsonb_build_object('course', v_course, 'session', v_session,
                            'concepts', v_concepts, 'questions', v_questions,
                            'cheat_sheet_version', coalesce(v_ver,0) + 1);
end;
$fn$;

revoke all on function study.push_package(jsonb) from public, anon, authenticated;
grant execute on function study.push_package(jsonb) to service_role;
