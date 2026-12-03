-- Customer portal: service-only credentials and uploads; existing bookings stay private.
begin;
-- A removed stay/transport service may have no replacement voucher. Track the
-- originating revision so an old issued document can never reappear publicly.
alter table public.booking_documents add column booking_revision integer;
update public.booking_documents d set booking_revision = coalesce((
  select max(r.revision) from public.booking_revisions r
  where r.booking_id = d.booking_id and r.company_id = d.company_id and r.created_at <= d.created_at
), 1);
alter table public.booking_documents alter column booking_revision set not null;
create function public.stamp_booking_document_revision() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select revision into new.booking_revision from public.bookings where id = new.booking_id and company_id = new.company_id;
  return new;
end $$;
create trigger stamp_booking_document_revision before insert on public.booking_documents
for each row execute function public.stamp_booking_document_revision();

create table public.booking_portal_links (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  booking_id uuid not null,
  token_hash text not null check (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  last_access_at timestamptz,
  unique (id, company_id),
  foreign key (booking_id, company_id) references public.bookings(id, company_id) on delete cascade
);
create unique index booking_portal_one_active on public.booking_portal_links(booking_id) where revoked_at is null;
alter table public.booking_portal_links enable row level security;
revoke all on public.booking_portal_links from anon, authenticated;

alter table public.booking_traveller_documents
  add column portal_requested boolean not null default false,
  add column customer_reason text,
  add column portal_link_id uuid references public.booking_portal_links(id) on delete set null;

create table public.booking_portal_uploads (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  booking_id uuid not null,
  link_id uuid not null,
  document_id uuid not null,
  storage_path text not null unique,
  original_name text not null,
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 hours',
  completed_document_id uuid references public.booking_traveller_documents(id) on delete set null,
  foreign key (booking_id, company_id) references public.bookings(id, company_id) on delete cascade,
  foreign key (link_id, company_id) references public.booking_portal_links(id, company_id) on delete cascade,
  foreign key (document_id, company_id) references public.booking_traveller_documents(id, company_id) on delete cascade
);
alter table public.booking_portal_uploads enable row level security;
revoke all on public.booking_portal_uploads from anon, authenticated;
create index booking_portal_upload_expiry on public.booking_portal_uploads(expires_at) where completed_document_id is null;

create function public.rotate_booking_portal(p_company uuid, p_booking uuid, p_actor uuid, p_hash text, p_expiry timestamptz)
returns uuid language plpgsql security definer set search_path = public as $$
declare result uuid;
begin
  perform 1 from public.bookings where id = p_booking and company_id = p_company and status <> 'cancelled' for update;
  if not found then raise exception 'Booking is unavailable'; end if;
  update public.booking_portal_links set revoked_at = now() where booking_id = p_booking and company_id = p_company and revoked_at is null;
  insert into public.booking_portal_links(company_id, booking_id, created_by, token_hash, expires_at)
    values(p_company,p_booking,p_actor,p_hash,p_expiry) returning id into result;
  return result;
end $$;

-- Database trigger also covers cancellation outside the HTTP endpoint.
create function public.revoke_cancelled_booking_portal() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'cancelled' then
    update public.booking_portal_links set revoked_at = now() where booking_id = new.id and revoked_at is null;
  end if;
  return new;
end $$;
create trigger revoke_cancelled_booking_portal after update of status on public.bookings
for each row execute function public.revoke_cancelled_booking_portal();

-- Reserve storage under a company lock so concurrent public uploads cannot exceed the plan.
create function public.reserve_portal_upload(p_link uuid, p_document uuid, p_upload uuid, p_path text, p_name text, p_mime text, p_size bigint, p_limit_bytes bigint)
returns uuid language plpgsql security definer set search_path = public as $$
declare l public.booking_portal_links; d public.booking_traveller_documents; used bigint; reserved bigint;
begin
  select * into l from public.booking_portal_links where id = p_link;
  if not found then raise exception 'Portal unavailable'; end if;
  perform 1 from public.companies where id = l.company_id for update;
  perform 1 from public.bookings where id = l.booking_id and status <> 'cancelled' for update;
  if not found then raise exception 'Portal unavailable'; end if;
  select * into l from public.booking_portal_links where id = p_link and revoked_at is null and expires_at > now() for update;
  if not found then raise exception 'Portal unavailable'; end if;
  select * into d from public.booking_traveller_documents where id = p_document and company_id = l.company_id and booking_id = l.booking_id for update;
  if not found or not d.portal_requested or d.replaced_by_id is not null or not (d.status in ('required','rejected','expired') or (d.status = 'verified' and d.expiry_date < current_date)) then
    raise exception 'This document is not accepting uploads';
  end if;
  if exists(select 1 from public.booking_portal_uploads where document_id = d.id and link_id = l.id and completed_document_id is null and expires_at > now()) then
    raise exception 'An upload is already in progress. Retry its completion or wait for it to expire.';
  end if;
  if p_path not like l.company_id::text || '/portal/' || l.booking_id::text || '/' || p_upload::text || '.%' then raise exception 'Invalid upload path'; end if;
  select coalesce(sum((metadata->>'size')::bigint),0) into used from storage.objects where bucket_id = 'crm-private' and name like l.company_id::text || '/%';
  select coalesce(sum(size_bytes),0) into reserved from public.booking_portal_uploads where company_id = l.company_id and completed_document_id is null and expires_at > now();
  if p_limit_bytes >= 0 and used + reserved + p_size > p_limit_bytes then raise exception 'Company storage limit reached'; end if;
  insert into public.booking_portal_uploads(id,company_id,booking_id,link_id,document_id,storage_path,original_name,mime_type,size_bytes)
    values(p_upload,l.company_id,l.booking_id,l.id,d.id,p_path,p_name,p_mime,p_size);
  return p_upload;
end $$;

-- All state changes, history, notification and audit commit together. Repeated completion is safe.
create function public.complete_portal_upload(p_link uuid, p_upload uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare l public.booking_portal_links; u public.booking_portal_uploads; d public.booking_traveller_documents; b public.bookings; result uuid; object_meta jsonb;
begin
  select * into l from public.booking_portal_links where id = p_link;
  if not found then raise exception 'Portal unavailable'; end if;
  select * into b from public.bookings where id = l.booking_id and company_id = l.company_id and status <> 'cancelled' for update;
  if not found then raise exception 'Portal unavailable'; end if;
  select * into l from public.booking_portal_links where id = p_link and revoked_at is null and expires_at > now() for update;
  if not found then raise exception 'Portal unavailable'; end if;
  select * into u from public.booking_portal_uploads where id = p_upload and link_id = l.id and company_id = l.company_id and booking_id = l.booking_id for update;
  if not found then raise exception 'Upload unavailable'; end if;
  if u.completed_document_id is not null then return u.completed_document_id; end if;
  if u.expires_at <= now() then raise exception 'Upload expired'; end if;
  select * into d from public.booking_traveller_documents where id = u.document_id and company_id = l.company_id and booking_id = l.booking_id for update;
  if not found or not d.portal_requested or d.replaced_by_id is not null or not (d.status in ('required','rejected','expired') or (d.status = 'verified' and d.expiry_date < current_date)) then raise exception 'Document no longer accepts uploads'; end if;
  select metadata into object_meta from storage.objects where bucket_id = 'crm-private' and name = u.storage_path;
  if object_meta is null or (object_meta->>'size')::bigint is distinct from u.size_bytes or object_meta->>'mimetype' is distinct from u.mime_type then raise exception 'Uploaded file does not match the request'; end if;
  insert into public.booking_traveller_documents(company_id,booking_id,traveller_id,document_type,status,storage_path,original_name,mime_type,size_bytes,portal_requested,portal_link_id)
    values(l.company_id,l.booking_id,d.traveller_id,d.document_type,'uploaded',u.storage_path,u.original_name,u.mime_type,u.size_bytes,true,l.id) returning id into result;
  update public.booking_traveller_documents set replaced_by_id = result, updated_at = now() where id = d.id;
  update public.booking_portal_uploads set completed_document_id = result where id = u.id;
  insert into public.audit_events(company_id,action,target_id,details) values(l.company_id,'portal.document.upload',result,jsonb_build_object('booking',l.booking_id,'portal_link',l.id));
  if b.assignee_id is not null then
    insert into public.user_notifications(company_id,user_id,booking_id,type,title,body,dedupe_key)
      values(l.company_id,b.assignee_id,b.id,'document','Customer document uploaded',b.booking_number || ' · ' || d.document_type,'portal-upload:' || u.id::text)
      on conflict(company_id,user_id,dedupe_key) do nothing;
  end if;
  return result;
end $$;
revoke all on function public.rotate_booking_portal(uuid,uuid,uuid,text,timestamptz) from public,anon,authenticated;
revoke all on function public.reserve_portal_upload(uuid,uuid,uuid,text,text,text,bigint,bigint) from public,anon,authenticated;
revoke all on function public.complete_portal_upload(uuid,uuid) from public,anon,authenticated;
grant execute on function public.rotate_booking_portal(uuid,uuid,uuid,text,timestamptz) to service_role;
grant execute on function public.reserve_portal_upload(uuid,uuid,uuid,text,text,text,bigint,bigint) to service_role;
grant execute on function public.complete_portal_upload(uuid,uuid) to service_role;
commit;
