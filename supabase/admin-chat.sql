-- JoeGetta MoBetta — private Admin chat backend (Supabase project snkmrmjqdkwkqkexhuvf)
-- Apply in the Supabase SQL editor or as a migration.
-- Security is enforced here (Postgres RLS + SECURITY DEFINER RPCs), not in the browser.
-- No secrets are stored in this file or in the website repo.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------

create table if not exists public.jm_accounts (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  role text not null default 'agent' check (role in ('admin', 'agent')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Joseph's existing account is the owner/admin. No other account is seeded.
insert into public.jm_accounts (id, email, display_name, role, is_active)
select u.id, lower(u.email), 'Joseph Goree', 'admin', true
from auth.users u
where lower(u.email) = 'joseph@joemobetta.com'
on conflict (id) do update set role = 'admin', email = excluded.email;

-- ---------------------------------------------------------------------------
-- Messages and image attachments
-- ---------------------------------------------------------------------------

create table if not exists public.jm_messages (
  id bigint generated always as identity primary key,
  sender_id uuid references auth.users(id) on delete set null,
  sender_name text not null,
  sender_role text not null check (sender_role in ('admin', 'agent')),
  kind text not null default 'text' check (kind in ('text', 'code', 'images')),
  body text,
  created_at timestamptz not null default now()
);

create index if not exists jm_messages_created_idx on public.jm_messages (created_at, id);

create table if not exists public.jm_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id bigint not null references public.jm_messages(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  created_at timestamptz not null default now()
);

create index if not exists jm_attachments_message_idx on public.jm_attachments (message_id);

-- ---------------------------------------------------------------------------
-- Private storage bucket for original image bytes (no resizing, no compression)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jm-admin-chat', 'jm-admin-chat', false, null, null)
on conflict (id) do update set public = false;

-- ---------------------------------------------------------------------------
-- Helper functions (run as table owner; only return yes/no about the caller)
-- ---------------------------------------------------------------------------

create or replace function public.jm_is_active_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.jm_accounts a
    where a.id = auth.uid() and a.is_active
  );
$$;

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

-- Only Joseph's account can create, disable, or remove accounts.
create or replace function public.jm_is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.jm_accounts a
    where a.id = auth.uid()
      and a.is_active
      and a.role = 'admin'
      and lower(a.email) = 'joseph@joemobetta.com'
  );
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.jm_accounts enable row level security;
alter table public.jm_messages enable row level security;
alter table public.jm_attachments enable row level security;

revoke all on public.jm_accounts, public.jm_messages, public.jm_attachments from anon, authenticated;
grant select on public.jm_accounts, public.jm_messages, public.jm_attachments to authenticated;

drop policy if exists jm_accounts_select on public.jm_accounts;
create policy jm_accounts_select on public.jm_accounts
  for select to authenticated
  using (public.jm_is_active_member() and (id = auth.uid() or public.jm_is_owner()));

drop policy if exists jm_messages_select on public.jm_messages;
create policy jm_messages_select on public.jm_messages
  for select to authenticated
  using (public.jm_is_active_member());

drop policy if exists jm_attachments_select on public.jm_attachments;
create policy jm_attachments_select on public.jm_attachments
  for select to authenticated
  using (public.jm_is_active_member());

-- Storage policies: any active account can read; uploads/deletes only in own folder.
drop policy if exists jm_chat_read on storage.objects;
create policy jm_chat_read on storage.objects
  for select to authenticated
  using (bucket_id = 'jm-admin-chat' and public.jm_is_active_member());

drop policy if exists jm_chat_insert on storage.objects;
create policy jm_chat_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'jm-admin-chat'
    and public.jm_is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists jm_chat_delete on storage.objects;
create policy jm_chat_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'jm-admin-chat'
    and public.jm_is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------------------------------------------------------------------------
-- Realtime publication (chat also polls every couple of seconds as a fallback)
-- ---------------------------------------------------------------------------

do $$
begin
  execute 'alter publication supabase_realtime add table public.jm_messages';
exception when duplicate_object then null;
end $$;

