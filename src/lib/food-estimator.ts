export interface FoodItemEstimate {
  name: string;
  portion: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  gi: "low" | "medium" | "high";
  isJunk: boolean;
}

export interface DiseaseAlert {
  condition: string;
  level: "good" | "warn" | "bad";
  advice: string;
}

export interface MealAnalysisResult {
  notFood?: boolean;
  needsManualPick?: boolean;
  mealTitle: string;
  items: FoodItemEstimate[];
  totals: { kcal: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g: number };
  verdict: "great" | "moderate" | "caution";
  verdictTitle: string;
  goalFeedback: string;
  diseaseAlerts: DiseaseAlert[];
  smartUpgrade: string;
  source?: string;
}

interface DbEntry {
  re: RegExp;
  name: string;
  unit: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  fiber: number;
  gi: "low" | "medium" | "high";
  isJunk: boolean;
  upgrade: string;
}

const DB: DbEntry[] = [
  { re: /\b(chapati|roti|phulka|rotis)\b/i, name: "Whole Wheat Chapati / Roti", unit: "roti (30g)", kcal: 85, p: 3, c: 17, f: 0.8, fiber: 2.2, gi: "medium", isJunk: false, upgrade: "Pair with extra dal or paneer so blood sugar rises steadily." },
  { re: /\b(paratha|aloo paratha|paneer paratha)\b/i, name: "Stuffed / Plain Paratha", unit: "paratha (80g)", kcal: 240, p: 6, c: 32, f: 10, fiber: 2.5, gi: "medium", isJunk: false, upgrade: "Switch from buttered paratha to dry tawa phulka + bowl of dahi." },
  { re: /\b(dal|daal|lentil|rajma|chole|sambar)\b/i, name: "Cooked Dal / Lentil Curry", unit: "katori (150ml)", kcal: 155, p: 8, c: 22, f: 3.5, fiber: 5.5, gi: "low", isJunk: false, upgrade: "Double the dal portion or stir in 30g boiled soya for a higher protein ratio." },
  { re: /\b(rice|chawal|jeera rice|brown rice)\b/i, name: "Steamed Rice", unit: "bowl (150g)", kcal: 190, p: 3.8, c: 42, f: 0.4, fiber: 0.8, gi: "high", isJunk: false, upgrade: "Swap half the rice for cucumber salad + extra dal or subzi to blunt glycemic spike." },
  { re: /\b(biryani|pulao)\b/i, name: "Biryani / Pulao", unit: "plate (280g)", kcal: 460, p: 16, c: 58, f: 17, fiber: 2.5, gi: "high", isJunk: false, upgrade: "Add boondi/cucumber raita + grilled protein side to balance carb load." },
  { re: /\b(paneer bhurji|paneer tikka|paneer)\b/i, name: "Paneer (Cottage Cheese)", unit: "100g serving", kcal: 260, p: 18, c: 4, f: 19, fiber: 0.5, gi: "low", isJunk: false, upgrade: "Use low-fat paneer or mix 50% soya chunks for leaner calories." },
  { re: /\b(soya|soy chunk|tofu)\b/i, name: "Soya Chunks / Tofu", unit: "bowl (120g)", kcal: 170, p: 24, c: 12, f: 2, fiber: 4, gi: "low", isJunk: false, upgrade: "Great plant-protein foundation; keep oil light." },
  { re: /\b(egg bhurji|omelette|boiled egg|eggs|egg)\b/i, name: "Whole Eggs", unit: "egg (~50g)", kcal: 75, p: 6.5, c: 0.6, f: 5.2, fiber: 0, gi: "low", isJunk: false, upgrade: "Add spinach/tomatoes or 2 extra egg whites for high-volume protein." },
  { re: /\b(chicken|tandoori chicken|chicken breast)\b/i, name: "Lean Chicken Dish", unit: "150g cooked", kcal: 245, p: 34, c: 3, f: 10, fiber: 0.5, gi: "low", isJunk: false, upgrade: "Stick to grilled/tandoori cuts over creamy butter-gravy styles." },
  { re: /\b(curd|dahi|yogurt|raita)\b/i, name: "Curd / Plain Dahi", unit: "katori (150g)", kcal: 95, p: 5.5, c: 7, f: 4.5, fiber: 0, gi: "low", isJunk: false, upgrade: "Opt for hung curd / homemade low-fat dahi for 2x probiotic protein." },
  { re: /\b(idli)\b/i, name: "Steamed Idli", unit: "2 pcs + sambar", kcal: 195, p: 6, c: 38, f: 1.5, fiber: 2.5, gi: "medium", isJunk: false, upgrade: "Have extra sambar + 2 boiled eggs or sprouts for protein satiety." },
  { re: /\b(dosa|masala dosa)\b/i, name: "Dosa", unit: "medium dosa", kcal: 240, p: 5.5, c: 39, f: 7, fiber: 2, gi: "medium", isJunk: false, upgrade: "Pick pesarattu (moong dal dosa) instead of rice-heavy batter." },
  { re: /\b(poha|upma|khichdi)\b/i, name: "Poha / Upma", unit: "medium bowl", kcal: 230, p: 5.5, c: 38, f: 6, fiber: 3, gi: "medium", isJunk: false, upgrade: "Top with roasted peanuts/sprouts + glass of sattu or curd." },
  { re: /\b(samosa|kachori|pakora|bhujia)\b/i, name: "Samosa / Deep-Fried Snack", unit: "piece", kcal: 185, p: 3.5, c: 22, f: 9.5, fiber: 1.5, gi: "high", isJunk: true, upgrade: "Swap deep-fried maida snacks for moong dal chilla or roasted chana + mint chutney." },
  { re: /\b(fries|french fries|chips|namkeen)\b/i, name: "French Fries / Potato Crisps", unit: "medium serving (130g)", kcal: 380, p: 4.5, c: 48, f: 19, fiber: 4, gi: "high", isJunk: true, upgrade: "Switch to air-fried wedges or roasted makhana + sprouts chaat." },
  { re: /\b(burger|pizza|momos|noodles|chowmein|pasta|maggi)\b/i, name: "Fast Food / Refined Maida Meal", unit: "1 serving", kcal: 420, p: 11, c: 52, f: 18, fiber: 2, gi: "high", isJunk: true, upgrade: "Keep portions small and pair with a crisp high-fiber salad first." },
  { re: /\b(chai|tea|coffee|sweet chai)\b/i, name: "Milk Chai / Coffee", unit: "1 cup (150ml)", kcal: 105, p: 2.5, c: 15, f: 3.5, fiber: 0, gi: "high", isJunk: false, upgrade: "Ask for no sugar / unsweetened chai with crushed ginger and cardamom." },
  { re: /\b(sabzi|subzi|bhindi|palak|gobi|lauki|salad|cucumber|veggies)\b/i, name: "Mixed Vegetable Sabzi / Salad", unit: "katori (150g)", kcal: 95, p: 2.8, c: 12, f: 4, fiber: 4.5, gi: "low", isJunk: false, upgrade: "Great micronutrient fiber base; always eat greens before refined carbs." }
];

