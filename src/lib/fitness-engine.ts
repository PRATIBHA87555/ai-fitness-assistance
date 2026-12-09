export interface ProfileAnswers {
  name?: string;
  age?: number | string;
  gender?: string;
  height?: number | string;
  weight?: number | string;
  goal?: string;
  level?: string;
  days?: number | string;
  mins?: string;
  place?: string;
  activity?: string;
  cond?: string[];
  notes?: string;
  diet?: string;
  allergy?: string[];
}

export interface WeightStatus {
  cat: string;
  lo: number;
  hi: number;
  d: number;
  msg: string;
}

export interface WorkoutDay {
  d: string;
  n: string;
  x: [string, string][];
}

export interface MealSection {
  s: string;
  k: number;
  o: string[];
}

export interface BuiltPlan {
  kcal: number;
  pro: number;
  fat: number;
  carb: number;
  bmi: string;
  cat: string;
  ws: WeightStatus;
  wk: WorkoutDay[];
  meals: MealSection[];
  notes: string[];
  dr: boolean;
}

export const EXERCISE_NAMES: string[] = [
  "Bodyweight squat", "Goblet squat", "Glute bridge", "Reverse lunge",
  "Step-ups on a sturdy step", "Leg press", "Hamstring curl machine",
  "Dumbbell Romanian deadlift", "Incline push-ups (hands on a table)",
  "Chair triceps dips", "Dumbbell chest press", "Dumbbell lateral raise",
  "Dumbbell shoulder press", "Chest press machine", "Wall angels",
  "Superman hold", "One-arm dumbbell row", "Dumbbell rear-delt fly",
  "Lat pulldown", "Seated cable row", "Dead bug", "Bird dog", "Plank",
  "Mountain climbers", "Warm-up: marching, arm and hip circles",
  "Cool-down stretching", "Brisk walk or cycling finisher"
];

export const FREE_EXERCISES = new Set<string>([
  "Bodyweight squat",
  "Glute bridge",
  "Reverse lunge",
  "Incline push-ups (hands on a table)",
  "Plank",
  "Wall angels",
  "Warm-up: marching, arm and hip circles",
  "Cool-down stretching"
]);

export const YOUTUBE_LINKS: Record<string, string> = {
  "Bodyweight squat": "https://www.youtube.com/shorts/I7Nk1RMtcLs",
  "Goblet squat": "https://www.youtube.com/shorts/KZaCVtOPaB0",
  "Glute bridge": "https://www.youtube.com/shorts/LORVjN2bg5o",
  "Reverse lunge": "https://www.youtube.com/shorts/YSuIZ6CbOQs",
  "Step-ups on a sturdy step": "https://www.youtube.com/shorts/S9uzCELLo_0",
  "Leg press": "https://www.youtube.com/shorts/EotSw18oR9w",
  "Hamstring curl machine": "https://www.youtube.com/shorts/qYuwgGnPBZw",
  "Dumbbell Romanian deadlift": "https://www.youtube.com/shorts/hu3jRvTc_po",
  "Incline push-ups (hands on a table)": "https://www.youtube.com/shorts/hTm9vkhNCec",
  "Chair triceps dips": "https://www.youtube.com/shorts/4ua3MzaU0QU",
  "Dumbbell chest press": "https://www.youtube.com/shorts/mTaiQemkEpU",
  "Dumbbell lateral raise": "https://www.youtube.com/shorts/Kl3LEzQ5Zqs",
  "Dumbbell shoulder press": "https://www.youtube.com/shorts/k6tzKisR3NY",
  "Chest press machine": "https://www.youtube.com/shorts/YXjhMV7uz4c",
  "Wall angels": "https://www.youtube.com/shorts/jHyvaiFPAaI",
  "Superman hold": "https://www.youtube.com/shorts/eKB5rv5c7FQ",
  "One-arm dumbbell row": "https://www.youtube.com/shorts/3yVPoAC-8Ok",
  "Dumbbell rear-delt fly": "https://www.youtube.com/shorts/3icYcehmnsY",
  "Lat pulldown": "https://www.youtube.com/shorts/O25vq98xbQI",
  "Seated cable row": "https://www.youtube.com/shorts/I3Ia2y_Bh90",
  "Dead bug": "https://www.youtube.com/shorts/-8xqJ2xXs2A",
  "Bird dog": "https://www.youtube.com/shorts/YO9bbyrgJkI",
  "Plank": "https://www.youtube.com/shorts/Pkp3SOvipZ0",
  "Mountain climbers": "https://www.youtube.com/shorts/7W4JEfEKuC4",
  "Warm-up: marching, arm and hip circles": "https://www.youtube.com/shorts/jUft857xWzw",
  "Cool-down stretching": "https://www.youtube.com/shorts/hvBF4wCOVRU",
  "Brisk walk or cycling finisher": "https://www.youtube.com/shorts/Tvhn7W4rIH0"
};

