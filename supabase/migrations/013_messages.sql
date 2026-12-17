-- Student app: messages from staff, to every student or to one. Shown as a card on the map until read,
-- and sent as a push notification to the phones of that student (or everyone) that turned reminders on.
alter table study.push_subscriptions add column if not exists email text;
create index if not exists push_subscriptions_email on study.push_subscriptions (email);

create table if not exists study.messages (
  id bigint generated always as identity primary key,
  to_email text,
  title text not null check (char_length(title) between 1 and 60),
  body text not null default '' check (char_length(body) <= 300),
  url text not null default '',
  sender_email text not null,
  sender_name text not null default '',
  push boolean not null default false,
  pushed int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists messages_to on study.messages (to_email, created_at desc);
alter table study.messages enable row level security;
grant select, insert, update, delete on study.messages to service_role;

create table if not exists study.message_reads (
  message_id bigint not null references study.messages (id) on delete cascade,
  email text not null,
  read_at timestamptz not null default now(),
  primary key (message_id, email)
);
alter table study.message_reads enable row level security;
grant select, insert, update, delete on study.message_reads to service_role;
