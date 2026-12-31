-- JoeGetta MoBetta — estimate request leads (Supabase project snkmrmjqdkwkqkexhuvf)
-- Apply in the Supabase SQL editor or as a migration.
-- Security is enforced here (Postgres RLS + SECURITY DEFINER RPCs), not in the browser.
-- No secrets are stored in this file or in the website repo.
--
-- Assumes public.jm_accounts exists (see supabase/admin-chat.sql).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Leads
-- ---------------------------------------------------------------------------

create table if not exists public.jm_leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  phone text not null check (char_length(btrim(phone)) between 7 and 30),
  email text check (email is null or (char_length(email) <= 254 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')),
  location text check (location is null or char_length(location) <= 200),
  services text[] not null default '{}' check (
    services <@ array[
      'Lawn care',
      'Leaf removal',
      'Overgrowth removal',
      'Gutter cleaning',
      'Gutter guard installation',
      'Pressure washing',
      'House washing',
      'Roof washing',
      'Window cleaning',
      'Hedge and shrub trimming',
      'Moving',
      'Junking',
      'Not sure yet'
    ]::text[]
  ),
  timing text check (timing is null or timing in ('As soon as possible', 'This week', 'Just getting a price')),
  details text check (details is null or char_length(details) <= 4000),
  source text not null default 'request',
  page_url text,
  ip_hash text,
  user_agent text,
  submit_token uuid not null default gen_random_uuid(),
  photo_path text unique,
  photo_name text,
  photo_mime_type text check (photo_mime_type is null or photo_mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif')),
  photo_size_bytes bigint check (photo_size_bytes is null or photo_size_bytes between 0 and 10485760),
  notify_status text not null default 'pending' check (notify_status in ('pending', 'sent', 'failed', 'skipped', 'not_configured')),
  notify_error text,
  notified_at timestamptz
);

create index if not exists jm_leads_created_idx on public.jm_leads (created_at desc);
create index if not exists jm_leads_ip_idx on public.jm_leads (ip_hash, created_at desc);
create index if not exists jm_leads_phone_idx on public.jm_leads (phone, created_at desc);

-- ---------------------------------------------------------------------------
-- Helpers (active admin = role admin in jm_accounts; same rule as admin chat)
-- ---------------------------------------------------------------------------

create or replace function public.jm_is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.jm_accounts a
    where a.id = auth.uid() and a.is_active and a.role = 'admin'
  );
$$;

-- True only for an object name that belongs to a lead which has no photo yet.
-- Used by the Storage insert policy so the public form can upload one photo
-- per lead without opening the bucket to arbitrary uploads.
create or replace function public.jm_lead_photo_upload_allowed(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.jm_leads l
    where l.photo_path is null
      and p_name is not null
      and char_length(p_name) <= 300
      and p_name !~ '(^|/)\.\.(/|$)'
      and p_name like ('leads/' || l.id::text || '/%')
      and char_length(split_part(p_name, '/', 3)) between 1 and 120
  );
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security: only active admins can read leads (in the admin page).
-- ---------------------------------------------------------------------------

alter table public.jm_leads enable row level security;
revoke all on public.jm_leads from anon, authenticated;
grant select on public.jm_leads to authenticated;

drop policy if exists jm_leads_select on public.jm_leads;
create policy jm_leads_select on public.jm_leads
  for select to authenticated
  using (public.jm_is_active_admin());

-- ---------------------------------------------------------------------------
-- Private Storage bucket for optional lead photos (one photo per lead)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'jm-lead-photos',
  'jm-lead-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists jm_lead_photos_insert on storage.objects;
create policy jm_lead_photos_insert on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'jm-lead-photos'
    and public.jm_lead_photo_upload_allowed(name)
  );

drop policy if exists jm_lead_photos_select on storage.objects;
create policy jm_lead_photos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'jm-lead-photos'
    and public.jm_is_active_admin()
  );

-- ---------------------------------------------------------------------------
-- RPC: submit a lead (called by the /api/lead Cloudflare Pages Function with
-- the public anon key). Returns the new lead id plus a per-lead token used to
-- attach its photo and record the email notification result.
-- ---------------------------------------------------------------------------

