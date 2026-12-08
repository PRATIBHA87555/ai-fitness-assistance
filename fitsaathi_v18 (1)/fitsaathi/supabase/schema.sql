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
  pro_expires_at timestamptz,
  ai_credits_date date default current_date,
  ai_credits_used int not null default 0,
  updated_at timestamptz not null default now()
);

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

-- Enable Row-Level Security
alter table public.profiles enable row level security;
alter table public.workout_plans enable row level security;
alter table public.daily_logs enable row level security;
alter table public.hydration_logs enable row level security;
alter table public.subscriptions enable row level security;
alter table public.experts enable row level security;
alter table public.expert_bookings enable row level security;

-- Policies: Users can read/write only their own rows
create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users manage own plan" on public.workout_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own daily logs" on public.daily_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own hydration" on public.hydration_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users view own subscriptions" on public.subscriptions
  for select using (auth.uid() = user_id);

create policy "Public read active experts" on public.experts
  for select using (is_active = true);

create policy "Users manage own bookings" on public.expert_bookings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
