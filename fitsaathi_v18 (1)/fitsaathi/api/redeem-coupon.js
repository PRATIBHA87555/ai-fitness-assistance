const { sendJson, readBody, getSupabaseUser, supabaseAdmin } = require("./_lib");

const FALLBACK_COUPONS = {
  FITFREE: { code: "FITFREE", plan_id: "pro_yearly", discount_pct: 100, duration_days: 30, max_uses: 500, used_count: 0, is_active: true },
  TEAMTEST: { code: "TEAMTEST", plan_id: "pro_yearly", discount_pct: 100, duration_days: 90, max_uses: 100, used_count: 0, is_active: true }
};

module.exports = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "POST only" });
  const b = await readBody(req);
  const code = String(b.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!code) return sendJson(res, 400, { error: "Please enter a coupon code." });

  const user = await getSupabaseUser(req);
  const lookup = await supabaseAdmin(`coupons?code=eq.${encodeURIComponent(code)}&limit=1`);

  let coupon = null;
  let usingDb = true;
  if (lookup.ok) {
    coupon = Array.isArray(lookup.data) && lookup.data[0];
  } else if (lookup.status === 404 && FALLBACK_COUPONS[code]) {
    coupon = FALLBACK_COUPONS[code];
    usingDb = false;
  }

  if (!coupon) return sendJson(res, 404, { error: "Invalid coupon code." });
  if (!coupon.is_active) return sendJson(res, 400, { error: "This coupon is currently paused or expired." });
  if (Number(coupon.used_count || 0) >= Number(coupon.max_uses || 0)) {
    return sendJson(res, 400, { error: "This coupon has reached its maximum usage limit." });
  }

  if (usingDb && user && user.id) {
    const prev = await supabaseAdmin(`coupon_redemptions?code=eq.${encodeURIComponent(code)}&user_id=eq.${encodeURIComponent(user.id)}&limit=1`);
    if (prev.ok && Array.isArray(prev.data) && prev.data.length) {
      return sendJson(res, 400, { error: "You have already redeemed this coupon code." });
    }
  }

  const pct = Math.min(100, Math.max(1, Number(coupon.discount_pct || 100)));
  if (pct < 100) {
    return sendJson(res, 200, {
      redeemed: false,
      freeBypass: false,
      code,
      discountPct: pct,
      planId: coupon.plan_id,
      message: `${pct}% discount coupon applied! Proceed to Razorpay checkout.`
    });
  }

  // 100% Free Bypass: Activate Pro immediately
  const days = Math.max(1, Number(coupon.duration_days || 30));
  const expiresAt = new Date(Date.now() + days * 86400000).toISOString();

  if (usingDb) {
    await supabaseAdmin(`coupons?code=eq.${encodeURIComponent(code)}`, {
      method: "PATCH",
      body: { used_count: Number(coupon.used_count || 0) + 1 }
    });
    if (user && user.id) {
      await supabaseAdmin("coupon_redemptions", {
        method: "POST",
        body: { code, user_id: user.id, user_email: user.email || null }
      });
    }
  }

  if (user && user.id) {
    await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(user.id)}`, {
      method: "PATCH",
      body: {
        tier: "pro",
        plan_id: coupon.plan_id || "pro_yearly",
        pro_expires_at: expiresAt,
        updated_at: new Date().toISOString()
      }
    });
    await supabaseAdmin("subscriptions", {
      method: "POST",
      body: {
        user_id: user.id,
        plan_id: coupon.plan_id || "pro_yearly",
        razorpay_order_id: `coupon_${code}`,
        razorpay_payment_id: `free_${code}_${Date.now()}`,
        amount_paise: 0,
        currency: "INR",
        status: "coupon_free",
        expires_at: expiresAt
      }
    });
  }

  return sendJson(res, 200, {
    redeemed: true,
    freeBypass: true,
    code,
    discountPct: 100,
    tier: "pro",
    planId: coupon.plan_id || "pro_yearly",
    durationDays: days,
    expiresAt,
    cloudSynced: Boolean(user && user.id)
  });
};