create or replace function public.jm_submit_lead(p_lead jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allowed_services text[] := array[
    'Lawn care',
    'Leaf removal',
    'Overgrowth removal',
    'Gutter cleaning',
    'Gutter guard installation',
    'Pressure washing',
    'House washing',
    'Roof washing',
    'Window cleaning',
    'Hedge and shrub trimming',
    'Moving',
    'Junking',
    'Not sure yet'
  ];
  v_name text;
  v_phone text;
  v_email text;
  v_location text;
  v_details text;
  v_timing text;
  v_services text[] := '{}';
  v_source text;
  v_page text;
  v_ip text;
  v_ua text;
  v_existing public.jm_leads%rowtype;
  v_id uuid;
  v_token uuid;
begin
  if p_lead is null or jsonb_typeof(p_lead) <> 'object' then
    raise exception 'Invalid request.';
  end if;

  v_name := btrim(coalesce(p_lead ->> 'name', ''));
  v_phone := btrim(coalesce(p_lead ->> 'phone', ''));
  v_email := lower(btrim(coalesce(p_lead ->> 'email', '')));
  v_location := btrim(coalesce(p_lead ->> 'location', ''));
  v_details := btrim(coalesce(p_lead ->> 'details', ''));
  v_timing := btrim(coalesce(p_lead ->> 'timing', ''));
  v_source := left(coalesce(nullif(btrim(coalesce(p_lead ->> 'source', '')), ''), 'request'), 40);
  v_page := left(nullif(btrim(coalesce(p_lead ->> 'page_url', '')), ''), 300);
  v_ip := left(nullif(btrim(coalesce(p_lead ->> 'ip_hash', '')), ''), 64);
  v_ua := left(nullif(btrim(coalesce(p_lead ->> 'user_agent', '')), ''), 300);

  if char_length(v_name) < 1 or char_length(v_name) > 120 then
    raise exception 'Enter your name.';
  end if;

  if v_phone !~ '^[0-9+(). \-xX]{7,30}$' or char_length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 7 then
    raise exception 'Enter a valid phone number.';
  end if;

  if v_email <> '' and (char_length(v_email) > 254 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$') then
    raise exception 'Enter a valid email address or leave it blank.';
  end if;

  if char_length(v_location) < 1 then
    raise exception 'Enter your address or neighborhood.';
  end if;

  if char_length(v_location) > 200 then
    raise exception 'Address or neighborhood is too long.';
  end if;

  if char_length(v_details) > 4000 then
    raise exception 'Details are too long (4000 characters max).';
  end if;

  if v_timing <> '' and v_timing not in ('As soon as possible', 'This week', 'Just getting a price') then
    raise exception 'Choose a valid timing.';
  end if;

  if p_lead ? 'services' and jsonb_typeof(p_lead -> 'services') = 'array' then
    select coalesce(array_agg(distinct btrim(s)), '{}')
      into v_services
      from jsonb_array_elements_text(p_lead -> 'services') as s
      where btrim(s) <> '';
  elsif p_lead ? 'services' and p_lead ->> 'services' is not null and jsonb_typeof(p_lead -> 'services') <> 'null' then
    raise exception 'Choose services from the list.';
  end if;

  if exists (select 1 from unnest(v_services) as s where s <> all(v_allowed_services)) then
    raise exception 'Choose services from the list.';
  end if;

  if v_ip is not null and (
    select count(*) from public.jm_leads l
    where l.ip_hash = v_ip and l.created_at > now() - interval '1 hour'
  ) >= 8 then
    raise exception 'Too many requests. Please call or text 816-955-1803.';
  end if;

  -- A double tap or quick resend within 90 seconds returns the same lead
  -- instead of creating (and emailing) a duplicate.
  select * into v_existing
  from public.jm_leads l
  where l.phone = v_phone
    and l.created_at > now() - interval '90 seconds'
  order by l.created_at desc
  limit 1;

  if found then
    return jsonb_build_object('id', v_existing.id, 'token', v_existing.submit_token, 'duplicate', true);
  end if;

  insert into public.jm_leads (
    name, phone, email, location, services, timing, details,
    source, page_url, ip_hash, user_agent
  ) values (
    v_name,
    v_phone,
    nullif(v_email, ''),
    nullif(v_location, ''),
    v_services,
    nullif(v_timing, ''),
    nullif(v_details, ''),
    v_source,
    v_page,
    v_ip,
    v_ua
  )
  returning id, submit_token into v_id, v_token;

  return jsonb_build_object('id', v_id, 'token', v_token, 'duplicate', false);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: attach the uploaded photo to a lead (requires the per-lead token)
-- ---------------------------------------------------------------------------

create or replace function public.jm_attach_lead_photo(
  p_lead_id uuid,
  p_token uuid,
  p_path text,
  p_file_name text,
  p_mime_type text,
  p_size_bytes bigint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lead public.jm_leads%rowtype;
  v_name text;
  v_mime text;
begin
  select * into v_lead
  from public.jm_leads l
  where l.id = p_lead_id
  for update;

  if not found or v_lead.submit_token <> p_token then
    raise exception 'Lead not found' using errcode = '42501';
  end if;

  if v_lead.photo_path is not null then
    raise exception 'A photo is already attached to this lead.';
  end if;

  v_mime := lower(btrim(coalesce(p_mime_type, '')));

  if p_path is null
     or char_length(p_path) > 300
     or split_part(p_path, '/', 1) <> 'leads'
     or split_part(p_path, '/', 2) <> p_lead_id::text
     or char_length(split_part(p_path, '/', 3)) < 1 then
    raise exception 'Invalid photo path.';
  end if;

  if v_mime not in ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif') then
    raise exception 'Invalid photo type.';
  end if;

  if p_size_bytes is null or p_size_bytes < 0 or p_size_bytes > 10485760 then
    raise exception 'Photo is too large.';
  end if;

  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'jm-lead-photos' and o.name = p_path
  ) then
    raise exception 'Photo upload not found.';
  end if;

  v_name := left(coalesce(nullif(btrim(coalesce(p_file_name, '')), ''), 'photo'), 200);

  update public.jm_leads
    set photo_path = p_path,
        photo_name = v_name,
        photo_mime_type = v_mime,
        photo_size_bytes = p_size_bytes
    where id = p_lead_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: record the email notification result for a lead (per-lead token)
-- ---------------------------------------------------------------------------

create or replace function public.jm_set_lead_notify(
  p_lead_id uuid,
  p_token uuid,
  p_status text,
  p_error text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_status not in ('pending', 'sent', 'failed', 'skipped', 'not_configured') then
    raise exception 'Invalid notification status.';
  end if;

  update public.jm_leads
    set notify_status = p_status,
        notify_error = left(nullif(btrim(coalesce(p_error, '')), ''), 500),
        notified_at = case
          when p_status in ('sent', 'failed', 'skipped', 'not_configured') then now()
          else notified_at
        end
    where id = p_lead_id and submit_token = p_token;

  if not found then
    raise exception 'Lead not found' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Execute privileges
-- ---------------------------------------------------------------------------

revoke all on function public.jm_is_active_admin() from public, anon, authenticated;
grant execute on function public.jm_is_active_admin() to authenticated;

revoke all on function public.jm_lead_photo_upload_allowed(text) from public, anon, authenticated;
grant execute on function public.jm_lead_photo_upload_allowed(text) to anon, authenticated;

revoke all on function public.jm_submit_lead(jsonb) from public, anon, authenticated;
grant execute on function public.jm_submit_lead(jsonb) to anon;

revoke all on function public.jm_attach_lead_photo(uuid, uuid, text, text, text, bigint) from public, anon, authenticated;
grant execute on function public.jm_attach_lead_photo(uuid, uuid, text, text, text, bigint) to anon;

revoke all on function public.jm_set_lead_notify(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.jm_set_lead_notify(uuid, uuid, text, text) to anon;

notify pgrst, 'reload schema';
