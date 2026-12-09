const crypto = require("crypto");
const { sendJson, readRawBody, supabaseAdmin, timingSafeEqualHex } = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "POST only" });
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
  if (!webhookSecret) return sendJson(res, 500, { error: "RAZORPAY_WEBHOOK_SECRET not configured" });

  const rawBody = await readRawBody(req);
  const sig = String(req.headers["x-razorpay-signature"] || "");
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");

  if (!timingSafeEqualHex(expected, sig)) {
    return sendJson(res, 400, { error: "Invalid webhook signature" });
  }

  let event = {};
  try { event = JSON.parse(rawBody || "{}"); } catch { return sendJson(res, 400, { error: "Bad JSON" }); }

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

  return sendJson(res, 200, { received: true, event: evType });
};
