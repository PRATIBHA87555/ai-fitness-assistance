const crypto = require("crypto");

const PLANS = {
  pro_monthly: { amount: 14900, label: "FitSaathi Pro (Monthly)", days: 30, kind: "subscription" },
  pro_yearly: { amount: 99900, label: "FitSaathi Pro (Annual)", days: 365, kind: "subscription" },
  expert_consult: { amount: 29900, label: "Online Expert Video Consultation", days: 0, kind: "booking" },
  expert_consult_pro: { amount: 23900, label: "Online Expert Video Consultation (Pro 20% Off)", days: 0, kind: "booking" }
};

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body || "{}"); } catch { return {}; }
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  try { return JSON.parse(raw || "{}"); } catch { return {}; }
}

async function readRawBody(req) {
  if (typeof req.body === "string") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

function getSupabaseEnv() {
  return {
    url: (process.env.SUPABASE_URL || "").trim().replace(/\/$/, ""),
    anon: (process.env.SUPABASE_ANON_KEY || "").trim(),
    service: (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim()
  };
}

async function getSupabaseUser(req) {
  const { url, anon } = getSupabaseEnv();
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!url || !anon || !token) return null;
  try {
    const r = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: `Bearer ${token}` }
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

async function supabaseAdmin(path, { method = "GET", body, prefer } = {}) {
  const { url, service } = getSupabaseEnv();
  if (!url || !service) return { ok: false, data: null };
  const headers = {
    apikey: service,
    Authorization: `Bearer ${service}`,
    "Content-Type": "application/json"
  };
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await r.json(); } catch {}
  return { ok: r.ok, status: r.status, data };
}

function timingSafeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

module.exports = {
  PLANS,
  sendJson,
  readBody,
  readRawBody,
  getSupabaseEnv,
  getSupabaseUser,
  supabaseAdmin,
  timingSafeEqualHex
};
