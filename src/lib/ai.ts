/**
 * Multi-provider LLM helpers.
 *
 * Gemini model notes (Dec 2026):
 * - gemini-2.0-* was shut down on 2026-06-01, so it is no longer in the chain.
 * - 2.5 models "think" by default and thinking tokens count against maxOutputTokens,
 *   which produced empty or truncated replies. We disable thinking on 2.5 and keep a
 *   token buffer for the moving `*-latest` aliases (which may point at newer models).
 */
const DEFAULT_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-flash-latest",
  "gemini-2.5-flash-lite",
  "gemini-flash-lite-latest"
];

export function geminiModelChain(): string[] {
  const custom = (process.env.AI_MODEL || "").trim();
  const base = custom && /gemini/i.test(custom) ? [custom, ...DEFAULT_GEMINI_MODELS] : DEFAULT_GEMINI_MODELS;
  return [...new Set(base)];
}

export async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 9500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function thinkingFor(model: string): Record<string, unknown> | undefined {
  if (/2\.5/.test(model)) return { thinkingBudget: 0 };
  return undefined;
}

function partsText(j: any, sep = "\n") {
  return (((j?.candidates || [])[0] || {}).content?.parts || [])
    .filter((p: any) => !p.thought)
    .map((p: any) => p.text || "")
    .join(sep)
    .trim();
}

/**
 * Calls one Gemini model. Returns { status, text }. Retries once without the thinking
 * config if the model rejects it (HTTP 400), so alias drift never breaks the chain.
 */
export async function geminiGenerate(
  model: string,
  body: Record<string, any>,
  timeoutMs: number,
  joinWith = "\n"
): Promise<{ status: number; text: string; raw?: any }> {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) return { status: 0, text: "" };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const send = async (b: Record<string, any>) => {
    const r = await fetchWithTimeout(
      url,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(b)
      },
      timeoutMs
    );
    let j: any = null;
    try {
      j = await r.json();
    } catch {}
    return { status: r.status, text: r.ok ? partsText(j, joinWith) : "", raw: j };
  };

  const thinking = thinkingFor(model);
  const gen = { ...(body.generationConfig || {}) };
  if (thinking) gen.thinkingConfig = thinking;
  else if (gen.maxOutputTokens) gen.maxOutputTokens = Number(gen.maxOutputTokens) + 1024;
  const first = await send({ ...body, generationConfig: gen });
  if (first.status === 400 && gen.thinkingConfig) {
    const { thinkingConfig: _t, ...rest } = gen;
    return send({ ...body, generationConfig: rest });
  }
  return first;
}

export interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

