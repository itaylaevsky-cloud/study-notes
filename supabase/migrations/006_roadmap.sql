-- Learning path (student mode): units and stages of a course, as JSON (shape in src/lib/roadmap.ts).
-- One row per course, written by Claude with SQL. Only the server reads it (RLS on, no policies).
create table if not exists study.roadmap (
  course_id uuid primary key references study.courses(id) on delete cascade,
  content jsonb not null,
  updated_at timestamptz not null default now()
);
alter table study.roadmap enable row level security;
grant select, insert, update, delete on study.roadmap to service_role;
