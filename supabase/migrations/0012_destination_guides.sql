-- Guides are live editorial content; booking services remain immutable snapshots.
begin;
alter table public.bookings add column timezone text not null default 'Asia/Kolkata';
update public.bookings b set timezone = s.timezone from public.company_settings s
where s.company_id = b.company_id and s.timezone in (select name from pg_timezone_names);
create function public.stamp_booking_timezone() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select coalesce((select s.timezone from public.company_settings s where s.company_id = new.company_id
    and s.timezone in (select name from pg_timezone_names)), 'Asia/Kolkata') into new.timezone;
  return new;
end $$;
create trigger stamp_booking_timezone before insert on public.bookings for each row execute function public.stamp_booking_timezone();
create table public.destination_guides (
  location_id uuid primary key references public.catalog_locations(id) on delete cascade,
  draft jsonb,
  published jsonb,
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  check (draft is null or jsonb_typeof(draft) = 'object'),
  check (published is null or jsonb_typeof(published) = 'object')
);
create table public.company_destination_guides (
  company_id uuid not null references public.companies(id) on delete cascade,
  location_id uuid not null,
  catalog_location_id uuid references public.catalog_locations(id) on delete cascade,
  record_location_id uuid,
  draft jsonb,
  published jsonb,
  hidden boolean not null default false,
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (company_id, location_id),
  foreign key (record_location_id, company_id) references public.records(id, company_id) on delete cascade,
  check ((catalog_location_id is not null and record_location_id is null and location_id = catalog_location_id)
    or (record_location_id is not null and catalog_location_id is null and location_id = record_location_id)),
  check (draft is null or jsonb_typeof(draft) = 'object'),
  check (published is null or jsonb_typeof(published) = 'object')
);
alter table public.destination_guides enable row level security;
alter table public.company_destination_guides enable row level security;
-- All mutations go through validated API endpoints, never direct client writes.
revoke all on public.destination_guides, public.company_destination_guides from anon, authenticated;
grant select on public.destination_guides, public.company_destination_guides to authenticated;
create policy shared_guides_staff_read on public.destination_guides for select to authenticated using (public.is_platform_admin());
create policy company_guides_staff_read on public.company_destination_guides for select to authenticated using (public.can_access(company_id, 'portal.manage'));
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('destination-guide-photos', 'destination-guide-photos', false, 614400, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
commit;