export function extractYoutubeId(url?: string): string | null {
  const m = String(url || "").match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})|^([\w-]{11})$/);
  return m ? (m[1] || m[2]) : null;
}

export function exerciseSlug(n: string): string {
  return n.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function exerciseTk(n: string): string {
  const rules: [RegExp, string][] = [
    [/mountain/i, "mc"], [/dead bug/i, "de"], [/bird dog/i, "bd"], [/superman/i, "su"],
    [/jump lunge|burpee/i, "sq"], [/squat/i, "sq"], [/lunge|step-up/i, "lu"],
    [/push-up/i, "pu"], [/bridge/i, "br"], [/plank/i, "pl"], [/wall angel|posture|chin/i, "an"],
    [/rear-delt/i, "rf"], [/deadlift|hinge/i, "hi"], [/leg press/i, "lp"],
    [/hamstring/i, "hc"], [/pulldown/i, "la"], [/row/i, "ro"], [/dip/i, "di"],
    [/lateral/i, "lt"], [/shoulder press|overhead/i, "oh"], [/press/i, "pr"],
    [/warm|walk|cycling|march/i, "ma"]
  ];
  return (rules.find(r => r[0].test(n)) || [null, "st"])[1];
}

const MET: Record<string, number> = {
  sq: 5, lu: 4.5, br: 3.5, pl: 3.3, pu: 4, an: 2.5, hi: 4.5, ro: 4, rf: 3.5, pr: 4,
  oh: 4, lt: 3.5, la: 4, di: 4, de: 3.3, bd: 3.3, su: 3, mc: 8, lp: 5, hc: 3.5, ma: 4, st: 2.3
};

export function estimateExerciseKcal(name: string, rx: string, weightKg = 70): number {
  const w = weightKg >= 30 && weightKg <= 250 ? weightKg : 70;
  let m = MET[exerciseTk(name)] || 3;
  if (/brisk|cycling/i.test(name)) m = 6;
  else if (/warm/i.test(name)) m = 3;
  else if (/breath/i.test(name)) m = 1.5;

  const t = String(rx || "").match(/(\d+)\s*[x×]\s*(\d+)(?:\s*[–-]\s*(\d+))?\s*(sec)?/i);
  if (t) {
    const s = +t[1];
    const r = t[3] ? (+t[2] + +t[3]) / 2 : +t[2];
    return Math.round((m * s * (t[4] ? r : r * 4) + 1.5 * s * 40) * w / 3600);
  }
  const u = String(rx || "").match(/(\d+)(?:\s*(?:to|–|-)\s*(\d+))?\s*min/i);
  return Math.round(m * w * (u ? (u[2] ? (+u[1] + +u[2]) / 2 : +u[1]) : 5) / 60);
}

const POOL: [string, string, number, string[], string?][] = [
  ["Bodyweight squat", "legs", 0, ["knee", "back"]],
  ["Glute bridge", "legs", 0, []],
  ["Reverse lunge", "legs", 0, ["knee"]],
  ["Step-ups on a sturdy step", "legs", 0, ["knee"]],
  ["Goblet squat", "legs", 1, ["knee", "back"]],
  ["Dumbbell Romanian deadlift", "legs", 1, ["back", "bp"]],
  ["Leg press", "legs", 2, ["knee"]],
  ["Hamstring curl machine", "legs", 2, []],
  ["Incline push-ups (hands on a table)", "push", 0, ["shoulder"]],
  ["Chair triceps dips", "push", 0, ["shoulder"]],
  ["Dumbbell chest press", "push", 1, ["shoulder"]],
  ["Dumbbell lateral raise", "push", 1, ["shoulder"]],
  ["Dumbbell shoulder press", "push", 1, ["bp", "shoulder"]],
  ["Chest press machine", "push", 2, ["shoulder"]],
  ["Wall angels", "pull", 0, []],
  ["Superman hold", "pull", 0, ["back"], "3 x 20 sec"],
  ["One-arm dumbbell row", "pull", 1, ["back"]],
  ["Dumbbell rear-delt fly", "pull", 1, ["shoulder"]],
  ["Lat pulldown", "pull", 2, ["shoulder"]],
  ["Seated cable row", "pull", 2, ["back"]],
  ["Dead bug", "core", 0, []],
  ["Bird dog", "core", 0, []],
  ["Plank", "core", 0, [], "3 x 30 sec"],
  ["Mountain climbers", "core", 0, ["knee", "bp", "shoulder"], "3 x 20 sec"]
];

const F = { n: "Full body A", g: ["legs", "push", "pull", "core", "legs"] };
const F2 = { n: "Full body B", g: ["legs", "pull", "push", "core", "legs"] };
const U = { n: "Upper body", g: ["push", "pull", "push", "pull", "core"] };
const L = { n: "Lower body and core", g: ["legs", "legs", "legs", "legs", "core"] };
const PS = { n: "Push", g: ["push", "push", "push", "core", "push"] };
const PL = { n: "Pull and core", g: ["pull", "pull", "pull", "core", "pull"] };

const TPL: Record<number, { n: string; g: string[] }[]> = {
  3: [F, F2, F],
  4: [U, L, U, L],
  5: [PS, PL, L, U, L],
  6: [PS, PL, L, PS, PL, L]
};

const DAYS: Record<number, string[]> = {
  3: ["Mon", "Wed", "Fri"],
  4: ["Mon", "Tue", "Thu", "Fri"],
  5: ["Mon", "Tue", "Wed", "Fri", "Sat"],
  6: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
};

const MEALS: [string, string, number, string][] = [
  ["Breakfast", "Vegetable poha with peanuts", 0, "nh"],
  ["Breakfast", "Moong dal chilla with mint chutney", 0, ""],
  ["Breakfast", "Idli with sambar (3 to 4 idli)", 0, ""],
  ["Breakfast", "Paneer paratha (whole wheat) with curd", 1, "lg"],
  ["Breakfast", "2-egg bhurji with 2 multigrain roti", 2, "g"],
  ["Mid-morning", "Sprouts salad with lemon", 0, ""],
  ["Mid-morning", "Apple or papaya bowl", 0, ""],
  ["Mid-morning", "Handful of almonds and walnuts", 0, "n"],
  ["Mid-morning", "Roasted chana with buttermilk", 1, "l"],
  ["Mid-morning", "2 boiled eggs", 2, ""],
  ["Lunch", "Rajma or chole, 1 cup brown rice, salad", 0, ""],
  ["Lunch", "Soya chunk curry, 2 roti, salad", 0, "g"],
  ["Lunch", "2 roti, dal, sabzi, salad, curd", 1, "gl"],
  ["Lunch", "Paneer bhurji, 2 roti, salad", 1, "gl"],
  ["Lunch", "Egg curry, 2 roti, salad", 2, "g"],
  ["Lunch", "Light chicken curry, 2 roti, salad", 3, "g"],
  ["Lunch", "Fish curry, rice, sauteed veggies", 3, ""],
  ["Evening snack", "Roasted makhana with green tea", 0, ""],
  ["Evening snack", "Chana chaat", 0, ""],
  ["Evening snack", "Sattu drink (no sugar)", 0, ""],
  ["Dinner", "Dal, lauki or tori sabzi, 1 to 2 roti", 0, "g"],
  ["Dinner", "Tofu stir-fry with brown rice", 0, ""],
  ["Dinner", "Vegetable soup with moong cheela", 0, ""],
  ["Dinner", "Grilled paneer tikka with sauteed veggies", 1, "l"],
  ["Dinner", "Egg-white omelette with salad", 2, ""],
  ["Dinner", "Grilled chicken with veggies", 3, ""],
  ["Dinner", "Fish tikka with salad", 3, ""]
];

const SHARE: Record<string, number> = {
  Breakfast: 0.25,
  "Mid-morning": 0.1,
  Lunch: 0.3,
  "Evening snack": 0.1,
  Dinner: 0.25
};

export const HEALTH_NOTES: Record<string, string> = {
  knee: "Knee-friendly: no jumping or deep lunges in your plan.",
  back: "Back-friendly: no heavy hinging or loaded twists. Stop and rest if pain spreads down a leg.",
  shoulder: "Shoulder-friendly: no overhead pressing or deep dips.",
  bp: "Blood pressure: breathe out on effort, never hold your breath, skip heavy overhead lifts, keep salt low and check your BP regularly.",
  diabetes: "Diabetes: high-GI foods are left out. Eat at regular times, check sugar before and after hard sessions and keep a quick sugar source with you.",
  thyroid: "Thyroid: keep meal and sleep timing steady and avoid crash dieting.",
  asthma: "Asthma: keep your inhaler nearby, warm up longer and avoid hard cardio in cold or dusty air.",
  dr: "Please get your doctor's approval before exercising. Until then your plan is limited to easy walking and stretching."
};

export function buildPlan(A: ProfileAnswers): BuiltPlan {
  const C = new Set(A.cond || []);
  const w = Number(A.weight) || 68;
  const h = Number(A.height) || 170;
  const a = Number(A.age) || 26;
  const beg = A.level === "Beginner";
  const goal = A.goal || "Stay fit";
  const bmi = w / (h / 100) ** 2;
  const bmr = 10 * w + 6.25 * h - 5 * a + (A.gender === "Male" ? 5 : A.gender === "Female" ? -161 : -78);
  const actMap: Record<string, number> = { "Mostly sitting": 1.2, "Light movement": 1.375, "On my feet a lot": 1.55 };
  const act = actMap[A.activity || ""] || 1.2;
  const daysNum = Number(A.days) || 3;

  let kcal = bmr * act + daysNum * 40 + (bmi < 18.5 ? 300 : goal === "Lose weight" ? -450 : goal === "Build muscle" ? 300 : 0);
  kcal = Math.round(Math.max(kcal, A.gender === "Male" ? 1500 : 1200) / 10) * 10;

  const pro = Math.round(w * (goal === "Stay fit" || goal === "Fix posture" ? 1.2 : 1.6));
  const fat = Math.round((kcal * 0.25) / 9);
  const carb = Math.round((kcal - pro * 4 - fat * 9) / 4);

  const cat = bmi < 18.5 ? "Underweight" : bmi < 23 ? "Healthy range" : bmi < 25 ? "Overweight" : "Obese";
  const lo = Math.ceil(18.5 * (h / 100) ** 2);
  const hi = Math.floor(22.9 * (h / 100) ** 2);
  const d = Math.round(bmi < 18.5 ? lo - w : bmi >= 23 ? w - hi : 0);

  const msgMap: Record<string, string> = {
    Underweight: `You are underweight. Gaining about ${d} kg slowly (0.25 to 0.5 kg a week) with extra calories, protein and strength training will help.`,
    "Healthy range": `Good news: your weight is in the healthy range (${lo} to ${hi} kg for your height). Keep your habits steady.`,
    Overweight: `You are in the overweight range. Losing about ${d} kg at 0.25 to 0.5 kg a week would bring you to a healthy weight (${lo} to ${hi} kg).`,
    Obese: `You are in the obese range. Aim to lose about ${d} kg slowly, 0.5 kg a week at most, and check blood sugar, BP and cholesterol with your doctor.`
  };
  const ws: WeightStatus = { cat, lo, hi, d, msg: msgMap[cat] };

  const dr = C.has("dr");
  const locIdx = Math.max(0, ["Home, no equipment", "Home, with dumbbells", "Gym"].indexOf(A.place || "Home, no equipment"));
  const nMap: Record<string, number> = { "20 min": 3, "30 min": 4, "45 min": 5, "60 min": 6 };
  const n = nMap[A.mins || "30 min"] || 4;
  const safe = POOL.filter(e => e[2] <= locIdx && !e[3].some(c => C.has(c)));
  const rx = goal === "Build muscle" ? (beg ? "3 x 10–12" : "4 x 8–10") : goal === "Lose weight" ? (beg ? "2 x 15" : "3 x 15") : (beg ? "2 x 12" : "3 x 12");

  let wk: WorkoutDay[] = [];
  if (dr) {
    wk = [
      {
        d: "Daily",
        n: "Gentle plan until your doctor approves",
        x: [
          ["Easy walk", "15 to 20 min"],
          ["Neck and shoulder stretches", "5 min"],
          ["Deep breathing", "5 min"]
        ]
      }
    ];
  } else {
    const tpl = TPL[daysNum] || TPL[3];
    const dayLabels = DAYS[daysNum] || DAYS[3];
    wk = tpl.map((t, j) => {
      const used = new Set<string>();
      const x: [string, string][] = [];
      for (let q = 0; q < n; q++) {
        const g = t.g[q % t.g.length];
        const list = safe.filter(e => e[1] === g && !used.has(e[0]));
        if (!list.length) continue;
        const ex = list[(j + q) % list.length];
        used.add(ex[0]);
        x.push([ex[0], ex[4] || rx]);
      }
      if (goal === "Lose weight") x.push(["Brisk walk or cycling finisher", "10 min"]);
      if (goal === "Fix posture" || A.activity === "Mostly sitting") x.push(["Posture reset: chin tucks, wall angels, hip flexor stretch", "5 min"]);
      return {
        d: dayLabels[j],
        n: t.n,
        x: [["Warm-up: marching, arm and hip circles", "5 min"], ...x, ["Cool-down stretching", "5 min"]]
      };
    });
  }

  const dietMap: Record<string, number> = { Vegan: 0, Vegetarian: 1, Eggetarian: 2, "Non-vegetarian": 3 };
  const lv = dietMap[A.diet || "Vegetarian"] ?? 1;
  const al = A.allergy || [];
  const okMeal = (m: [string, string, number, string]) =>
    m[2] <= lv && ![...m[3]].some(f => al.includes(f) || (f === "h" && C.has("diabetes")));

  const meals: MealSection[] = Object.keys(SHARE).map(s => {
    const o = MEALS.filter(m => m[0] === s && okMeal(m))
      .slice(0, /snack|Mid/.test(s) ? 2 : 3)
      .map(m => m[1]);
    return { s, k: Math.round((kcal * SHARE[s]) / 10) * 10, o };
  });

  const notes = [...C].filter(c => HEALTH_NOTES[c]).map(c => HEALTH_NOTES[c]);
  if (A.notes) notes.push(`You also mentioned: ${A.notes}. Please check this with your doctor.`);

  return { kcal, pro, fat, carb, bmi: bmi.toFixed(1), cat, ws, wk, meals, notes, dr };
}
