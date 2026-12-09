import { NextRequest, NextResponse } from "next/server";
import {
  getAuthenticatedUser,
  isAdminUser,
  supabaseAdmin,
  supabaseAuthAdminDeleteUser
} from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user || !user.id) {
    return NextResponse.json({ error: "Sign in required to access Admin Panel." }, { status: 401 });
  }

  const allowed = await isAdminUser(user);
  if (!allowed) {
    return NextResponse.json({ error: "Admin permission required.", email: user.email || "" }, { status: 403 });
  }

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
      .filter((s: any) => s.status === "captured" || s.status === "active")
      .reduce((a: number, b: any) => a + Number(b.amount_paise || 0), 0) / 100
  );

  return NextResponse.json({
    adminEmail: user.email,
    adminId: user.id,
    couponsTableReady: couponsR.ok,
    stats: {
      totalUsers: profiles.length,
      proUsers: profiles.filter((p: any) => p.tier === "pro").length,
      activeCoupons: coupons.filter((c: any) => c.is_active).length,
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

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user || !user.id) {
    return NextResponse.json({ error: "Sign in required to access Admin Panel." }, { status: 401 });
  }
  const allowed = await isAdminUser(user);
  if (!allowed) {
    return NextResponse.json({ error: "Admin permission required.", email: user.email || "" }, { status: 403 });
  }

  const b = await req.json().catch(() => ({}));
  const action = String(b.action || "");

  if (action === "create_coupon") {
    const code = String(b.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (!code || code.length < 3) {
      return NextResponse.json({ error: "Coupon code must be at least 3 characters (A-Z, 0-9)." }, { status: 400 });
    }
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
    if (!r.ok) {
      return NextResponse.json({ error: "Failed to save coupon. Ensure schema.sql is executed in Supabase." }, { status: 502 });
    }
    return NextResponse.json({ saved: true, coupon: Array.isArray(r.data) ? r.data[0] : r.data });
  }

  if (action === "toggle_coupon") {
    const code = String(b.code || "").trim().toUpperCase();
    if (!code) return NextResponse.json({ error: "Missing coupon code" }, { status: 400 });
    const r = await supabaseAdmin(`coupons?code=eq.${encodeURIComponent(code)}`, {
      method: "PATCH",
      body: { is_active: Boolean(b.is_active) }
    });
    return NextResponse.json({ updated: r.ok }, { status: r.ok ? 200 : 502 });
  }

  if (action === "delete_coupon") {
    const code = String(b.code || "").trim().toUpperCase();
    if (!code) return NextResponse.json({ error: "Missing coupon code" }, { status: 400 });
    const r = await supabaseAdmin(`coupons?code=eq.${encodeURIComponent(code)}`, { method: "DELETE" });
    return NextResponse.json({ deleted: r.ok }, { status: r.ok ? 200 : 502 });
  }

  if (action === "set_user_tier" || action === "update_user") {
    const targetId = String(b.user_id || "").trim();
    if (!targetId) return NextResponse.json({ error: "Missing user_id" }, { status: 400 });

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString()
    };

    if (typeof b.name === "string" && b.name.trim()) {
      patch.name = b.name.trim().slice(0, 80);
    }
    if (typeof b.goal === "string") {
      patch.goal = b.goal.trim().slice(0, 60) || null;
    }
    if (b.tier === "pro" || b.tier === "free") {
      const tier = b.tier === "pro" ? "pro" : "free";
      const planId = tier === "pro" ? (b.plan_id === "pro_monthly" ? "pro_monthly" : "pro_yearly") : "free";
      const days = Math.max(1, Math.round(Number(b.days || (planId === "pro_yearly" ? 365 : 30))));
      patch.tier = tier;
      patch.plan_id = planId;
      patch.pro_expires_at = tier === "pro" ? new Date(Date.now() + days * 86400000).toISOString() : null;
    }
    if (typeof b.is_admin === "boolean") {
      if (targetId === user.id && b.is_admin === false) {
        return NextResponse.json({ error: "You cannot remove your own active admin role." }, { status: 400 });
      }
      patch.is_admin = b.is_admin;
    }

    const r = await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(targetId)}`, {
      method: "PATCH",
      body: patch
    });
    return NextResponse.json({ updated: r.ok }, { status: r.ok ? 200 : 502 });
  }

  if (action === "delete_user") {
    const targetId = String(b.user_id || "").trim();
    if (!targetId) return NextResponse.json({ error: "Missing user_id" }, { status: 400 });
    if (targetId === user.id) {
      return NextResponse.json({ error: "Cannot delete your own active admin account." }, { status: 400 });
    }
    const delAuth = await supabaseAuthAdminDeleteUser(targetId);
    await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(targetId)}`, { method: "DELETE" });
    return NextResponse.json({ deleted: delAuth.ok || delAuth.status === 404 });
  }

  return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
}
