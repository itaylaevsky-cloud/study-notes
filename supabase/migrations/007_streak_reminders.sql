-- Student app streak reminders: each phone reports its last practice day and streak (progress itself stays
-- on the phone). The evening cron reminds phones whose streak is about to break, at most once a day.
alter table study.push_subscriptions add column if not exists last_day date;
alter table study.push_subscriptions add column if not exists streak int not null default 0;
alter table study.push_subscriptions add column if not exists reminded_day date;
