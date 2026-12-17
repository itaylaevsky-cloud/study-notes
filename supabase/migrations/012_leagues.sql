-- Student app leagues (Riemann, Lebesgue, Fourier). Members choose a nickname; weekly XP comes from
-- each device's report; a week is settled once (league_settled is the lock), moving the top 5 of
-- each league up and the bottom 5 down.
create table if not exists study.league_members (
  email text primary key,
  nickname text not null,
  nickname_key text not null unique,
  league smallint not null default 1 check (league between 1 and 3),
  last_move smallint not null default 0 check (last_move between -1 and 1),
  last_move_week date,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table study.league_members enable row level security;
grant select, insert, update, delete on study.league_members to service_role;

create table if not exists study.week_xp (
  email text not null,
  device text not null,
  week_start date not null,
  xp int not null default 0 check (xp >= 0),
  updated_at timestamptz not null default now(),
  primary key (email, device, week_start)
);
alter table study.week_xp enable row level security;
grant select, insert, update, delete on study.week_xp to service_role;

create table if not exists study.league_settled (
  week_start date primary key,
  settled_at timestamptz not null default now()
);
alter table study.league_settled enable row level security;
grant select, insert, update, delete on study.league_settled to service_role;
