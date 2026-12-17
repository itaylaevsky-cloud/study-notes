-- Student app: the course list. When it has rows, only these emails may sign in with Google
-- (plus ALLOWED_EMAILS from Vercel). When it is empty, any allowed domain may sign in.
create table if not exists study.roster (
  email text primary key check (email = lower(email)),
  first_name text not null default '',
  last_name text not null default '',
  role text not null default 'student' check (role in ('student', 'staff')),
  added_at timestamptz not null default now()
);
alter table study.roster enable row level security;
grant select, insert, update, delete on study.roster to service_role;

create or replace function study.roster_allows(p_email text)
returns boolean
language sql
stable
set search_path = study, pg_temp
as $$
  select not exists (select 1 from study.roster) or exists (select 1 from study.roster where email = lower(p_email));
$$;
revoke all on function study.roster_allows(text) from public, anon, authenticated;
grant execute on function study.roster_allows(text) to service_role;
