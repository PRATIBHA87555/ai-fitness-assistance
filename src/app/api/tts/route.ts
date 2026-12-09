import { NextRequest, NextResponse } from "next/server";
import { fetchWithTimeout } from "@/lib/ai";

/**
 * Text-to-speech for the coach.
 * 1. Gemini neural TTS (natural Hindi / Indian-English voice), returned as WAV.
 * 2. Fallback: Google Translate TTS (robotic but fast, always available).
 * The client falls back again to the browser's speechSynthesis if both fail.
 */

const TTS_MODELS = ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts"];
let workingModel: string | null = null;
let geminiCooldownUntil = 0;

const VOICES: Record<string, string> = { female: "Kore", male: "Charon" };

function pcmToWav(pcm: Buffer, sampleRate = 24000, channels = 1, bits = 16) {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bits) / 8;
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE((channels * bits) / 8, 32);
  header.writeUInt16LE(bits, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function geminiTts(text: string, lang: "hi" | "en", voice: string) {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key || Date.now() < geminiCooldownUntil) return null;

  const style =
    lang === "hi"
      ? "Read this aloud in warm, natural, conversational Hindi like a friendly Indian fitness coach, at a relaxed pace:"
      : "Read this aloud in a warm, clear Indian English accent like a friendly fitness coach, at a natural pace:";
  const models = workingModel ? [workingModel, ...TTS_MODELS.filter(m => m !== workingModel)] : TTS_MODELS;

  for (const model of models) {
    try {
      const r = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: `${style}\n\n${text}` }] }],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICES[voice] || VOICES.female } } }
            }
          })
        },
        9000
      );
      if (r.status === 429) {
        // Rate-limited: stop trying Gemini for a minute and use the fallback voice.
        geminiCooldownUntil = Date.now() + 60_000;
        return null;
      }
      if (!r.ok) continue;
      const j = await r.json();
      const part = (j?.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData?.data);
      if (!part) continue;
      workingModel = model;
      const mime = String(part.inlineData.mimeType || "");
      const rate = Number((mime.match(/rate=(\d+)/) || [])[1]) || 24000;
      const pcm = Buffer.from(part.inlineData.data, "base64");
      return pcmToWav(pcm, rate);
    } catch {
      // try next model
    }
  }
  return null;
}

async function translateTts(text: string, lang: "hi" | "en") {
  const tl = lang === "hi" ? "hi" : "en-IN";
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(text.slice(0, 200))}`;
  const r = await fetchWithTimeout(
    url,
    {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        Referer: "https://translate.google.com/"
      }
    },
    6000
  );
  if (!r.ok) return null;
  return Buffer.from(await r.arrayBuffer());
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = String(searchParams.get("q") || "").replace(/\s+/g, " ").trim().slice(0, 600);
  const lang = searchParams.get("tl") === "hi" ? "hi" : "en";
  const engine = searchParams.get("engine") === "basic" ? "basic" : "neural";
  const voice = searchParams.get("voice") === "male" ? "male" : "female";
  if (!q) return new NextResponse("Missing q", { status: 400 });

  try {
    if (engine === "neural") {
      const wav = await geminiTts(q, lang, voice);
      if (wav) {
        return new NextResponse(new Uint8Array(wav), {
          status: 200,
          headers: {
            "Content-Type": "audio/wav",
            "Cache-Control": "public, max-age=86400, s-maxage=604800",
            "X-TTS-Engine": "gemini"
          }
        });
      }
    }
    // Translate TTS only accepts ~200 chars; client sends short chunks for the basic engine.
    const mp3 = await translateTts(q, lang);
    if (mp3) {
      return new NextResponse(new Uint8Array(mp3), {
        status: 200,
        headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400", "X-TTS-Engine": "basic" }
      });
    }
    return new NextResponse("TTS unavailable", { status: 502 });
  } catch {
    return new NextResponse("TTS error", { status: 502 });
  }
}
