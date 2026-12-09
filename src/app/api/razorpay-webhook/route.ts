import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getRazorpayConfig } from "@/lib/env";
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
  const sub = event.payload?.subscription?.entity;
  const userId = payment?.notes?.userId || sub?.notes?.userId;

  if (userId && userId !== "guest") {
    if (evType === "subscription.charged" || evType === "subscription.activated" || evType === "payment.captured") {
      const expiresAt = new Date(Date.now() + 31 * 86400000).toISOString();
      const planId = payment?.notes?.planId || sub?.notes?.planId || "pro_monthly";
      await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(userId)}`, {
        method: "PATCH",
        body: { tier: "pro", plan_id: planId, pro_expires_at: expiresAt, updated_at: new Date().toISOString() }
      });
    } else if (evType === "subscription.cancelled" || evType === "subscription.halted") {
      await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(userId)}`, {
        method: "PATCH",
        body: { tier: "free", plan_id: "free", updated_at: new Date().toISOString() }
      });
    }
  }

  return NextResponse.json({ received: true, event: evType });
}
