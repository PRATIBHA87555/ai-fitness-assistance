const { sendJson, readBody, getSupabaseUser, supabaseAdmin } = require("./_lib");

async function callGeminiVision({ prompt, imageBase64, mimeType }) {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) return { ok: false, error: "GEMINI_API_KEY not configured" };

  const parts = [{ text: prompt }];
  if (imageBase64) {
    parts.push({
      inlineData: {
        mimeType: mimeType || "image/jpeg",
        data: imageBase64
      }
    });
  }

  const models = process.env.AI_MODEL ? [process.env.AI_MODEL.trim()] : ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest"];
  let lastErr = "Vision AI unavailable";
  for (const mdl of models) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(key)}`, {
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
      });
      if (r.ok) {
        const j = await r.json();
        const text = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map(p => p.text || "").join("").trim();
        if (text) return { ok: true, text };
      }
      const ej = await r.json().catch(() => ({}));
      lastErr = ej?.error?.message || `HTTP ${r.status}`;
      if (r.status === 401 || r.status === 403) break;
    } catch (e) {
      lastErr = e?.message || "Network error";
    }
  }
  return { ok: false, error: lastErr };
}

function parseJsonSafe(raw) {
  const cleaned = String(raw || "").replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  try { return JSON.parse(cleaned); } catch {}
  const m = cleaned.match(/\{[\s\S]*\}/);
  if (m) {
    try { return JSON.parse(m[0]); } catch {}
  }
  return null;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "POST only" });
  const b = await readBody(req);

  // Save already-analyzed meal to Supabase if action === "log"
  if (b.action === "log") {
    const user = await getSupabaseUser(req);
    if (user && user.id && b.meal) {
      const m = b.meal;
      await supabaseAdmin("meal_logs", {
        method: "POST",
        body: {
          user_id: user.id,
          log_date: new Date().toISOString().slice(0, 10),
          meal_slot: String(m.mealSlot || "Meal").slice(0, 40),
          meal_title: String(m.mealTitle || "Scanned Meal").slice(0, 160),
          items: Array.isArray(m.items) ? m.items : [],
          kcal: Math.round(Number(m.totals?.kcal || 0)),
          protein_g: Number(m.totals?.protein_g || 0),
          carbs_g: Number(m.totals?.carbs_g || 0),
          fat_g: Number(m.totals?.fat_g || 0),
          verdict: String(m.verdict || "moderate")
        }
      });
    }
    return sendJson(res, 200, { logged: true, cloudSynced: Boolean(user && user.id) });
  }

  let imageBase64 = String(b.imageBase64 || "");
  let mimeType = String(b.mimeType || "image/jpeg");
  if (imageBase64.startsWith("data:")) {
    const m = imageBase64.match(/^data:(image\/[\w+.-]+);base64,(.+)$/);
    if (m) { mimeType = m[1]; imageBase64 = m[2]; }
  }
  const mealText = String(b.mealText || "").slice(0, 300).trim();
  const mealSlot = String(b.mealSlot || "Meal").slice(0, 40);

  if (!imageBase64 && !mealText) {
    return sendJson(res, 400, { error: "Take or upload a food photo, or describe your meal." });
  }

  const profile = b.profile || {};
  const conditions = Array.isArray(b.conditions) ? b.conditions : (profile.cond || []);
  const targetKcal = Number(profile.targetKcal || 2000);
  const targetPro = Number(profile.targetPro || 80);
  const consumedKcal = Number(profile.consumedTodayKcal || 0);
  const consumedPro = Number(profile.consumedTodayPro || 0);
  const remKcal = Math.max(0, targetKcal - consumedKcal);
  const remPro = Math.max(0, targetPro - consumedPro);

  const prompt = `You are FitSaathi's Indian Nutrition & Clinical Meal Vision Expert.
Analyze the ${imageBase64 ? "food photo" : "described meal"}${mealText ? ` (User note: "${mealText}")` : ""} for meal slot: "${mealSlot}".
Identify EVERY food item visible/mentioned using realistic standard Indian household portions (e.g. "1 medium wheat chapati (30g)", "1 katori dal (150ml)", "1 bowl cooked rice (150g)", "1 plate samosa (2 pcs)").
If the photo does NOT contain food/drinks, return {"notFood": true, "error": "No food detected in this photo. Please snap a clear photo of your plate or meal."}.

User profile & remaining daily budget BEFORE this meal:
- Goal: ${profile.goal || "Stay fit"}
- Daily Target: ${targetKcal} kcal, ${targetPro}g protein
- Already consumed today: ${consumedKcal} kcal, ${consumedPro}g protein
- Remaining today: ${remKcal} kcal, ${remPro}g protein
- Health conditions / focus: ${conditions.join(", ") || "none"}

CRITICAL MEDICAL SAFETY RULES:
- Never prescribe, calculate, or recommend exact insulin unit doses.
- If user has Type 1 Diabetes, Type 2 Diabetes, or diabetes: report exact estimated Total Carbs (g), Fiber (g), and Glycemic Load (low/medium/high), warn about rapid glucose spikes if high-GI/sugary/refined, and advise checking blood sugar and following their doctor-prescribed mealtime insulin/carb ratio.
- Flag junk/ultra-processed/deep-fried foods clearly ("isJunk": true) and warn about excess calories, low protein density, or high sodium (for High BP).

Return ONLY valid JSON matching this exact schema:
{
  "notFood": false,
  "mealTitle": "Short descriptive title of the plate",
  "items": [
    { "name": "Item name", "portion": "e.g. 2 chapati (60g)", "kcal": 170, "protein_g": 6, "carbs_g": 34, "fat_g": 1.5, "gi": "low|medium|high", "isJunk": false }
  ],
  "totals": { "kcal": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0, "fiber_g": 0 },
  "verdict": "great|moderate|caution",
  "verdictTitle": "Short 4-6 word headline",
  "goalFeedback": "2 concise sentences comparing this meal to their goal and remaining ${remKcal} kcal / ${remPro}g protein today.",
  "diseaseAlerts": [
    { "condition": "Condition name (e.g. Type 1 Diabetes / Blood Pressure / Weight Loss)", "level": "good|warn|bad", "advice": "Actionable safe guidance." }
  ],
  "smartUpgrade": "1 practical Indian kitchen swap or portion tweak for this exact plate."
}`;

  const out = await callGeminiVision({ prompt, imageBase64, mimeType });
  if (!out.ok) return sendJson(res, 502, { error: out.error });

  const parsed = parseJsonSafe(out.text);
  if (!parsed) return sendJson(res, 502, { error: "Could not parse AI meal analysis. Please try a clearer photo." });
  if (parsed.notFood) return sendJson(res, 400, { error: parsed.error || "No food detected in this photo." });

  return sendJson(res, 200, parsed);
};
