const { sendJson, readBody, getSupabaseUser, supabaseAdmin, isAdminUser } = require("./_lib");

module.exports = async (req, res) => {
  const user = await getSupabaseUser(req);
  if (!user || !user.id) {
    return sendJson(res, 401, { error: "Sign in required to access Admin Panel." });
  }

  const allowed = await isAdminUser(user);
  if (!allowed) {
    return sendJson(res, 403, {
      error: "Admin permission required.",
      email: user.email || ""
    });
  }

  if (req.method === "GET") {
    const [profilesR, couponsR, subsR, bookingsR, mealsR] = await Promise.all([
      supabaseAdmin("profiles?select=id,email,name,goal,tier,plan_id,is_admin,pro_expires_at,location_city,ai_credits_used,updated_at&order=updated_at.desc&limit=100"),
      supabaseAdmin("coupons?select=*&order=created_at.desc"),
      supabaseAdmin("subscriptions?select=*&order=created_at.desc&limit=50"),
      supabaseAdmin("expert_bookings?select=*&order=created_at.desc&limit=50"),
      supabaseAdmin("meal_logs?select=id,log_date,meal_title,kcal,created_at&order=created_at.desc&limit=50")
    ]);

    const profiles = Array.isArray(profilesR.data) ? profilesR.data : [];
    const coupons = Array.isArray(couponsR.data) ? couponsR.data : [];
    const subs = Array.isArray(subsR.data) ? subsR.data : [];
    const bookings = Array.isArray(bookingsR.data) ? bookingsR.data : [];
    const meals = Array.isArray(mealsR.data) ? mealsR.data : [];

    const totalRevenueInr = Math.round(
      subs
        .filter(s => s.status === "captured" || s.status === "active")
        .reduce((a, b) => a + Number(b.amount_paise || 0), 0) / 100
    );

    return sendJson(res, 200, {
      adminEmail: user.email,
      couponsTableReady: couponsR.ok,
      stats: {
        totalUsers: profiles.length,
        proUsers: profiles.filter(p => p.tier === "pro").length,
        activeCoupons: coupons.filter(c => c.is_active).length,
        totalRevenueInr,
        totalBookings: bookings.length,
        totalMealsScanned: meals.length
      },
      profiles,
      coupons,
      subscriptions: subs,
      bookings
    });
  }

  if (req.method === "POST") {
    const b = await readBody(req);
    const action = String(b.action || "");

    if (action === "create_coupon") {
      const code = String(b.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
      if (!code || code.length < 3) return sendJson(res, 400, { error: "Coupon code must be at least 3 characters (A-Z, 0-9)." });
      const planId = b.plan_id === "pro_monthly" ? "pro_monthly" : "pro_yearly";
      const discountPct = Math.min(100, Math.max(1, Math.round(Number(b.discount_pct || 100))));
      const durationDays = Math.min(1095, Math.max(1, Math.round(Number(b.duration_days || 30))));
      const maxUses = Math.min(100000, Math.max(1, Math.round(Number(b.max_uses || 100))));
      const note = String(b.note || "").slice(0, 140);

      const r = await supabaseAdmin("coupons", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=representation",
        body: { code, plan_id: planId, discount_pct: discountPct, duration_days: durationDays, max_uses: maxUses, is_active: true, note }
      });
      if (!r.ok) return sendJson(res, 502, { error: "Failed to save coupon. Ensure schema.sql is executed in Supabase." });
      return sendJson(res, 200, { saved: true, coupon: Array.isArray(r.data) ? r.data[0] : r.data });
    }

    if (action === "toggle_coupon") {
      const code = String(b.code || "").trim().toUpperCase();
      if (!code) return sendJson(res, 400, { error: "Missing coupon code" });
      const r = await supabaseAdmin(`coupons?code=eq.${encodeURIComponent(code)}`, {
        method: "PATCH",
        body: { is_active: Boolean(b.is_active) }
      });
      return sendJson(res, r.ok ? 200 : 502, { updated: r.ok });
    }

    if (action === "delete_coupon") {
      const code = String(b.code || "").trim().toUpperCase();
      if (!code) return sendJson(res, 400, { error: "Missing coupon code" });
      const r = await supabaseAdmin(`coupons?code=eq.${encodeURIComponent(code)}`, { method: "DELETE" });
      return sendJson(res, r.ok ? 200 : 502, { deleted: r.ok });
    }

    if (action === "set_user_tier") {
      const targetId = String(b.user_id || "").trim();
      if (!targetId) return sendJson(res, 400, { error: "Missing user_id" });
      const tier = b.tier === "pro" ? "pro" : "free";
      const planId = tier === "pro" ? (b.plan_id === "pro_monthly" ? "pro_monthly" : "pro_yearly") : "free";
      const days = Math.max(1, Math.round(Number(b.days || (planId === "pro_yearly" ? 365 : 30))));
      const expiresAt = tier === "pro" ? new Date(Date.now() + days * 86400000).toISOString() : null;

      const patch = {
        tier,
        plan_id: planId,
        pro_expires_at: expiresAt,
        updated_at: new Date().toISOString()
      };
      if (typeof b.is_admin === "boolean") patch.is_admin = b.is_admin;

      const r = await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(targetId)}`, {
        method: "PATCH",
        body: patch
      });
      return sendJson(res, r.ok ? 200 : 502, { updated: r.ok });
    }

    return sendJson(res, 400, { error: "Unknown admin action" });
  }

  return sendJson(res, 405, { error: "Method not allowed" });
};
