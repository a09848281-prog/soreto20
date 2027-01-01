-- Access Monitor schema
-- Visitor IP addresses are never stored in full. The Edge Function stores a masked value only.

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  session_key text not null unique,
  ip_masked text,
  country text,
  region text,
  city text,
  page_path text,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create index visits_last_seen_idx on public.visits (last_seen desc);
create index visits_first_seen_idx on public.visits (first_seen desc);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.visits enable row level security;
alter table public.admins enable row level security;

grant select on public.visits to authenticated;
grant select on public.admins to authenticated;

create policy "Admins can read their own admin record"
on public.admins
for select
to authenticated
using (user_id = auth.uid());

create policy "Only registered admins can read visit records"
on public.visits
for select
to authenticated
using (
  exists (
    select 1
    from public.admins
    where admins.user_id = auth.uid()
  )
);

-- Public visitors cannot read or write the tables directly.
revoke all on public.visits from anon;
revoke insert, update, delete on public.visits from authenticated;
revoke insert, update, delete on public.admins from anon, authenticated;

-- Enable realtime updates for the admin dashboard.
alter publication supabase_realtime add table public.visits;
