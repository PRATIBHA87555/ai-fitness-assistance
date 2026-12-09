const crypto = require("crypto");
const { PLANS, sendJson, readBody } = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "POST only" });
  const body = await readBody(req);
  const planId = String(body.planId || "pro_monthly");
  const plan = PLANS[planId];
  if (!plan) return sendJson(res, 400, { error: "Invalid planId" });

  const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();

  // Graceful Sandbox Demo Mode when Razorpay credentials are not yet configured
  if (!keyId || !keySecret) {
    return sendJson(res, 200, {
      demoMode: true,
      planId,
      planLabel: plan.label,
      order: {
        id: "order_demo_" + crypto.randomBytes(6).toString("hex"),
        amount: plan.amount,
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
        amount: plan.amount,
        currency: "INR",
        receipt: `fs_${planId}_${Date.now()}`.slice(0, 40),
        notes: {
          planId,
          userId: String(body.userId || "guest")
        }
      })
    });

    const data = await r.json();
    if (!r.ok) return sendJson(res, 502, { error: data.error?.description || "Razorpay order failed" });

    return sendJson(res, 200, {
      demoMode: false,
      keyId,
      planId,
      planLabel: plan.label,
      order: { id: data.id, amount: data.amount, currency: data.currency }
    });
  } catch (err) {
    return sendJson(res, 502, { error: "Razorpay unreachable" });
  }
};
