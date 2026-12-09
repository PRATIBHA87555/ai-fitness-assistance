import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const expertName = String(b.expertName || "").slice(0, 120).trim();
  const slotTime = String(b.slotTime || "").slice(0, 120).trim();
  const amountInr = Math.max(0, Math.round(Number(b.amountInr || 299)));
  const paymentId = String(b.paymentId || "").slice(0, 120);

  if (!expertName || !slotTime) {
    return NextResponse.json({ error: "Missing expertName or slotTime" }, { status: 400 });
  }

  const user = await getAuthenticatedUser(req);
  if (user && user.id) {
    await supabaseAdmin("expert_bookings", {
      method: "POST",
      body: {
        user_id: user.id,
        expert_id: String(b.expertId || expertName.toLowerCase().replace(/[^a-z0-9]+/g, "-")),
        expert_name: expertName,
        slot_time: slotTime,
        notes: String(b.notes || "").slice(0, 400),
        amount_inr: amountInr,
        payment_id: paymentId,
        status: "confirmed"
      }
    });
  }

  return NextResponse.json({ saved: true, cloudSynced: Boolean(user && user.id) });
}
