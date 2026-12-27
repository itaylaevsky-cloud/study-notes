-- Guests of the owner's app: people Itay lets in with a code of their own, each to the courses he picks.
-- Their results live in their own tables, so they never touch attempts / concept_scores (his progress).
-- Run in the owner's database only: the student app has its own sign-in and never reads these tables.
create table if not exists study.guests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  code_hash text not null unique,            -- SHA-256 of the code; the code itself is shown once and never kept
  courses text[] not null default '{}',      -- course slugs the guest may open
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_seen timestamptz
);

create table if not exists study.guest_scores (
  guest_id uuid not null references study.guests(id) on delete cascade,
  course_id uuid not null references study.courses(id) on delete cascade,
  concept_key text not null,
  strength numeric not null,
  seen int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (guest_id, course_id, concept_key)
);

create table if not exists study.guest_attempts (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references study.guests(id) on delete cascade,
  course_id uuid not null references study.courses(id) on delete cascade,
  test_kind text not null check (test_kind in ('session', 'review', 'exam')),
  score numeric not null,
  taken_at timestamptz not null default now()
);
create index if not exists guest_attempts_idx on study.guest_attempts (guest_id, course_id, taken_at desc);

alter table study.guests enable row level security;
alter table study.guest_scores enable row level security;
alter table study.guest_attempts enable row level security;
revoke all on study.guests, study.guest_scores, study.guest_attempts from public, anon, authenticated;
grant select, insert, update, delete on study.guests, study.guest_scores, study.guest_attempts to service_role;

-- Same strength rule as study.record_attempt (migration 003), on the guest's own rows.
create or replace function study.record_guest_attempt(p_guest uuid, p_course uuid, p_kind text, p_answers jsonb)
returns jsonb language plpgsql set search_path = study, pg_temp as $$
declare
  a jsonb;
  v_total int := 0;
  v_correct int := 0;
  v_hit int;
begin
  for a in select * from jsonb_array_elements(p_answers) loop
    v_hit := case when (a->>'correct')::boolean then 1 else 0 end;
    v_total := v_total + 1;
    v_correct := v_correct + v_hit;
    -- Only concepts that exist in the course, so a guest cannot fill the table with made-up keys.
    if exists (select 1 from study.concepts c where c.course_id = p_course and c.key = a->>'concept_key') then
      insert into study.guest_scores (guest_id, course_id, concept_key, strength, seen)
      values (p_guest, p_course, a->>'concept_key', 0.5 * 0.7 + v_hit * 0.3, 1)
      on conflict (guest_id, course_id, concept_key) do update set
        strength = study.guest_scores.strength * 0.7 + v_hit * 0.3,
        seen = study.guest_scores.seen + 1,
        updated_at = now();
    end if;
  end loop;
  if v_total = 0 then raise exception 'no answers'; end if;
  insert into study.guest_attempts (guest_id, course_id, test_kind, score)
  values (p_guest, p_course, p_kind, round(v_correct::numeric / v_total, 3));
  return jsonb_build_object('correct', v_correct, 'total', v_total);
end;
$$;
revoke all on function study.record_guest_attempt(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function study.record_guest_attempt(uuid, uuid, text, jsonb) to service_role;
