-- Weekly league winners (first place in each league, kept forever for the medals next to names),
-- and a kind on messages so the app can draw the winners announcement with a golden Fourier.
create table if not exists study.league_wins (
  week_start date not null,
  league smallint not null check (league between 1 and 3),
  email text not null,
  nickname text not null,
  xp int not null,
  primary key (week_start, league)
);
create index if not exists league_wins_email on study.league_wins (email);
alter table study.league_wins enable row level security;
grant select, insert, update, delete on study.league_wins to service_role;

alter table study.messages add column if not exists kind text not null default 'staff';
