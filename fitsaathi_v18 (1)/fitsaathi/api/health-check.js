const { sendJson, supabaseAdmin, callLLM } = require("./_lib");

module.exports = async (req, res) => {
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

  const dbStatus = {};
  for (const t of tables) {
    const r = await supabaseAdmin(`${t}?select=*&limit=1`);
    dbStatus[t] = r.ok ? "ok" : `error_${r.status || "no_env"}`;
  }

  const aiTest = await callLLM({
    messages: [{ role: "user", content: "Reply with exactly: OK" }],
    maxTokens: 10
  });

  const razorpayConfigured = Boolean(
    (process.env.RAZORPAY_KEY_ID || "").trim() &&
    (process.env.RAZORPAY_KEY_SECRET || "").trim()
  );

  sendJson(res, 200, {
    supabase: dbStatus,
    allTablesReady: Object.values(dbStatus).every(v => v === "ok"),
    ai: aiTest.ok ? { ok: true, provider: aiTest.provider } : { ok: false, error: aiTest.error },
    razorpayConfigured
  });
};
