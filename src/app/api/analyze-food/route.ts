import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, supabaseAdmin } from "@/lib/supabase/server";
import { callVisionJSON, istDay } from "@/lib/ai";
import { estimateMealFromText } from "@/lib/food-estimator";

function parseJsonSafe(raw?: string) {
  const cleaned = String(raw || "").replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {}
  const m = cleaned.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      return JSON.parse(m[0]);
    } catch {}
  }
  return null;
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));

  if (b.action === "log") {
    const user = await getAuthenticatedUser(req);
    if (user && user.id && b.meal) {
      const m = b.meal;
      await supabaseAdmin("meal_logs", {
        method: "POST",
        body: {
          user_id: user.id,
          log_date: /^\d{4}-\d{2}-\d{2}$/.test(String(b.logDate || "")) ? String(b.logDate) : istDay(),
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
    return NextResponse.json({ logged: true, cloudSynced: Boolean(user && user.id) });
  }

  let imageBase64 = String(b.imageBase64 || "");
  let mimeType = String(b.mimeType || "image/jpeg");
  if (imageBase64.startsWith("data:")) {
    const m = imageBase64.match(/^data:(image\/[\w+.-]+);base64,(.+)$/);
    if (m) {
      mimeType = m[1];
      imageBase64 = m[2];
    }
  }
  if (imageBase64.length > 4_000_000) {
    return NextResponse.json({ error: "That photo is too large. Try a smaller image." }, { status: 413 });
  }
  const mealText = String(b.mealText || "").slice(0, 300).trim();
  const mealSlot = String(b.mealSlot || "Meal").slice(0, 40);

  if (!imageBase64 && !mealText) {
    return NextResponse.json({ error: "Take or upload a food photo, or describe your meal." }, { status: 400 });
  }

  const profile = b.profile || {};
  const conditions: string[] = Array.isArray(b.conditions) ? b.conditions : profile.cond || [];
  const targetKcal = Number(profile.targetKcal || 2000);
  const targetPro = Number(profile.targetPro || 80);
  const consumedKcal = Number(profile.consumedTodayKcal || 0);
  const consumedPro = Number(profile.consumedTodayPro || 0);
  const remKcal = Math.max(0, targetKcal - consumedKcal);
  const remPro = Math.max(0, targetPro - consumedPro);

  const prompt = `You are FitSaathi's Indian Nutrition & Clinical Meal Vision Expert.
Analyze the ${imageBase64 ? "food photo" : "described meal"}${mealText ? ` (User note: "${mealText}")` : ""} for meal slot: "${mealSlot}".
Identify EVERY food item visible/mentioned using realistic standard Indian household portions (e.g. "1 medium wheat chapati (30g)", "1 katori dal (150ml)", "1 bowl cooked rice (150g)", "1 plate french fries (130g)", "1 plate samosa (2 pcs)").
If the photo clearly does NOT contain food/drinks and no food text was provided, return {"notFood": true, "error": "No food detected in this photo. Please snap a clear photo of your plate or meal."}.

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
}
Make sure totals equal the sum of the items (fiber may be estimated). Use numbers, not strings.`;

  const out = await callVisionJSON({ prompt, imageBase64: imageBase64 || undefined, mimeType });
  if (out.ok && out.text) {
    const parsed = parseJsonSafe(out.text);
    if (parsed && parsed.notFood) {
      return NextResponse.json({ error: parsed.error || "No food detected in this photo. Please snap a clearer picture of your plate." }, { status: 400 });
    }
    if (parsed && parsed.mealTitle && Array.isArray(parsed.items)) {
      const items = parsed.items.map((it: any) => ({
        name: String(it.name || "Item").slice(0, 80),
        portion: String(it.portion || "1 serving").slice(0, 60),
        kcal: Math.max(0, Math.round(Number(it.kcal) || 0)),
        protein_g: +(Number(it.protein_g) || 0).toFixed(1),
        carbs_g: +(Number(it.carbs_g) || 0).toFixed(1),
        fat_g: +(Number(it.fat_g) || 0).toFixed(1),
        gi: ["low", "medium", "high"].includes(it.gi) ? it.gi : "medium",
        isJunk: Boolean(it.isJunk)
      }));
      // Recompute totals from items so the numbers on screen always add up.
      const sum = (k: string) => +items.reduce((a: number, it: any) => a + Number(it[k] || 0), 0).toFixed(1);
      const totals = {
        kcal: Math.round(sum("kcal")),
        protein_g: sum("protein_g"),
        carbs_g: sum("carbs_g"),
        fat_g: sum("fat_g"),
        fiber_g: +(Number(parsed.totals?.fiber_g) || 0).toFixed(1)
      };
      const verdict = ["great", "moderate", "caution"].includes(parsed.verdict) ? parsed.verdict : "moderate";
      return NextResponse.json({
        ...parsed,
        items,
        totals,
        verdict,
        diseaseAlerts: Array.isArray(parsed.diseaseAlerts) ? parsed.diseaseAlerts.slice(0, 5) : [],
        source: "AI vision"
      });
    }
  }

  // NEVER expose raw upstream AI overload / 503 messages to users.
  // If text was provided (or user used a preset / caption), run our built-in Clinical Indian Nutrition Estimator immediately!
  if (mealText) {
    const estimated = estimateMealFromText(mealText, mealSlot, profile, conditions);
    return NextResponse.json(estimated);
  }

  // If image had zero caption and all vision providers were temporarily throttled,
  // return HTTP 200 with instant 1-tap plate confirmation options instead of a scary red upstream error banner.
  return NextResponse.json({
    needsManualPick: true,
    presets: [
      { label: "French Fries / Fast Food", text: "1 medium plate french fries with tomato ketchup" },
      { label: "2 Roti + Dal + Rice", text: "2 whole wheat chapati, 1 katori dal tadka, 1 bowl steamed rice, cucumber salad" },
      { label: "Paneer / High Protein Plate", text: "100g paneer bhurji with 2 chapati and 1 katori curd" },
      { label: "Breakfast (Idli / Poha / Eggs)", text: "3 steamed idli with sambar and 2 boiled eggs" },
      { label: "2 Samosa + Sweet Chai", text: "2 fried samosa with chutney and 1 cup sweet milk chai" },
      { label: "Grilled Chicken / Fish Meal", text: "150g grilled chicken breast with 2 roti and green salad" }
    ]
  });
}
