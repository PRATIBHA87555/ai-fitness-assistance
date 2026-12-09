-- FitSaathi Supabase Postgres Schema + Row-Level Security (RLS)
-- Run this inside Supabase Dashboard -> SQL Editor

create extension if not exists "pgcrypto";

-- 1. User Profiles & Subscription Tier
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  age int,
  gender text,
  height numeric,
  weight numeric,
  goal text,
  level text,
  days int,
  place text,
  activity text,
  conditions jsonb default '[]'::jsonb,
  diet text,
  allergy jsonb default '[]'::jsonb,
  notes text,
  tier text not null default 'free' check (tier in ('free', 'pro')),
  plan_id text not null default 'free',
  is_admin boolean not null default false,
  pro_expires_at timestamptz,
  location_city text,
  location_lat numeric,
  location_lng numeric,
  ai_credits_date date default current_date,
  ai_credits_used int not null default 0,
  updated_at timestamptz not null default now()
);

-- Safe migrations if profiles table already exists
alter table public.profiles add column if not exists plan_id text not null default 'free';
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles add column if not exists location_city text;
alter table public.profiles add column if not exists location_lat numeric;
alter table public.profiles add column if not exists location_lng numeric;

-- 2. Generated Workout & Meal Plans
create table if not exists public.workout_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kcal int,
  protein int,
  carbs int,
  fat int,
  bmi numeric,
  weight_status jsonb,
  week_schedule jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Daily Workout & Posture Rep Logs
create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  exercises jsonb not null default '{}'::jsonb,
  camera_reps jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

-- 4. Daily Hydration Logs
create table if not exists public.hydration_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  water_ml int not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

-- 5. Razorpay Subscriptions & Payments
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  plan_id text not null,
  razorpay_order_id text,
  razorpay_payment_id text unique,
  razorpay_subscription_id text,
  amount_paise int not null,
  currency text not null default 'INR',
  status text not null default 'created',
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

-- 6. Verified Doctors & Trainers Directory
create table if not exists public.experts (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('doctor', 'trainer')),
  name text not null,
  specialties text[] not null default '{}',
  languages text not null default 'Hindi, English',
  fee_inr int not null default 299,
  timings text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 7. Expert Consultation Bookings
create table if not exists public.expert_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  expert_id text not null,
  expert_name text not null,
  slot_time text not null,
  notes text,
  amount_inr int not null,
  payment_id text,
  status text not null default 'confirmed',
  created_at timestamptz not null default now()
);

-- 8. User Location & Nearby Searches History
create table if not exists public.nearby_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  city text,
  lat numeric,
  lng numeric,
  category text not null default 'all',
  results_count int not null default 0,
  created_at timestamptz not null default now()
);

-- 9. AI Food Photo & Calorie Logs
create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  meal_slot text not null default 'Meal',
  meal_title text not null,
  items jsonb not null default '[]'::jsonb,
  kcal int not null default 0,
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  verdict text,
  created_at timestamptz not null default now()
);

-- 10. Promo Coupons & Redemptions
create table if not exists public.coupons (
  code text primary key,
  plan_id text not null default 'pro_yearly' check (plan_id in ('pro_monthly', 'pro_yearly')),
  discount_pct int not null default 100 check (discount_pct between 1 and 100),
  duration_days int not null default 30,
  max_uses int not null default 100,
  used_count int not null default 0,
  is_active boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.coupons(code) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  user_email text,
  created_at timestamptz not null default now(),
  unique (code, user_id)
);

-- Seed a starter discount coupon. Create free-Pro test codes privately from the Admin Panel;
-- never commit 100%-off codes to the repo.
insert into public.coupons (code, plan_id, discount_pct, duration_days, max_uses, note) values
  ('PRO50', 'pro_monthly', 50, 30, 200, '50% launch discount on Pro Monthly')
on conflict (code) do nothing;

-- Enable Row-Level Security
alter table public.profiles enable row level security;
alter table public.workout_plans enable row level security;
alter table public.daily_logs enable row level security;
alter table public.hydration_logs enable row level security;
alter table public.subscriptions enable row level security;
alter table public.experts enable row level security;
alter table public.expert_bookings enable row level security;
alter table public.nearby_searches enable row level security;
alter table public.meal_logs enable row level security;
alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security;

-- Policies: Users can read/write only their own rows (drop if re-running)
drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users manage own plan" on public.workout_plans;
create policy "Users manage own plan" on public.workout_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own daily logs" on public.daily_logs;
create policy "Users manage own daily logs" on public.daily_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own hydration" on public.hydration_logs;
create policy "Users manage own hydration" on public.hydration_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users view own subscriptions" on public.subscriptions;
create policy "Users view own subscriptions" on public.subscriptions
  for select using (auth.uid() = user_id);

drop policy if exists "Public read active experts" on public.experts;
create policy "Public read active experts" on public.experts
  for select using (is_active = true);

drop policy if exists "Users manage own bookings" on public.expert_bookings;
create policy "Users manage own bookings" on public.expert_bookings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own nearby searches" on public.nearby_searches;
create policy "Users manage own nearby searches" on public.nearby_searches
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own meal logs" on public.meal_logs;
create policy "Users manage own meal logs" on public.meal_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------
-- Security: lock privileged profile columns (see supabase/migrations/)
-- ---------------------------------------------------------------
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

