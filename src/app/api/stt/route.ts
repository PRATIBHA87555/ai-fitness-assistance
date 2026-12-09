import { NextRequest, NextResponse } from "next/server";

const STT_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-2.5-flash-lite"
];

async function fetchWithTimeout(url: string, init: RequestInit, ms = 6500) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: c.signal });
  } finally {
    clearTimeout(t);
  }
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  let audioBase64 = String(b.audioBase64 || "");
  let mimeType = String(b.mimeType || "audio/webm").split(";")[0].trim().toLowerCase();
  if (mimeType === "audio/mp3") mimeType = "audio/mpeg";
  const language = String(b.language || "auto");

  if (audioBase64.startsWith("data:")) {
    const m = audioBase64.match(/^data:(audio\/[\w.+-]+);base64,(.+)$/);
    if (m) {
      mimeType = m[1].split(";")[0].toLowerCase();
      if (mimeType === "audio/mp3") mimeType = "audio/mpeg";
      audioBase64 = m[2];
    }
  }

  if (!audioBase64 || audioBase64.length < 40) {
    return NextResponse.json({ error: "No audio captured. Hold or tap mic to speak clearly." }, { status: 400 });
  }

  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) {
    return NextResponse.json({ error: "Speech model key not configured." }, { status: 500 });
  }

  const langHint =
    language === "hi"
      ? "The speaker is likely speaking Hindi. Transcribe Hindi in clear Devanagari script."
      : language === "en"
        ? "The speaker is likely speaking English. Transcribe in clean English."
        : "The speaker may speak English, Hinglish, or Hindi. Transcribe Hindi in Devanagari and English naturally.";

  const prompt = `Transcribe this user voice note verbatim. ${langHint} Return ONLY the plain spoken transcript text with no surrounding quotes, labels, timestamps, or extra commentary. Never use em-dashes.`;

  for (let i = 0; i < STT_MODELS.length; i++) {
    const mdl = STT_MODELS[i];
    try {
      const r = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  { text: prompt },
                  { inlineData: { mimeType: mimeType || "audio/webm", data: audioBase64 } }
                ]
              }
            ],
            generationConfig: { maxOutputTokens: 300, temperature: 0.1 }
          })
        },
        6000
      );

      if (r.ok) {
        const j = await r.json();
        const transcript = (((j.candidates || [])[0] || {}).content?.parts || [])
          .map((p: any) => p.text || "")
          .join(" ")
          .trim()
          .replace(/—/g, ",");
        if (transcript) {
          return NextResponse.json({ transcript, model: mdl });
        }
      }
      if (r.status === 401 || r.status === 403) break;
    } catch {
      // try next model
    }
  }

  return NextResponse.json({ error: "Could not hear clearly. Please try speaking closer to the mic or type your message." }, { status: 422 });
}
