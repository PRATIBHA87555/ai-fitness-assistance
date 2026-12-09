# FitSaathi Production Environment Variables (Vercel)

Add these environment variables in **Vercel Dashboard → Project → Settings → Environment Variables** to enable live cloud auth, database sync, AI coach, and Razorpay billing:

## 1. Supabase (Phase 1: Auth & Cloud Postgres Sync)
- `SUPABASE_URL` — Your Supabase Project URL (e.g. `https://xyzcompany.supabase.co`)
- `SUPABASE_ANON_KEY` — Public `anon` key from Supabase Project Settings → API
- `SUPABASE_SERVICE_ROLE_KEY` — Secret `service_role` key (server-only, used by `/api/verify-payment` & `/api/razorpay-webhook`)

> Run [`supabase/schema.sql`](supabase/schema.sql) once inside the Supabase SQL Editor to create all tables and Row-Level Security policies.

## 2. Razorpay (Phase 3: Subscriptions & Payments)
- `RAZORPAY_KEY_ID` — Razorpay API Key ID (`rzp_test_...` or `rzp_live_...`)
- `RAZORPAY_KEY_SECRET` — Razorpay API Key Secret (server-only)
- `RAZORPAY_WEBHOOK_SECRET` — Webhook secret for `/api/razorpay-webhook`

## 3. AI Coach Backend (Phase 4: Cloud LLM)
Configure **one** (or multiple for automatic fallback) of:
- `GEMINI_API_KEY` (Free tier available via Google AI Studio) — optional `AI_MODEL` (default: `gemini-2.5-flash`)
- `NVIDIA_API_KEY` (NVIDIA NIM, e.g. Llama 3.3) — optional `NVIDIA_MODEL` (default: `meta/llama-3.3-70b-instruct`)
- `AI_BASE_URL` + `AI_API_KEY` + `AI_MODEL` (Any OpenAI-compatible endpoint)
- `ANTHROPIC_API_KEY`

---
*Note: Without these keys set, FitSaathi automatically runs in **Preview / Sandbox Mode** using local browser storage, WebLLM/offline AI, and a sandbox Razorpay preview so every user flow remains testable.*
