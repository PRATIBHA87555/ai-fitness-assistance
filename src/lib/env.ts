export function getSupabaseConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return {
    url,
    anonKey,
    serviceRoleKey,
    enabled: Boolean(url && anonKey)
  };
}

export function getRazorpayConfig() {
  const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
  return {
    keyId,
    keySecret,
    webhookSecret,
    enabled: Boolean(keyId && keySecret)
  };
}

export function hasAiConfigured() {
  return Boolean(
    (process.env.GEMINI_API_KEY || "").trim() ||
    (process.env.NVIDIA_API_KEY || "").trim() ||
    ((process.env.AI_BASE_URL || "").trim() && (process.env.AI_API_KEY || "").trim()) ||
    (process.env.ANTHROPIC_API_KEY || "").trim()
  );
}
