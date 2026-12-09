/* Free high-quality Hindi & Indian English TTS audio proxy (MP3 stream) */
module.exports = async (req, res) => {
  const q = String(req.query?.q || "").slice(0, 220).trim();
  const tl = req.query?.tl === "hi" ? "hi" : "en-IN";
  if (!q) {
    res.statusCode = 400;
    res.end("Missing q");
    return;
  }

  try {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(q)}`;
    const r = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://translate.google.com/"
      }
    });
    if (!r.ok) {
      res.statusCode = 502;
      res.end("TTS unavailable");
      return;
    }
    const buf = Buffer.from(await r.arrayBuffer());
    res.statusCode = 200;
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.end(buf);
  } catch {
    res.statusCode = 502;
    res.end("TTS error");
  }
};