do $$
begin
  execute 'alter publication supabase_realtime add table public.jm_attachments';
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- RPC: current account (used after sign-in; empty result = not allowed)
-- ---------------------------------------------------------------------------

create or replace function public.jm_me()
returns table (id uuid, email text, display_name text, role text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select a.id, a.email, a.display_name, a.role, a.created_at
  from public.jm_accounts a
  where a.id = auth.uid() and a.is_active;
$$;

-- ---------------------------------------------------------------------------
-- RPC: post a message (text, code block, or images with original bytes already
-- uploaded to the jm-admin-chat bucket under the caller's own folder)
-- ---------------------------------------------------------------------------

create or replace function public.jm_post_message(
  p_kind text,
  p_body text default null,
  p_attachments jsonb default '[]'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  acct public.jm_accounts%rowtype;
  v_kind text := coalesce(nullif(btrim(p_kind), ''), 'text');
  v_body text := p_body;
  v_msg_id bigint;
  v_att jsonb;
  v_path text;
  v_name text;
  v_mime text;
  v_size bigint;
  v_clean_name text;
  v_clean_mime text;
begin
  select * into acct
  from public.jm_accounts a
  where a.id = auth.uid() and a.is_active;

  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  if v_kind not in ('text', 'code', 'images') then
    raise exception 'Invalid message kind';
  end if;

  if v_kind = 'images' then
    if p_attachments is null
       or jsonb_typeof(p_attachments) <> 'array'
       or jsonb_array_length(p_attachments) = 0 then
      raise exception 'Add at least one image';
    end if;
    if jsonb_array_length(p_attachments) > 50 then
      raise exception 'Too many images in one message (limit 50)';
    end if;
  else
    p_attachments := '[]'::jsonb;
    if v_body is null or char_length(btrim(v_body)) = 0 then
      raise exception 'Message is empty';
    end if;
  end if;

  insert into public.jm_messages (sender_id, sender_name, sender_role, kind, body)
  values (
    acct.id,
    acct.display_name,
    acct.role,
    v_kind,
    case
      when v_kind = 'images' then nullif(btrim(coalesce(v_body, '')), '')
      else v_body
    end
  )
  returning id into v_msg_id;

  if v_kind = 'images' then
    for v_att in select value from jsonb_array_elements(p_attachments) loop
      v_path := nullif(btrim(coalesce(v_att ->> 'storage_path', '')), '');
      v_clean_name := left(coalesce(nullif(btrim(v_att ->> 'file_name'), ''), 'image'), 255);
      v_clean_mime := left(lower(coalesce(v_att ->> 'mime_type', '')), 100);
      v_size := coalesce((v_att ->> 'size_bytes')::bigint, 0);

      if v_path is null
         or char_length(v_path) > 1024
         or split_part(v_path, '/', 1) <> acct.id::text then
        raise exception 'Invalid image path';
      end if;

      if v_clean_mime not like 'image/%' then
        raise exception 'Only image attachments are allowed';
      end if;

      if not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'jm-admin-chat' and o.name = v_path
      ) then
        raise exception 'Image upload not found';
      end if;

      insert into public.jm_attachments (message_id, storage_path, file_name, mime_type, size_bytes)
      values (v_msg_id, v_path, v_clean_name, v_clean_mime, greatest(v_size, 0));
    end loop;
  end if;

  return v_msg_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: account management (owner only)
-- ---------------------------------------------------------------------------

create or replace function public.jm_admin_create_account(
  p_email text,
  p_password text,
  p_display_name text,
  p_role text default 'agent'
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_name text := btrim(coalesce(p_display_name, ''));
  v_role text := coalesce(nullif(btrim(p_role), ''), 'agent');
  v_uid uuid := gen_random_uuid();
begin
  if not public.jm_is_owner() then
    raise exception 'Only the site owner can manage accounts' using errcode = '42501';
  end if;

  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Enter a valid email address';
  end if;

  if p_password is null or char_length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters';
  end if;

  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'Enter a display name (80 characters or less)';
  end if;

  if v_role not in ('agent', 'admin') then
    raise exception 'Role must be agent or admin';
  end if;

  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception 'An account with this email already exists';
  end if;

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin,
    is_sso_user,
    is_anonymous,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    email_change_token_current,
    phone_change,
    phone_change_token,
    reauthentication_token,
    created_at,
    updated_at
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_uid,
    'authenticated',
    'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('display_name', v_name, 'jm_admin_chat', true),
    false,
    false,
    false,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    now(),
    now()
  );

  -- auth.identities.email is a generated column in this project, so it is not
  -- inserted here; it comes from identity_data ->> 'email'.
  insert into auth.identities (
    id,
    provider_id,
    user_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  ) values (
    gen_random_uuid(),
    v_uid::text,
    v_uid,
    jsonb_build_object(
      'sub', v_uid::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false,
      'display_name', v_name
    ),
    'email',
    now(),
    now(),
    now()
  );

  insert into public.jm_accounts (id, email, display_name, role, is_active)
  values (v_uid, v_email, v_name, v_role, true)
  on conflict (id) do update
    set email = excluded.email,
        display_name = excluded.display_name,
        role = excluded.role,
        is_active = true;

  return v_uid;
end;
$$;

create or replace function public.jm_admin_set_account_active(
  p_account_id uuid,
  p_active boolean
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.jm_is_owner() then
    raise exception 'Only the site owner can manage accounts' using errcode = '42501';
  end if;

  if p_account_id is null
     or not exists (select 1 from public.jm_accounts a where a.id = p_account_id) then
    raise exception 'Account not found';
  end if;

  if p_account_id = auth.uid() then
    raise exception 'You cannot disable your own account';
  end if;

  update public.jm_accounts
    set is_active = coalesce(p_active, false)
    where id = p_account_id;

  update auth.users
    set banned_until = case
          when coalesce(p_active, false) then null
          else '2999-12-31 00:00:00+00'::timestamptz
        end,
        updated_at = now()
    where id = p_account_id;

  if not coalesce(p_active, false) then
    delete from auth.sessions where user_id = p_account_id;
  end if;
end;
$$;

create or replace function public.jm_admin_delete_account(p_account_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.jm_is_owner() then
    raise exception 'Only the site owner can manage accounts' using errcode = '42501';
  end if;

  if p_account_id is null then
    raise exception 'Account not found';
  end if;

  if p_account_id = auth.uid() then
    raise exception 'You cannot remove your own account';
  end if;

  if not exists (select 1 from public.jm_accounts a where a.id = p_account_id) then
    raise exception 'Account not found';
  end if;

  -- Cascades: auth.identities, auth.sessions, public.jm_accounts.
  -- Chat messages stay with the saved sender name; sender_id becomes null.
  delete from auth.users where id = p_account_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Execute privileges: only signed-in users can call these, and each function
-- checks the caller's account and role on the server.
-- ---------------------------------------------------------------------------

revoke all on function public.jm_is_active_member() from public, anon, authenticated;
revoke all on function public.jm_is_active_admin() from public, anon, authenticated;
revoke all on function public.jm_is_owner() from public, anon, authenticated;
revoke all on function public.jm_me() from public, anon, authenticated;
revoke all on function public.jm_post_message(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.jm_admin_create_account(text, text, text, text) from public, anon, authenticated;
revoke all on function public.jm_admin_set_account_active(uuid, boolean) from public, anon, authenticated;
revoke all on function public.jm_admin_delete_account(uuid) from public, anon, authenticated;

grant execute on function public.jm_is_active_member() to authenticated;
grant execute on function public.jm_is_active_admin() to authenticated;
grant execute on function public.jm_is_owner() to authenticated;
grant execute on function public.jm_me() to authenticated;
grant execute on function public.jm_post_message(text, text, jsonb) to authenticated;
grant execute on function public.jm_admin_create_account(text, text, text, text) to authenticated;
grant execute on function public.jm_admin_set_account_active(uuid, boolean) to authenticated;
grant execute on function public.jm_admin_delete_account(uuid) to authenticated;