export async function callChatLLM({
  systemPrompt,
  messages,
  maxTokens = 450,
  temperature = 0.6
}: {
  systemPrompt?: string;
  messages: ChatMsg[];
  maxTokens?: number;
  temperature?: number;
}) {
  const P = process.env;
  const geminiKey = (P.GEMINI_API_KEY || "").trim();
  const nvidiaKey = (P.NVIDIA_API_KEY || "").trim();
  const baseUrl = (P.AI_BASE_URL || "").trim();
  const aiKey = (P.AI_API_KEY || "").trim();
  const anthropicKey = (P.ANTHROPIC_API_KEY || "").trim();

  if (geminiKey) {
    for (const mdl of geminiModelChain()) {
      try {
        const body: any = {
          contents: messages.map(x => ({
            role: x.role === "user" ? "user" : "model",
            parts: [{ text: x.content }]
          })),
          generationConfig: { maxOutputTokens: maxTokens, temperature }
        };
        if (systemPrompt) body.systemInstruction = { parts: [{ text: systemPrompt }] };
        const r = await geminiGenerate(mdl, body, 8000);
        if (r.text) return { ok: true, text: r.text, provider: `gemini:${mdl}` };
        if (r.status === 401 || r.status === 403) break;
      } catch {}
    }
  }

  if (nvidiaKey) {
    try {
      const mdl = (P.NVIDIA_MODEL || "meta/llama-3.3-70b-instruct").trim();
      const msgs = systemPrompt ? [{ role: "system", content: systemPrompt }, ...messages] : messages;
      const r = await fetchWithTimeout(
        "https://integrate.api.nvidia.com/v1/chat/completions",
        {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${nvidiaKey}` },
          body: JSON.stringify({ model: mdl, messages: msgs, max_tokens: maxTokens, temperature: 0.5 })
        },
        9500
      );
      if (r.ok) {
        const j = await r.json();
        const text = String(j?.choices?.[0]?.message?.content || "").trim();
        if (text) return { ok: true, text, provider: `nvidia:${mdl}` };
      }
    } catch {}
  }

  if (baseUrl && aiKey) {
    try {
      const msgs = systemPrompt ? [{ role: "system", content: systemPrompt }, ...messages] : messages;
      const r = await fetchWithTimeout(
        `${baseUrl.replace(/\/$/, "")}/chat/completions`,
        {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${aiKey}` },
          body: JSON.stringify({ model: (P.OPENAI_COMPAT_MODEL || "gpt-4o-mini").trim(), messages: msgs, max_tokens: maxTokens })
        },
        9500
      );
      if (r.ok) {
        const j = await r.json();
        const text = String(j?.choices?.[0]?.message?.content || "").trim();
        if (text) return { ok: true, text, provider: "openai-compat" };
      }
    } catch {}
  }

  if (anthropicKey) {
    try {
      const r = await fetchWithTimeout(
        "https://api.anthropic.com/v1/messages",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": anthropicKey,
            "anthropic-version": "2023-06-01"
          },
          body: JSON.stringify({
            model: (P.ANTHROPIC_MODEL || "claude-haiku-5-5").trim(),
            max_tokens: maxTokens,
            system: systemPrompt || "",
            messages
          })
        },
        9500
      );
      if (r.ok) {
        const j = await r.json();
        const text = (j.content || [])
          .filter((c: any) => c.type === "text")
          .map((c: any) => c.text)
          .join("\n")
          .trim();
        if (text) return { ok: true, text, provider: "anthropic" };
      }
    } catch {}
  }

  return { ok: false, text: "", provider: "fallback" };
}

export async function callVisionJSON({
  prompt,
  imageBase64,
  mimeType
}: {
  prompt: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<{ ok: boolean; text?: string; provider?: string }> {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  const nvidiaKey = (process.env.NVIDIA_API_KEY || "").trim();

  if (key) {
    const parts: any[] = [{ text: prompt }];
    if (imageBase64) parts.push({ inlineData: { mimeType: mimeType || "image/jpeg", data: imageBase64 } });

    for (const mdl of geminiModelChain()) {
      try {
        const r = await geminiGenerate(
          mdl,
          {
            contents: [{ role: "user", parts }],
            generationConfig: { maxOutputTokens: 1400, temperature: 0.2, responseMimeType: "application/json" }
          },
          9000,
          ""
        );
        if (r.text) return { ok: true, text: r.text, provider: `gemini:${mdl}` };
        if (r.status === 401 || r.status === 403) break;
      } catch {}
    }
  }

  if (nvidiaKey) {
    try {
      const userContent: any = imageBase64
        ? [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: `data:${mimeType || "image/jpeg"};base64,${imageBase64}` } }
          ]
        : prompt;
      const r = await fetchWithTimeout(
        "https://integrate.api.nvidia.com/v1/chat/completions",
        {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${nvidiaKey}` },
          body: JSON.stringify({
            model: imageBase64 ? "meta/llama-3.2-90b-vision-instruct" : process.env.NVIDIA_MODEL || "meta/llama-3.3-70b-instruct",
            messages: [{ role: "user", content: userContent }],
            max_tokens: 1000,
            temperature: 0.25
          })
        },
        11000
      );
      if (r.ok) {
        const j = await r.json();
        const text = String(j?.choices?.[0]?.message?.content || "").trim();
        if (text) return { ok: true, text, provider: "nvidia-vision" };
      }
    } catch {}
  }

  return { ok: false };
}

/** Date string (YYYY-MM-DD) in India Standard Time, so daily quotas reset at IST midnight. */
export function istDay(d = new Date()) {
  return new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
}
