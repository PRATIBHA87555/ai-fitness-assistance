const { sendJson, readBody, getSupabaseUser, supabaseAdmin } = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "POST only" });
  const b = await readBody(req);
  const expertName = String(b.expertName || "").slice(0, 120).trim();
  const slotTime = String(b.slotTime || "").slice(0, 120).trim();
  const amountInr = Math.max(0, Math.round(Number(b.amountInr || 299)));
  const paymentId = String(b.paymentId || "").slice(0, 120);

  if (!expertName || !slotTime) return sendJson(res, 400, { error: "Missing expertName or slotTime" });

  const user = await getSupabaseUser(req);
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

  return sendJson(res, 200, { saved: true, cloudSynced: Boolean(user && user.id) });
};
