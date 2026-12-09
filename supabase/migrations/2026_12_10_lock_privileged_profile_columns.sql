-- FitSaathi security fix: stop users from granting themselves Pro or Admin.
--
-- The "Users manage own profile" RLS policy allows any signed-in user to UPDATE
-- their own profiles row from the browser (the anon key is public). Without this
-- trigger, a user could run, in the browser console:
--     supabase.from('profiles').update({ is_admin: true, tier: 'pro' }).eq('id', myId)
-- and gain the Admin Panel (user deletion, coupons) plus free Pro.
--
-- This trigger keeps the privileged columns unchanged unless the write comes from
-- the service role (our API routes) or a direct SQL session (dashboard / migrations).
--
-- Run once in Supabase Dashboard -> SQL Editor. Safe to re-run.

create or replace function public.fs_protect_privileged_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
                            (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'));
begin
  -- Service role (server routes) and direct SQL sessions (no JWT) may change anything.
  if jwt_role is null or jwt_role = 'service_role' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.tier := 'free';
    new.plan_id := 'free';
    new.is_admin := false;
    new.pro_expires_at := null;
    new.ai_credits_used := 0;
    return new;
  end if;

  -- UPDATE by an end user: silently keep the privileged values as they were.
  new.tier := old.tier;
  new.plan_id := old.plan_id;
  new.is_admin := old.is_admin;
  new.pro_expires_at := old.pro_expires_at;
  new.ai_credits_used := old.ai_credits_used;
  new.ai_credits_date := old.ai_credits_date;
  return new;
end;
$$;

drop trigger if exists fs_protect_privileged_profile_columns on public.profiles;
create trigger fs_protect_privileged_profile_columns
  before insert or update on public.profiles
  for each row execute function public.fs_protect_privileged_profile_columns();

-- Coupons and redemptions must only be readable/writable by the server (service role).
-- RLS is enabled with no policies, which already denies anon/auth access; this is explicit.
revoke all on public.coupons from anon, authenticated;
revoke all on public.coupon_redemptions from anon, authenticated;

-- Body-weight history (new "Progress -> Weight" tracker).
create table if not exists public.weight_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  weight_kg numeric not null check (weight_kg between 20 and 300),
  updated_at timestamptz not null default now(),
  primary key (user_id, log_date)
);
alter table public.weight_logs enable row level security;
drop policy if exists "Users manage own weight logs" on public.weight_logs;
create policy "Users manage own weight logs" on public.weight_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- The seed file published two 100%-off codes (FITFREE, TEAMTEST) in a public repo.
-- Anyone who reads the repo can unlock Pro. Pause them (re-enable from the Admin Panel
-- or replace with private codes if you still need them for testing):
update public.coupons set is_active = false where code in ('FITFREE', 'TEAMTEST');
