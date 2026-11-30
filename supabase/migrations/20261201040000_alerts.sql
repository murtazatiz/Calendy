-- Alerts on computers (issue #13, ADR 0003, D-106).
--   * Each person's time zone, kept up to date by their browser, so Alerts follow local time (D-026).
--   * Browsers that agreed to get Alerts (Web Push subscriptions), each person's own.
--   * A log of every Alert sent, keyed so each is sent exactly once.
--   * Snoozes: an Alert comes back later without changing the Reminder's date.
--   * Every minute, the database asks the web app's server to send whatever is due.

alter table public.profiles
  add column time_zone text not null default 'Asia/Kolkata' check (char_length(time_zone) between 1 and 64);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

comment on table public.push_subscriptions is 'Browsers where a person allowed Calendy''s notifications.';

alter table public.push_subscriptions enable row level security;

create policy "People see their own browsers"
on public.push_subscriptions for select to authenticated
using (person_id = (select auth.uid()));

create policy "People remove their own browsers"
on public.push_subscriptions for delete to authenticated
using (person_id = (select auth.uid()));

revoke all on public.push_subscriptions from anon;

-- Saving goes through this, so a browser handed from one person to another follows whoever
-- turned Alerts on last.
create function public.save_push_subscription(endpoint text, p256dh text, auth text, user_agent text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null or not exists (select 1 from public.profiles where id = me) then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  delete from public.push_subscriptions s where s.endpoint = save_push_subscription.endpoint;
  insert into public.push_subscriptions (person_id, endpoint, p256dh, auth, user_agent)
  values (me, save_push_subscription.endpoint, save_push_subscription.p256dh, save_push_subscription.auth, left(save_push_subscription.user_agent, 300));
end;
$$;

create table public.alert_log (
  key text primary key,
  reminder_id uuid references public.reminders (id) on delete cascade,
  person_id uuid references public.profiles (id) on delete cascade,
  fire_at timestamptz not null,
  sent_at timestamptz not null default now(),
  delivered smallint not null default 0
);

comment on table public.alert_log is 'Every Alert sent, so none is sent twice. Only the server reads it.';

alter table public.alert_log enable row level security;
revoke all on public.alert_log from anon, authenticated;

create table public.alert_snoozes (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reminder_id uuid not null references public.reminders (id) on delete cascade,
  occurrence date,
  until timestamptz not null,
  created_at timestamptz not null default now()
);

create index alert_snoozes_until_idx on public.alert_snoozes (until);

alter table public.alert_snoozes enable row level security;

create policy "People see their own snoozes"
on public.alert_snoozes for select to authenticated
using (person_id = (select auth.uid()));

create policy "People snooze Reminders they can see"
on public.alert_snoozes for insert to authenticated
with check (person_id = (select auth.uid()) and exists (select 1 from public.reminders r where r.id = reminder_id));

create policy "People cancel their own snoozes"
on public.alert_snoozes for delete to authenticated
using (person_id = (select auth.uid()));

revoke all on public.alert_snoozes from anon;

revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

/* ---------- every minute ---------- */

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- Asks the web app's server to send the Alerts that are due. The address and the shared
-- secret live in the Vault on the live project only; without them this does nothing.
create function public.alerts_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text;
  secret text;
begin
  select decrypted_secret into url from vault.decrypted_secrets where name = 'alerts_tick_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'alerts_tick_secret';
  if url is null or secret is null then
    return;
  end if;
  perform net.http_post(
    url := url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
end;
$$;

revoke execute on function public.alerts_tick() from public, anon, authenticated;

select cron.schedule('calendy-alerts', '* * * * *', 'select public.alerts_tick()');
