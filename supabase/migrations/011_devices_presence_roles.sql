-- Student app: progress summaries per device (merged per student on the staff screen, so a computer
-- with no practice no longer overwrites the phone), practice days for a combined streak, calm mode
-- flag, last time the app was open (for "active now"), and a lecturer role (same powers as staff).
alter table study.student_progress
  add column if not exists device text not null default 'legacy',
  add column if not exists days jsonb not null default '[]'::jsonb,
  add column if not exists calm boolean not null default false;
alter table study.student_progress drop constraint if exists student_progress_pkey;
alter table study.student_progress add primary key (email, device);

alter table study.students add column if not exists last_seen timestamptz;

alter table study.roster drop constraint if exists roster_role_check;
alter table study.roster add constraint roster_role_check check (role in ('student', 'staff', 'lecturer'));
