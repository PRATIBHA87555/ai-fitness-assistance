import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { PLANS } from "@/lib/plans";
import { getRazorpayConfig } from "@/lib/env";
import { getAuthenticatedUser, supabaseAdmin, timingSafeEqualHex } from "@/lib/supabase/server";

/**
 * Verifies a Razorpay checkout and grants Pro.
 * Security: the plan and amount come from the Razorpay order (created server-side),
 * never from the request body, so a cheaper order can't be redeemed as a pricier plan.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { keyId, keySecret } = getRazorpayConfig();
  const orderId = String(body.razorpay_order_id || "");
  const paymentId = String(body.razorpay_payment_id || "");
  const signature = String(body.razorpay_signature || "");
  const isDemo = Boolean(body.demoMode) && !keySecret && orderId.startsWith("order_demo_");

  let planId = String(body.planId || "pro_monthly");
  let amountPaise = 0;

  if (!isDemo) {
    if (!keySecret) return NextResponse.json({ error: "Payments are not configured." }, { status: 500 });
    if (!orderId || !paymentId || !signature) {
      return NextResponse.json({ error: "Missing Razorpay payment fields" }, { status: 400 });
    }
    const expected = crypto.createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
    if (!timingSafeEqualHex(expected, signature)) {
      return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
    }

    // Trust the order we created, not the client.
    try {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const r = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
        headers: { Authorization: `Basic ${auth}` },
        cache: "no-store"
      });
      if (!r.ok) return NextResponse.json({ error: "Could not confirm order with Razorpay" }, { status: 502 });
      const order = await r.json();
      const orderPlan = String(order?.notes?.planId || "");
      if (!PLANS[orderPlan]) return NextResponse.json({ error: "Order has no valid plan" }, { status: 400 });
      planId = orderPlan;
      amountPaise = Number(order.amount_paid || order.amount || 0);
    } catch {
      return NextResponse.json({ error: "Razorpay unreachable" }, { status: 502 });
    }
  }

  const plan = PLANS[planId];
  if (!plan) return NextResponse.json({ error: "Invalid planId" }, { status: 400 });
  if (!amountPaise) amountPaise = plan.amount;

  const user = await getAuthenticatedUser(req);
  let expiresAt: string | null = null;

  if (plan.kind === "subscription") {
    // Extend from the current expiry if the user is already Pro, so renewals never lose days.
    let startMs = Date.now();
    if (user?.id) {
      const cur = await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(user.id)}&select=tier,pro_expires_at`);
      const row = Array.isArray(cur.data) ? cur.data[0] : null;
      const curExp = row?.tier === "pro" && row?.pro_expires_at ? new Date(row.pro_expires_at).getTime() : 0;
      if (curExp > startMs) startMs = curExp;
    }
    expiresAt = new Date(startMs + plan.days * 86400000).toISOString();
  }

  if (user && user.id) {
    if (plan.kind === "subscription") {
      await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        body: { tier: "pro", plan_id: planId, pro_expires_at: expiresAt, updated_at: new Date().toISOString() }
      });
    }
    await supabaseAdmin("subscriptions", {
      method: "POST",
      prefer: "resolution=ignore-duplicates",
      body: {
        user_id: user.id,
        plan_id: planId,
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId || `pay_demo_${Date.now()}`,
        amount_paise: amountPaise,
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
    expiresAt,
    cloudSynced: Boolean(user?.id)
  });
}
