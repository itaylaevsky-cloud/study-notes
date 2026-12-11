-- Figures: drawings shown in the cheat sheet (cropped from the source as PNG/JPEG, or redrawn as SVG).
-- Claude inserts them with SQL (decode(base64)) before the push and puts their ids in "figure" blocks.
-- Keyed by course slug, not id, so a figure can be stored before the first push of a new course.
create table if not exists study.figures (
  id uuid primary key default gen_random_uuid(),
  course_slug text not null,
  mime text not null check (mime in ('image/png', 'image/jpeg', 'image/svg+xml')),
  data bytea not null check (octet_length(data) between 1 and 800000),
  source text,
  created_at timestamptz not null default now()
);
create index if not exists figures_course_idx on study.figures (course_slug);
alter table study.figures enable row level security;

-- One row per course: the state of its latest PDF build. The files themselves live in the private
-- Storage bucket "pdfs" under <course_id>/v<sheet_version>/ (doc.pdf, page-1.jpg, page-2.jpg ...).
create table if not exists study.pdfs (
  course_id uuid primary key references study.courses(id) on delete cascade,
  sheet_version int not null,
  status text not null check (status in ('queued', 'running', 'done', 'failed')),
  pages int,
  error text,
  requested_at timestamptz not null default now(),
  finished_at timestamptz
);
alter table study.pdfs enable row level security;

grant select, insert, update on study.figures, study.pdfs to service_role;

insert into storage.buckets (id, name, public)
values ('pdfs', 'pdfs', false)
on conflict (id) do nothing;
