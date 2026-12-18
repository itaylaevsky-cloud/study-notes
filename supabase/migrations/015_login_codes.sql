-- One-time sign-in codes for staff without a Google account (e.g. tauex addresses).
-- Only a keyed hash of the code is kept; one row per email, replaced on every new code.
create table if not exists study.login_codes (
  email text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  tries int not null default 0,
  sent_at timestamptz not null default now(),
  hour_start timestamptz not null default now(),
  sent_in_hour int not null default 1
);
alter table study.login_codes enable row level security;
grant select, insert, update, delete on study.login_codes to service_role;
