-- Phase 4: test attempts update concept strength in one transaction; push notification storage.

create table if not exists study.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists study.push_subscriptions (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table study.settings enable row level security;
alter table study.push_subscriptions enable row level security;
grant select, insert, update, delete on study.settings, study.push_subscriptions to service_role;

-- answers: [{ "question_id": uuid, "concept_key": text, "correct": bool }, ...]
-- Strength per concept moves 30% toward the latest result (starts at 0.5), so a few right answers
-- in a row make a concept strong and a wrong one pulls it down.
create or replace function study.record_attempt(p_course uuid, p_kind text, p_answers jsonb)
returns jsonb
language plpgsql
set search_path = study, pg_temp
as $fn$
declare
  a jsonb;
  v_total int := 0;
  v_correct int := 0;
  v_id uuid;
begin
  if p_kind not in ('session','review','exam') then
    raise exception 'bad test kind %', p_kind;
  end if;
  for a in select * from jsonb_array_elements(p_answers) loop
    v_total := v_total + 1;
    if (a->>'correct')::boolean then v_correct := v_correct + 1; end if;
    if coalesce(a->>'concept_key','') <> '' then
      insert into study.concept_scores (course_id, concept_key, strength, seen, updated_at)
      values (p_course, a->>'concept_key', 0.5 * 0.7 + (case when (a->>'correct')::boolean then 1 else 0 end) * 0.3, 1, now())
      on conflict (course_id, concept_key) do update set
        strength = study.concept_scores.strength * 0.7 + (case when (a->>'correct')::boolean then 1 else 0 end) * 0.3,
        seen = study.concept_scores.seen + 1,
        updated_at = now();
    end if;
  end loop;
  if v_total = 0 then raise exception 'no answers'; end if;
  insert into study.attempts (course_id, test_kind, answers, score)
  values (p_course, p_kind, p_answers, round(v_correct::numeric / v_total, 3))
  returning id into v_id;
  return jsonb_build_object('attempt', v_id, 'correct', v_correct, 'total', v_total);
end;
$fn$;

revoke all on function study.record_attempt(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function study.record_attempt(uuid, text, jsonb) to service_role;
