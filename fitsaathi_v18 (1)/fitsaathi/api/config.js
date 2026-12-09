const { sendJson, getSupabaseEnv } = require("./_lib");

module.exports = async (req, res) => {
  const sb = getSupabaseEnv();
  const hasAi = Boolean(
    (process.env.GEMINI_API_KEY || "").trim() ||
    (process.env.NVIDIA_API_KEY || "").trim() ||
    ((process.env.AI_BASE_URL || "").trim() && (process.env.AI_API_KEY || "").trim()) ||
    (process.env.ANTHROPIC_API_KEY || "").trim()
  );
  const razorpayKeyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const razorpaySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  sendJson(res, 200, {
    supabaseUrl: sb.url || "",
    supabaseAnonKey: sb.anon || "",
    supabaseEnabled: Boolean(sb.url && sb.anon),
    razorpayKeyId,
    razorpayEnabled: Boolean(razorpayKeyId && razorpaySecret),
    aiEnabled: hasAi
  });
};
