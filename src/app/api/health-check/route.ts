import { NextResponse } from "next/server";
import { getRazorpayConfig } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { callChatLLM } from "@/lib/ai";

export async function GET(req: Request) {
  const withAi = new URL(req.url).searchParams.get("ai") === "1";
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

  // The live AI probe costs a model call, so it only runs when explicitly requested.
  const aiTest = withAi
    ? await callChatLLM({ messages: [{ role: "user", content: "Reply with exactly: OK" }], maxTokens: 16 })
    : { ok: false, provider: "not-checked" };

  const rzp = getRazorpayConfig();

  return NextResponse.json(
    {
      supabase: dbStatus,
      allTablesReady: Object.values(dbStatus).every(v => v === "ok"),
      ai: withAi ? (aiTest.ok ? { ok: true, provider: aiTest.provider } : { ok: false, fallbackReady: true }) : { checked: false, hint: "add ?ai=1" },
      razorpayConfigured: rzp.enabled
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
