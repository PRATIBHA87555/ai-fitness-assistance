const { sendJson, getSupabaseEnv } = require("./_lib");

module.exports = async (req, res) => {
  const sb = getSupabaseEnv();
  const hasAi = Boolean(
    process.env.GEMINI_API_KEY ||
    (process.env.AI_BASE_URL && process.env.AI_API_KEY) ||
    process.env.ANTHROPIC_API_KEY
  );
  const razorpayKeyId = process.env.RAZORPAY_KEY_ID || "";
  sendJson(res, 200, {
    supabaseUrl: sb.url || "",
    supabaseAnonKey: sb.anon || "",
    supabaseEnabled: Boolean(sb.url && sb.anon),
    razorpayKeyId,
    razorpayEnabled: Boolean(razorpayKeyId && process.env.RAZORPAY_KEY_SECRET),
    aiEnabled: hasAi
  });
};
