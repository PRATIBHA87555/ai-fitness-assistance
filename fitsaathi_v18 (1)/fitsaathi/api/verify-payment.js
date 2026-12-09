const crypto = require("crypto");
const { PLANS, sendJson, readBody, getSupabaseUser, supabaseAdmin, timingSafeEqualHex } = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "POST only" });
  const body = await readBody(req);
  const planId = String(body.planId || "pro_monthly");
  const plan = PLANS[planId];
  if (!plan) return sendJson(res, 400, { error: "Invalid planId" });

  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  const orderId = String(body.razorpay_order_id || "");
  const paymentId = String(body.razorpay_payment_id || "");
  const signature = String(body.razorpay_signature || "");
  const isDemo = Boolean(body.demoMode) && !keySecret && orderId.startsWith("order_demo_");

  if (!isDemo) {
    if (!keySecret) return sendJson(res, 500, { error: "RAZORPAY_KEY_SECRET not set" });
    if (!orderId || !paymentId || !signature) {
      return sendJson(res, 400, { error: "Missing Razorpay payment fields" });
    }
    const expected = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    if (!timingSafeEqualHex(expected, signature)) {
      return sendJson(res, 400, { error: "Invalid payment signature" });
    }
  }

  const expiresAt = plan.days > 0
    ? new Date(Date.now() + plan.days * 86400000).toISOString()
    : null;

  // Persist verified payment and upgrade user tier in Supabase if authenticated
  const user = await getSupabaseUser(req);
  if (user && user.id) {
    if (plan.kind === "subscription") {
      await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        body: {
          tier: "pro",
          plan_id: planId,
          pro_expires_at: expiresAt,
          updated_at: new Date().toISOString()
        }
      });
    }
    await supabaseAdmin("subscriptions", {
      method: "POST",
      body: {
        user_id: user.id,
        plan_id: planId,
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId || `pay_demo_${Date.now()}`,
        amount_paise: plan.amount,
        currency: "INR",
        status: isDemo ? "demo_active" : "captured",
        expires_at: expiresAt
      }
    });
  }

  return sendJson(res, 200, {
    verified: true,
    demoMode: isDemo,
    planId,
    tier: plan.kind === "subscription" ? "pro" : undefined,
    expiresAt
  });
};