export function buildAlerts(
  totals: { kcal: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g: number },
  hasJunk: boolean,
  hasHighGi: boolean,
  remKcal: number,
  conditions: string[]
): DiseaseAlert[] {
  const alerts: DiseaseAlert[] = [];
  const condSet = new Set(conditions);

  if (condSet.has("type1_diabetes") || condSet.has("type2_diabetes") || condSet.has("diabetes")) {
    const carbHigh = totals.carbs_g >= 55 || hasHighGi;
    alerts.push({
      condition: "Diabetes & Glucose Management",
      level: carbHigh ? "bad" : totals.carbs_g <= 35 ? "good" : "warn",
      advice: `Estimated ${totals.carbs_g}g total carbs & ${totals.fiber_g}g fiber (${hasHighGi ? "High Glycemic Load" : "Moderate/Low GI"}). Check blood glucose regularly and follow your doctor's prescribed mealtime carb/insulin guidance.`
    });
  }

  if (condSet.has("bp") || condSet.has("high_bp")) {
    alerts.push({
      condition: "Blood Pressure Watch",
      level: hasJunk ? "bad" : "good",
      advice: hasJunk
        ? "Fried/packaged snacks typically contain high sodium & trans fats. Pair with unsalted salad and hydrate well."
        : "Home-cooked portions are easier to keep low-sodium. Go light on table salt, pickles, and papad."
    });
  }

  if (condSet.has("thyroid")) {
    alerts.push({
      condition: "Thyroid Support",
      level: totals.protein_g >= 18 ? "good" : "warn",
      advice: "Steady protein and iron-rich balanced meals support thyroid energy. Avoid long fasting spikes."
    });
  }

  if (condSet.has("fat_loss")) {
    const heavy = totals.kcal > remKcal || (totals.kcal > 550 && totals.protein_g < 18);
    alerts.push({
      condition: "Fat Loss Goal Check",
      level: heavy ? "bad" : "good",
      advice: heavy
        ? `${totals.kcal} kcal with ${totals.protein_g}g protein is calorie-dense relative to your ${remKcal} kcal remaining budget.`
        : `Fits well within your remaining ${remKcal} kcal budget.`
    });
  }

  if (condSet.has("muscle_gain")) {
    alerts.push({
      condition: "Muscle Protein Density",
      level: totals.protein_g >= 25 ? "good" : "warn",
      advice:
        totals.protein_g >= 25
          ? `Solid ${totals.protein_g}g protein hit for muscle repair.`
          : `Only ${totals.protein_g}g protein here — add whey, paneer, eggs, soya, or chicken to cross 25g+.`
    });
  }

  if (!alerts.length) {
    alerts.push({
      condition: hasJunk ? "Ultra-Processed / Deep-Fried Alert" : "Balanced Plate Summary",
      level: hasJunk ? "warn" : "good",
      advice: hasJunk
        ? "Contains deep-fried or high-GI items. Balance your next meal with extra lean protein and fiber."
        : "Good whole-food foundation with steady energy and moderate glycemic response."
    });
  }

  return alerts;
}

