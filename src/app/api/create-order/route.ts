import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { PLANS } from "@/lib/plans";
import { getRazorpayConfig } from "@/lib/env";
import { getAuthenticatedUser, supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const planId = String(body.planId || "pro_monthly");
  const plan = PLANS[planId];
  if (!plan) return NextResponse.json({ error: "Invalid planId" }, { status: 400 });

  const authUser = await getAuthenticatedUser(req);
  let finalAmount = plan.amount;
  const couponCode = String(body.couponCode || "").trim().toUpperCase();
  if (couponCode && plan.kind === "subscription") {
    const cr = await supabaseAdmin(`coupons?code=eq.${encodeURIComponent(couponCode)}&limit=1`);
    const c = cr.ok && Array.isArray(cr.data) && cr.data[0];
    const planMatches = !c?.plan_id || c.plan_id === planId || planId.startsWith("pro_");
    if (c && c.is_active && planMatches && Number(c.used_count || 0) < Number(c.max_uses || 0)) {
      const pct = Math.min(100, Math.max(1, Number(c.discount_pct || 0)));
      if (pct >= 100) {
        return NextResponse.json({ error: "Use /api/redeem-coupon for 100% free coupons." }, { status: 400 });
      }
      finalAmount = Math.max(100, Math.round((plan.amount * (100 - pct)) / 100));
    }
  }

  const { keyId, keySecret, enabled } = getRazorpayConfig();
  if (!enabled) {
    return NextResponse.json({
      demoMode: true,
      planId,
      planLabel: plan.label,
      order: {
        id: "order_demo_" + crypto.randomBytes(6).toString("hex"),
        amount: finalAmount,
        currency: "INR"
      },
      message: "Sandbox preview: configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel for live UPI/Card payments."
    });
  }

  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        amount: finalAmount,
        currency: "INR",
        receipt: `fs_${planId}_${Date.now()}`.slice(0, 40),
        notes: {
          planId,
          couponCode: couponCode || "",
          userId: String(authUser?.id || "guest")
        }
      })
    });
    const data = await r.json();
    if (!r.ok) {
      return NextResponse.json({ error: data.error?.description || "Razorpay order failed" }, { status: 502 });
    }
    return NextResponse.json({
      demoMode: false,
      keyId,
      planId,
      planLabel: plan.label,
      order: { id: data.id, amount: data.amount, currency: data.currency }
    });
  } catch {
    return NextResponse.json({ error: "Razorpay unreachable" }, { status: 502 });
  }
}
