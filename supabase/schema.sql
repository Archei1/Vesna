-- Vesna Events — run once in Supabase SQL Editor
-- Dashboard → SQL → New query → paste & Run

create table if not exists public.events (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  description     text,
  starts_at       timestamptz not null,
  ends_at         timestamptz,
  category        text default 'class',
  location        text default 'Studio',
  google_form_url text,
  published       boolean not null default true,
  created_at      timestamptz not null default now()
);

create index if not exists events_starts_at_idx on public.events (starts_at);
create index if not exists events_published_idx on public.events (published);

alter table public.events enable row level security;

-- Anyone can read published events
create policy "Public read published events"
  on public.events for select
  using (published = true);

-- Authenticated users (admin) can do everything
create policy "Admin full access"
  on public.events for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- Sample events (optional — delete if not needed)
insert into public.events (title, description, starts_at, ends_at, category, location)
values
  ('Morning Yoga', 'Gentle flow for all levels. Bring your mat.', now() + interval '2 days' + time '09:30', now() + interval '2 days' + time '10:30', 'yoga', 'Studio'),
  ('Bonfire Evening', 'Stories, tea, and connection under the stars.', now() + interval '5 days' + time '19:00', now() + interval '5 days' + time '21:00', 'social', 'Bonfire Zone'),
  ('PlantLab Workshop', 'Seasonal plant-based cooking with our chef.', now() + interval '10 days' + time '11:00', now() + interval '10 days' + time '13:00', 'workshop', 'Tea Room');
