-- Student app: who signed in with Google (university accounts). Only the email, the name Google
-- gives, first and last sign-in and a count. Progress itself still stays on each phone.
create table if not exists study.students (
  email text primary key,
  name text not null default '',
  first_login timestamptz not null default now(),
  last_login timestamptz not null default now(),
  logins int not null default 1
);
alter table study.students enable row level security;
grant select, insert, update, delete on study.students to service_role;

create or replace function study.record_student_login(p_email text, p_name text)
returns void
language sql
set search_path = study, pg_temp
as $$
  insert into study.students (email, name) values (lower(p_email), coalesce(p_name, ''))
  on conflict (email) do update
    set name = case when excluded.name <> '' then excluded.name else study.students.name end,
        last_login = now(),
        logins = study.students.logins + 1;
$$;
revoke all on function study.record_student_login(text, text) from public, anon, authenticated;
grant execute on function study.record_student_login(text, text) to service_role;
