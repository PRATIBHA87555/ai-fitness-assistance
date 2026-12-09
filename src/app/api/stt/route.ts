import { NextRequest, NextResponse } from "next/server";
import { geminiGenerate } from "@/lib/ai";

const STT_MODELS = ["gemini-2.5-flash", "gemini-flash-latest", "gemini-2.5-flash-lite"];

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

  const prompt = `Transcribe this user voice note verbatim. ${langHint} Return ONLY the plain spoken transcript text with no quotes, labels, timestamps, translation or commentary. Keep Hinglish words exactly as spoken. If there is no clear speech, return exactly: NO SPEECH`;

  if (audioBase64.length > 6_000_000) {
    return NextResponse.json({ error: "Voice note is too long. Keep it under 45 seconds." }, { status: 413 });
  }

  for (const mdl of STT_MODELS) {
    try {
      const r = await geminiGenerate(
        mdl,
        {
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }, { inlineData: { mimeType: mimeType || "audio/webm", data: audioBase64 } }]
            }
          ],
          generationConfig: { maxOutputTokens: 400, temperature: 0 }
        },
        9000,
        " "
      );
      const transcript = r.text.replace(/^["'\s]+|["'\s]+$/g, "").replace(/\u2014/g, ",").trim();
      if (transcript && !/^(no speech|\[?silence\]?|inaudible)/i.test(transcript)) {
        return NextResponse.json({ transcript, model: mdl });
      }
      if (r.status === 401 || r.status === 403) break;
    } catch {
      // try next model
    }
  }

  return NextResponse.json({ error: "Could not hear clearly. Please try speaking closer to the mic or type your message." }, { status: 422 });
}
