-- Calendy invites (issue #4, D-034, D-044, D-083): while Calendy is invite-only, a new person
-- can set up their account only after opening an invite link from the Admin.
--   * Only the Admin creates, sees and revokes invites.
--   * Each link works once and expires after 7 days. Only a hash of its secret is stored.
--   * People who already have a profile are unaffected.

create table public.admins (
  person_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.admins is 'Calendy''s Admin: the only people who can invite new people onto Calendy.';

-- The owner was the first person on Calendy, and is its Admin (D-034).
insert into public.admins (person_id)
select id from public.profiles order by created_at limit 1;

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid unique references auth.users (id) on delete set null,
  used_at timestamptz,
  revoked_at timestamptz
);

comment on table public.invites is 'Invite links to Calendy. The link''s secret is never stored, only its SHA-256 hash.';

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where person_id = (select auth.uid()));
$$;

alter table public.admins enable row level security;
alter table public.invites enable row level security;

create policy "The Admin can see who the Admins are"
on public.admins for select
to authenticated
using (public.is_admin());

create policy "The Admin can see invites"
on public.invites for select
to authenticated
using (public.is_admin());

revoke all on public.admins, public.invites from anon, authenticated;
grant select on public.admins, public.invites to authenticated;

create function public.invite_hash(token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(extensions.digest(convert_to(token, 'UTF8'), 'sha256'), 'hex');
$$;

-- Makes an invite and returns its secret, which is shown once and never stored.
-- Used by create_invite below, and by the automatic tests (as the service role).
create function public.issue_invite(by_person uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
begin
  insert into public.invites (token_hash, created_by) values (public.invite_hash(token), by_person);
  return token;
end;
$$;

create function public.create_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the Admin can invite people to Calendy' using errcode = '42501';
  end if;
  return public.issue_invite((select auth.uid()));
end;
$$;

create function public.revoke_invite(invite uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the Admin can revoke invites' using errcode = '42501';
  end if;
  update public.invites set revoked_at = now()
  where id = invite and used_by is null and revoked_at is null;
end;
$$;

-- The invites the signed-in Admin created, newest first, with who used each one.
create function public.list_invites()
returns table (
  id uuid,
  created_at timestamptz,
  expires_at timestamptz,
  used_at timestamptz,
  revoked_at timestamptz,
  used_by_name text,
  used_by_username text
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.created_at, i.expires_at, i.used_at, i.revoked_at, p.name, p.username
  from public.invites i
  left join public.profiles p on p.id = i.used_by
  where public.is_admin() and i.created_by = (select auth.uid())
  order by i.created_at desc;
$$;

-- Where an invite link stands: 'valid', 'used', 'expired', 'revoked' or 'unknown'.
-- Anyone may ask (the secret is long and random), so the sign-in screens can explain.
create function public.invite_status(token text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select case
       when revoked_at is not null then 'revoked'
       when used_by is not null then 'used'
       when expires_at <= now() then 'expired'
       else 'valid'
     end
     from public.invites where token_hash = public.invite_hash(token)),
    'unknown');
$$;

-- Whether the signed-in person may set up their account: they're the Admin, or they
-- already used an invite. Profiles can only be created when this is true.
create function public.may_join()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    or exists (select 1 from public.invites where used_by = (select auth.uid()));
$$;

-- Uses an invite for the signed-in person. Returns 'ok', or why it can't be used
-- ('used', 'expired', 'revoked', 'unknown'). Using a second invite is never needed.
create function public.redeem_invite(token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  status text;
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if public.may_join() then
    return 'ok';
  end if;
  update public.invites set used_by = me, used_at = now()
  where token_hash = public.invite_hash(token)
    and used_by is null and revoked_at is null and expires_at > now();
  if found then
    return 'ok';
  end if;
  status := public.invite_status(token);
  return case when status = 'valid' then 'used' else status end;
end;
$$;

-- New profiles need an invite (existing people keep theirs).
drop policy "People can create their own profile" on public.profiles;

create policy "Invited people can create their own profile"
on public.profiles for insert
to authenticated
with check (id = (select auth.uid()) and public.may_join());

revoke execute on function
  public.is_admin(),
  public.invite_hash(text),
  public.issue_invite(uuid),
  public.create_invite(),
  public.revoke_invite(uuid),
  public.list_invites(),
  public.invite_status(text),
  public.may_join(),
  public.redeem_invite(text)
from public, anon, authenticated;

grant execute on function
  public.is_admin(),
  public.create_invite(),
  public.revoke_invite(uuid),
  public.list_invites(),
  public.invite_status(text),
  public.may_join(),
  public.redeem_invite(text)
to authenticated;

grant execute on function public.invite_status(text) to anon;
grant execute on function public.issue_invite(uuid) to service_role;
