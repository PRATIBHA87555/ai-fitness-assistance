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

async function callLLM({ systemPrompt, messages, maxTokens = 450 }) {
  const P = process.env;
  const geminiKey = (P.GEMINI_API_KEY || "").trim();
  const nvidiaKey = (P.NVIDIA_API_KEY || "").trim();
  const baseUrl = (P.AI_BASE_URL || "").trim();
  const aiKey = (P.AI_API_KEY || "").trim();
  const anthropicKey = (P.ANTHROPIC_API_KEY || "").trim();

  let lastError = "No AI key configured";

  if (geminiKey) {
    try {
      const models = P.AI_MODEL ? [P.AI_MODEL.trim()] : ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest"];
      for (const mdl of models) {
        const body = {
          contents: messages.map(x => ({ role: x.role === "user" ? "user" : "model", parts: [{ text: x.content }] })),
          generationConfig: { maxOutputTokens: maxTokens }
        };
        if (systemPrompt) body.systemInstruction = { parts: [{ text: systemPrompt }] };
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(geminiKey)}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body)
        });
        if (r.ok) {
          const j = await r.json();
          const text = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map(p => p.text || "").join("\n").trim();
          if (text) return { ok: true, text, provider: "gemini:" + mdl };
        }
        const ej = await r.json().catch(() => ({}));
        lastError = ej?.error?.message || `Gemini HTTP ${r.status}`;
        if (r.status === 401 || r.status === 403) break;
      }
    } catch (e) {
      lastError = e?.message || "Gemini unreachable";
    }
  }

  if (nvidiaKey) {
    try {
      const mdl = (P.NVIDIA_MODEL || "meta/llama-3.3-70b-instruct").trim();
      const msgs = systemPrompt ? [{ role: "system", content: systemPrompt }, ...messages] : messages;
      const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + nvidiaKey },
        body: JSON.stringify({ model: mdl, messages: msgs, max_tokens: maxTokens, temperature: 0.5 })
      });
      if (r.ok) {
        const j = await r.json();
        const text = String(((j.choices || [])[0] || { message: {} }).message.content || "").trim();
        if (text) return { ok: true, text, provider: "nvidia:" + mdl };
      }
      const ej = await r.json().catch(() => ({}));
      lastError = ej?.error?.message || ej?.detail || `NVIDIA HTTP ${r.status}`;
    } catch (e) {
      lastError = e?.message || "NVIDIA API unreachable";
    }
  }

  if (baseUrl && aiKey) {
    try {
      const msgs = systemPrompt ? [{ role: "system", content: systemPrompt }, ...messages] : messages;
      const r = await fetch(baseUrl.replace(/\/$/, "") + "/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + aiKey },
        body: JSON.stringify({ model: (P.AI_MODEL || "gpt-4o-mini").trim(), messages: msgs, max_tokens: maxTokens })
      });
      if (r.ok) {
        const j = await r.json();
        const text = String(((j.choices || [])[0] || { message: {} }).message.content || "").trim();
        if (text) return { ok: true, text, provider: "openai-compat" };
      }
      lastError = `AI HTTP ${r.status}`;
    } catch (e) {
      lastError = e?.message || "AI service unreachable";
    }
  }

  if (anthropicKey) {
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": anthropicKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: (P.AI_MODEL || "claude-haiku-5-5").trim(), max_tokens: maxTokens, system: systemPrompt || "", messages })
      });
      if (r.ok) {
        const j = await r.json();
        const text = (j.content || []).filter(c => c.type === "text").map(c => c.text).join("\n").trim();
        if (text) return { ok: true, text, provider: "anthropic" };
      }
      lastError = `Anthropic HTTP ${r.status}`;
    } catch (e) {
      lastError = e?.message || "Anthropic unreachable";
    }
  }

  return { ok: false, error: String(lastError).slice(0, 160) };
}

async function isAdminUser(user) {
  if (!user || !user.id) return false;
  const adminEmails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  if (user.email && adminEmails.includes(String(user.email).toLowerCase())) {
    return true;
  }
  const prof = await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(user.id)}&select=is_admin`);
  if (Array.isArray(prof.data) && prof.data[0]?.is_admin === true) {
    return true;
  }
  return false;
}

module.exports = {
  PLANS,
  sendJson,
  readBody,
  readRawBody,
  getSupabaseEnv,
  getSupabaseUser,
  supabaseAdmin,
  timingSafeEqualHex,
  callLLM,
  isAdminUser
};
