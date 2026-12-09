import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { PLANS } from "@/lib/plans";
import { getRazorpayConfig } from "@/lib/env";
import { getAuthenticatedUser, supabaseAdmin, timingSafeEqualHex } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const planId = String(body.planId || "pro_monthly");
  const plan = PLANS[planId];
  if (!plan) return NextResponse.json({ error: "Invalid planId" }, { status: 400 });

  const { keySecret } = getRazorpayConfig();
  const orderId = String(body.razorpay_order_id || "");
  const paymentId = String(body.razorpay_payment_id || "");
  const signature = String(body.razorpay_signature || "");
  const isDemo = Boolean(body.demoMode) && !keySecret && orderId.startsWith("order_demo_");

  if (!isDemo) {
    if (!keySecret) return NextResponse.json({ error: "RAZORPAY_KEY_SECRET not set" }, { status: 500 });
    if (!orderId || !paymentId || !signature) {
      return NextResponse.json({ error: "Missing Razorpay payment fields" }, { status: 400 });
    }
    const expected = crypto.createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
    if (!timingSafeEqualHex(expected, signature)) {
      return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
    }
  }

  const expiresAt = plan.days > 0 ? new Date(Date.now() + plan.days * 86400000).toISOString() : null;
  const user = await getAuthenticatedUser(req);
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

  return NextResponse.json({
    verified: true,
    demoMode: isDemo,
    planId,
    tier: plan.kind === "subscription" ? "pro" : undefined,
    expiresAt
  });
}
