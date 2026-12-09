import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const code = String(b.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!code) return NextResponse.json({ error: "Please enter a coupon code." }, { status: 400 });

  const user = await getAuthenticatedUser(req);
  const lookup = await supabaseAdmin(`coupons?code=eq.${encodeURIComponent(code)}&limit=1`);

  if (!lookup.ok) {
    return NextResponse.json({ error: "Coupons are unavailable right now. Try again in a minute." }, { status: 503 });
  }
  const coupon: any = Array.isArray(lookup.data) ? lookup.data[0] : null;
  const usingDb = true;

  if (!coupon) return NextResponse.json({ error: "That coupon code doesn't exist. Check the spelling." }, { status: 404 });
  if (!coupon.is_active) return NextResponse.json({ error: "This coupon is currently paused or expired." }, { status: 400 });
  if (Number(coupon.used_count || 0) >= Number(coupon.max_uses || 0)) {
    return NextResponse.json({ error: "This coupon has reached its maximum usage limit." }, { status: 400 });
  }

  if (usingDb && user && user.id) {
    const prev = await supabaseAdmin(
      `coupon_redemptions?code=eq.${encodeURIComponent(code)}&user_id=eq.${encodeURIComponent(user.id)}&limit=1`
    );
    if (prev.ok && Array.isArray(prev.data) && prev.data.length) {
      return NextResponse.json({ error: "You have already redeemed this coupon code." }, { status: 400 });
    }
  }

  const pct = Math.min(100, Math.max(1, Number(coupon.discount_pct || 100)));
  // Free-Pro codes are tied to an account: guests could otherwise burn every use
  // and unlock Pro only in their own browser.
  if (pct >= 100 && !(user && user.id)) {
    return NextResponse.json({ error: "Sign in first, then apply this code to unlock Pro on your account.", needsAuth: true }, { status: 401 });
  }
  if (pct < 100) {
    return NextResponse.json({
      redeemed: false,
      freeBypass: false,
      code,
      discountPct: pct,
      planId: coupon.plan_id,
      message: `${pct}% discount coupon applied! Proceed to Razorpay checkout.`
    });
  }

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

  return NextResponse.json({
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
}
