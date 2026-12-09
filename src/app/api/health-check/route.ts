import { NextResponse } from "next/server";
import { getRazorpayConfig } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { callChatLLM } from "@/lib/ai";

export async function GET() {
  const tables = [
    "profiles",
    "workout_plans",
    "daily_logs",
    "hydration_logs",
    "subscriptions",
    "experts",
    "expert_bookings",
    "nearby_searches",
    "meal_logs",
    "coupons",
    "coupon_redemptions"
  ];

  const dbStatus: Record<string, string> = {};
  for (const t of tables) {
    const r = await supabaseAdmin(`${t}?select=*&limit=1`);
    dbStatus[t] = r.ok ? "ok" : `error_${r.status || "no_env"}`;
  }

  const aiTest = await callChatLLM({
    messages: [{ role: "user", content: "Reply with exactly: OK" }],
    maxTokens: 10
  });

  const rzp = getRazorpayConfig();

  return NextResponse.json(
    {
      supabase: dbStatus,
      allTablesReady: Object.values(dbStatus).every(v => v === "ok"),
      ai: aiTest.ok ? { ok: true, provider: aiTest.provider } : { ok: false, fallbackReady: true },
      razorpayConfigured: rzp.enabled
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
