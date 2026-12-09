const DEFAULT_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite"
];

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 9500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

export async function callChatLLM({
  systemPrompt,
  messages,
  maxTokens = 450
}: {
  systemPrompt?: string;
  messages: ChatMsg[];
  maxTokens?: number;
}) {
  const P = process.env;
  const geminiKey = (P.GEMINI_API_KEY || "").trim();
  const nvidiaKey = (P.NVIDIA_API_KEY || "").trim();
  const baseUrl = (P.AI_BASE_URL || "").trim();
  const aiKey = (P.AI_API_KEY || "").trim();
  const anthropicKey = (P.ANTHROPIC_API_KEY || "").trim();

  if (geminiKey) {
    const custom = (P.AI_MODEL || "").trim();
    const models = custom
      ? [custom, ...DEFAULT_GEMINI_MODELS.filter(m => m !== custom)]
      : DEFAULT_GEMINI_MODELS;

    for (let i = 0; i < models.length; i++) {
      const mdl = models[i];
      try {
        const body: any = {
          contents: messages.map(x => ({
            role: x.role === "user" ? "user" : "model",
            parts: [{ text: x.content }]
          })),
          generationConfig: { maxOutputTokens: maxTokens }
        };
        if (systemPrompt) body.systemInstruction = { parts: [{ text: systemPrompt }] };
        const r = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body)
          },
          8500
        );
        if (r.ok) {
          const j = await r.json();
          const text = (((j.candidates || [])[0] || {}).content?.parts || [])
            .map((p: any) => p.text || "")
            .join("\n")
            .trim();
          if (text) return { ok: true, text, provider: `gemini:${mdl}` };
        }
        if (r.status === 401 || r.status === 403) break;
        if ((r.status === 429 || r.status >= 500) && i < models.length - 1) {
          await sleep(250);
        }
      } catch {
        if (i < models.length - 1) await sleep(200);
      }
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
          body: JSON.stringify({ model: (P.AI_MODEL || "gpt-4o-mini").trim(), messages: msgs, max_tokens: maxTokens })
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
            model: (P.AI_MODEL || "claude-haiku-5-5").trim(),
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
    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: mimeType || "image/jpeg",
          data: imageBase64
        }
      });
    }

    const custom = (process.env.AI_MODEL || "").trim();
    const models = custom
      ? [custom, ...DEFAULT_GEMINI_MODELS.filter(m => m !== custom)]
      : DEFAULT_GEMINI_MODELS;

    for (let i = 0; i < models.length; i++) {
      const mdl = models[i];
      try {
        const r = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts }],
              generationConfig: {
                maxOutputTokens: 1100,
                temperature: 0.25,
                responseMimeType: "application/json"
              }
            })
          },
          9500
        );
        if (r.ok) {
          const j = await r.json();
          const text = (((j.candidates || [])[0] || {}).content?.parts || [])
            .map((p: any) => p.text || "")
            .join("")
            .trim();
          if (text) return { ok: true, text, provider: `gemini:${mdl}` };
        }
        if (r.status === 401 || r.status === 403) break;
        if ((r.status === 429 || r.status >= 500) && i < models.length - 1) {
          await sleep(300);
        }
      } catch {
        if (i < models.length - 1) await sleep(200);
      }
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
            model: imageBase64 ? "meta/llama-3.2-90b-vision-instruct" : (process.env.NVIDIA_MODEL || "meta/llama-3.3-70b-instruct"),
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
