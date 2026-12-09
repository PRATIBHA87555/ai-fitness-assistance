# FitSaathi AI (Next.js + Supabase Edition)

AI fitness coach for India built with **Next.js 15 App Router**, **Supabase SSR (`@supabase/ssr`)**, **Gemini** (chat, vision, speech-to-text and neural Hindi/English text-to-speech), **MediaPipe Pose** and **Razorpay**.

## Key Routes
- `/`: Overview with the live "condition swap" workout demo
- `/today`: Daily dashboard: today's session with guided workout, food ring, water, weight, quick actions
- `/plan`: Plan wizard and weekly plan (workouts, Indian meals, health adjustments, guided sessions)
- `/scanner`: Meal photo or text scanner with portion adjustment, health alerts and a 7-day chart
- `/progress`: Weekly ring, burn chart, 5-week heatmap, weight trend, water and food averages
- `/nutrition`: Sortable Indian protein table and kitchen swaps
- `/calculator`: Calories and macros, Asian BMI gauge, heart-rate zones
- `/demos`: Exercise videos with Pro gating (one free Pro preview a day)
- `/experts`: Nearby physios, doctors, gyms, yoga, dietitians, hospitals, labs, pharmacies and parks (GPS or city/pincode, radius, map)
- `/pricing`: Free / Pro Monthly / Pro Annual (one-time payments, no auto-renewal) and coupons
- `/profile`: Membership, health profile, sync, data export, clear device
- `/admin`: Users, coupons and payments with CSV export
- `/auth/callback`: Supabase OAuth PKCE / magic link callback

## Environment
| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Coach, food vision, voice transcription, neural voice |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Auth and cloud sync |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Payments |
| `GOOGLE_PLACES_API_KEY` (optional) | Richer nearby results with ratings; OpenStreetMap is used otherwise |
| `AI_API_KEY` + `AI_BASE_URL`, `NVIDIA_API_KEY`, `ANTHROPIC_API_KEY` (optional) | Extra chat fallbacks |

## Database
Run `supabase/schema.sql` once, then every file in `supabase/migrations/` in order, in the Supabase SQL editor.
The migration `2026_12_10_lock_privileged_profile_columns.sql` is required: it stops users from editing their own
`tier`, `is_admin` and `pro_expires_at`, locks the coupon tables, adds `weight_logs`, and pauses the old public test coupons.
