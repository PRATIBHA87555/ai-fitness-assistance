import { NextRequest, NextResponse } from "next/server";
import { fetchWithTimeout } from "@/lib/ai";

/**
 * Text-to-speech for the coach.
 * 1. NVIDIA Magpie Multilingual (when NVIDIA_API_KEY is set), returned as WAV.
 * 2. Gemini neural TTS (natural Hindi / Indian-English voice), returned as WAV.
 * 3. Fallback: Google Translate TTS (robotic but fast, always available).
 * The client falls back again to the browser's speechSynthesis if all fail.
 */

const TTS_MODELS = ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts"];
let workingModel: string | null = null;
let geminiCooldownUntil = 0;

const VOICES: Record<string, string> = { female: "Kore", male: "Charon" };

const NV_BASE = "https://877104f7-e885-42b9-8de8-f6e4c6303969.invocation.api.nvcf.nvidia.com/v1/audio";
const NV_NAMES: Record<string, string[]> = { female: ["Sofia", "Aria"], male: ["Jason", "Leo", "Ray"] };
let nvVoices: string[] | null = null;
let nvCooldownUntil = 0;

/** Pick a voice for the language and gender from NVIDIA's own list. */
async function nvVoice(key: string, locale: string, voice: string) {
  if (!nvVoices) {
    try {
      const r = await fetchWithTimeout(`${NV_BASE}/list_voices`, { headers: { authorization: `Bearer ${key}` } }, 2500);
      if (r.ok) {
        const found = (await r.text()).match(/Magpie-Multilingual\.[A-Z]{2}-[A-Z]{2}\.[A-Za-z]+(?:\.[A-Za-z]+)?/g);
        if (found) nvVoices = Array.from(new Set(found));
      }
    } catch {}
  }
  const prefix = `Magpie-Multilingual.${locale.toUpperCase()}.`;
  const names = NV_NAMES[voice] || NV_NAMES.female;
  for (const n of names) {
    if (nvVoices?.includes(prefix + n)) return prefix + n;
  }
  return nvVoices?.find(v => v.startsWith(prefix)) || prefix + names[0];
}

async function nvidiaTts(text: string, lang: "hi" | "en", voice: string): Promise<{ wav: Buffer | null; status: string }> {
  const key = (process.env.NVIDIA_API_KEY || "").trim();
  if (!key) return { wav: null, status: "no-key" };
  if (Date.now() < nvCooldownUntil) return { wav: null, status: "cooldown" };
  const locale = lang === "hi" ? "hi-IN" : "en-US";
  try {
    const form = new FormData();
    form.set("text", text);
    form.set("language", locale);
    form.set("voice", await nvVoice(key, locale, voice));
    form.set("sample_rate_hz", "22050");
    const r = await fetchWithTimeout(
      `${NV_BASE}/synthesize`,
      { method: "POST", headers: { authorization: `Bearer ${key}` }, body: form },
      3500
    );
    if (!r.ok) {
      // Bad key or quota: stop trying for a while so replies are not slowed down.
      if ([401, 403, 404, 429].includes(r.status)) nvCooldownUntil = Date.now() + 60_000;
      return { wav: null, status: String(r.status) };
    }
    const audio = Buffer.from(await r.arrayBuffer());
    if (audio.length < 100) return { wav: null, status: "empty" };
    return { wav: audio.subarray(0, 4).toString() === "RIFF" ? audio : pcmToWav(audio, 22050), status: "200" };
  } catch {
    return { wav: null, status: "timeout" };
  }
}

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
    let nvStatus = "skipped";
    if (engine === "neural") {
      const nv = await nvidiaTts(q, lang, voice);
      nvStatus = nv.status;
      if (nv.wav) {
        return new NextResponse(new Uint8Array(nv.wav), {
          status: 200,
          headers: {
            "Content-Type": "audio/wav",
            "Cache-Control": "public, max-age=86400, s-maxage=604800",
            "X-TTS-Engine": "nvidia"
          }
        });
      }
      const wav = await geminiTts(q, lang, voice);
      if (wav) {
        return new NextResponse(new Uint8Array(wav), {
          status: 200,
          headers: {
            "Content-Type": "audio/wav",
            "Cache-Control": "public, max-age=86400, s-maxage=604800",
            "X-TTS-Engine": "gemini",
            "X-NVIDIA-Status": nvStatus
          }
        });
      }
    }
    // Translate TTS only accepts ~200 chars; client sends short chunks for the basic engine.
    const mp3 = await translateTts(q, lang);
    if (mp3) {
      return new NextResponse(new Uint8Array(mp3), {
        status: 200,
        headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400", "X-TTS-Engine": "basic", "X-NVIDIA-Status": nvStatus }
      });
    }
    return new NextResponse("TTS unavailable", { status: 502 });
  } catch {
    return new NextResponse("TTS error", { status: 502 });
  }
}
