-- Game progress on every device (30.11./1.12.2026): Safari and the home-screen web app (and any other device)
-- share one saved state. Each linked group of devices holds a secret key (only its sha256 is stored).
-- Pairing: one device shows a 6-character code (15 minutes), the other enters it and receives the key.
-- Tables are closed (RLS, no policies); only the security-definer functions below touch them.

create table if not exists public.sync_states (
  key_hash text primary key,
  data jsonb not null default '{}'::jsonb,
  version integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.sync_states enable row level security;

create table if not exists public.sync_codes (
  code text primary key,
  sync_key text not null,
  expires_at timestamptz not null
);
alter table public.sync_codes enable row level security;

create or replace function public.sync_hash(p_key text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p_key, 'sha256'), 'hex')
$$;

-- current state of a group (empty with version 0 if nothing was saved yet)
create or replace function public.sync_get(p_key text) returns table (data jsonb, version integer)
language plpgsql security definer set search_path = '' as $$
begin
  if p_key is null or length(p_key) < 32 then raise exception 'bad key'; end if;
  return query select s.data, s.version from public.sync_states s where s.key_hash = public.sync_hash(p_key);
  if not found then return query select '{}'::jsonb, 0; end if;
end $$;

-- save if nobody else saved in between (p_version = the version that was read); returns the new version or -1
create or replace function public.sync_put(p_key text, p_data jsonb, p_version integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare h text := public.sync_hash(p_key); v integer;
begin
  if p_key is null or length(p_key) < 32 then raise exception 'bad key'; end if;
  if octet_length(p_data::text) > 400000 then raise exception 'too large'; end if;
  if p_version = 0 then
    insert into public.sync_states (key_hash, data, version) values (h, p_data, 1)
      on conflict (key_hash) do nothing;
    if found then return 1; end if;
    return -1;
  end if;
  update public.sync_states set data = p_data, version = version + 1, updated_at = now()
    where key_hash = h and version = p_version returning version into v;
  return coalesce(v, -1);
end $$;

-- a fresh pairing code for this group (old codes of the group are dropped)
create or replace function public.sync_code_create(p_key text) returns text
language plpgsql security definer set search_path = '' as $$
declare c text; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i integer;
begin
  if p_key is null or length(p_key) < 32 then raise exception 'bad key'; end if;
  delete from public.sync_codes where sync_key = p_key or expires_at < now();
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    begin
      insert into public.sync_codes (code, sync_key, expires_at) values (c, p_key, now() + interval '15 minutes');
      return c;
    exception when unique_violation then
      -- try another code
    end;
  end loop;
end $$;

-- the key behind a code (the code is used up); null if wrong or expired
create or replace function public.sync_code_redeem(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  delete from public.sync_codes
    where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) and expires_at > now()
    returning sync_key into k;
  return k;
end $$;

revoke all on function public.sync_get(text), public.sync_put(text, jsonb, integer),
  public.sync_code_create(text), public.sync_code_redeem(text) from public;
grant execute on function public.sync_get(text), public.sync_put(text, jsonb, integer),
  public.sync_code_create(text), public.sync_code_redeem(text) to anon, authenticated;
