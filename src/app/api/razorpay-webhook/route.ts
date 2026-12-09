import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getRazorpayConfig } from "@/lib/env";
import { PLANS } from "@/lib/plans";
import { supabaseAdmin, timingSafeEqualHex } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const { webhookSecret } = getRazorpayConfig();
  if (!webhookSecret) return NextResponse.json({ error: "RAZORPAY_WEBHOOK_SECRET not configured" }, { status: 500 });

  const rawBody = await req.text();
  const sig = String(req.headers.get("x-razorpay-signature") || "");
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");

  if (!timingSafeEqualHex(expected, sig)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
  }

  let event: any = {};
  try {
    event = JSON.parse(rawBody || "{}");
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }

  const evType = event.event || "";
  const payment = event.payload?.payment?.entity;
  const order = event.payload?.order?.entity;
  const sub = event.payload?.subscription?.entity;
  const notes = { ...(order?.notes || {}), ...(payment?.notes || {}), ...(sub?.notes || {}) };
  const userId = String(notes.userId || "");
  const planId = String(notes.planId || "");
  const plan = PLANS[planId];

  // Only subscription plans grant Pro. Consultation payments (expert_consult*) never do.
  const grantsPro = Boolean(plan && plan.kind === "subscription");

  if (userId && userId !== "guest" && /^[0-9a-f-]{36}$/i.test(userId)) {
    if (grantsPro && ["subscription.charged", "subscription.activated", "payment.captured", "order.paid"].includes(evType)) {
      const cur = await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(userId)}&select=tier,pro_expires_at`);
      const row = Array.isArray(cur.data) ? cur.data[0] : null;
      const curExp = row?.pro_expires_at ? new Date(row.pro_expires_at).getTime() : 0;
      // verify-payment usually ran first; never shorten an expiry it already set.
      const target = Date.now() + plan.days * 86400000;
      if (curExp < target - 86400000) {
        await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(userId)}`, {
          method: "PATCH",
          body: { tier: "pro", plan_id: planId, pro_expires_at: new Date(target).toISOString(), updated_at: new Date().toISOString() }
        });
      }
    } else if (evType === "subscription.cancelled" || evType === "subscription.halted") {
      await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(userId)}`, {
        method: "PATCH",
        body: { tier: "free", plan_id: "free", updated_at: new Date().toISOString() }
      });
    }
  }

  return NextResponse.json({ received: true, event: evType });
}