export function estimateMealFromText(
  mealText: string,
  mealSlot: string,
  profile: { goal?: string; targetKcal?: number; targetPro?: number; consumedTodayKcal?: number; consumedTodayPro?: number },
  conditions: string[]
): MealAnalysisResult {
  const txt = mealText.trim();
  const segments = txt.split(/[,+&]|\band\b|\bwith\b/i).map(s => s.trim()).filter(Boolean);
  const items: FoodItemEstimate[] = [];
  const used = new Set<string>();

  for (const seg of segments) {
    const qtyMatch = seg.match(/\b(\d+(?:\.\d+)?)\b/);
    let mult = qtyMatch ? Math.min(6, Math.max(0.5, parseFloat(qtyMatch[1]))) : 1;
    if (/\b100\s*g/i.test(seg) && mult === 100) mult = 1;
    else if (/\b200\s*g/i.test(seg) && mult === 200) mult = 1.5;
    else if (/\b150\s*g/i.test(seg) && mult === 150) mult = 1.25;
    else if (/\b(\d+)\s*g\b/i.test(seg)) mult = Math.max(0.5, Math.min(3, parseInt(RegExp.$1, 10) / 100));

    for (const entry of DB) {
      if (entry.re.test(seg) && !used.has(entry.name + "|" + seg)) {
        used.add(entry.name + "|" + seg);
        items.push({
          name: entry.name,
          portion: `${mult !== 1 ? `${mult} × ` : ""}${entry.unit}`,
          kcal: Math.round(entry.kcal * mult),
          protein_g: +(entry.p * mult).toFixed(1),
          carbs_g: +(entry.c * mult).toFixed(1),
          fat_g: +(entry.f * mult).toFixed(1),
          gi: entry.gi,
          isJunk: entry.isJunk
        });
        break;
      }
    }
  }

  if (!items.length) {
    items.push({
      name: txt.slice(0, 60) || "Mixed Homemade Plate",
      portion: "1 standard plate (~350g)",
      kcal: 410,
      protein_g: 14,
      carbs_g: 54,
      fat_g: 14,
      gi: "medium",
      isJunk: /fried|fries|pizza|burger|cake|sweet|chips/i.test(txt)
    });
  }

  const totals = items.reduce(
    (acc, it) => ({
      kcal: Math.round(acc.kcal + it.kcal),
      protein_g: +(acc.protein_g + it.protein_g).toFixed(1),
      carbs_g: +(acc.carbs_g + it.carbs_g).toFixed(1),
      fat_g: +(acc.fat_g + it.fat_g).toFixed(1),
      fiber_g: +(acc.fiber_g + (it.isJunk ? 2 : 3.5)).toFixed(1)
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }
  );

  const hasJunk = items.some(i => i.isJunk);
  const hasHighGi = items.some(i => i.gi === "high");
  const targetKcal = Number(profile.targetKcal || 2000);
  const targetPro = Number(profile.targetPro || 80);
  const consumedKcal = Number(profile.consumedTodayKcal || 0);
  const consumedPro = Number(profile.consumedTodayPro || 0);
  const remKcal = Math.max(0, targetKcal - consumedKcal);
  const remPro = Math.max(0, targetPro - consumedPro);

  const verdict: "great" | "moderate" | "caution" =
    hasJunk || totals.kcal > remKcal + 150 ? "caution" : totals.protein_g >= 18 && !hasHighGi ? "great" : "moderate";

  const verdictTitle =
    verdict === "great"
      ? "Balanced & Goal-Friendly"
      : verdict === "caution"
        ? "Calorie / Glycemic Caution"
        : "Moderate — Boost Protein";

  const matchedEntry = DB.find(d => items.some(it => it.name === d.name && it.isJunk)) || DB.find(d => items.some(it => it.name === d.name));

  return {
    notFood: false,
    mealTitle: txt.length > 42 ? `${mealSlot}: ${txt.slice(0, 38)}...` : `${mealSlot}: ${txt}`,
    items,
    totals,
    verdict,
    verdictTitle,
    goalFeedback: `This ${mealSlot.toLowerCase()} adds ${totals.kcal} kcal and ${totals.protein_g}g protein against your ${remKcal} kcal and ${remPro}g remaining daily budget for ${profile.goal || "Stay fit"}.`,
    diseaseAlerts: buildAlerts(totals, hasJunk, hasHighGi, remKcal, conditions),
    smartUpgrade: matchedEntry?.upgrade || "Include 1 cup salad and an extra serving of lean protein (dal, paneer, eggs, or curd).",
    source: "FitSaathi Nutrition Engine"
  };
}
