import type { BuiltPlan, WorkoutDay } from "@/lib/fitness-engine";

export const dayKey = (d: Date) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Today's planned session, or the next one if today is a rest day. */
export function todaysWorkout(plan: BuiltPlan | null, now = new Date()) {
  if (!plan || !plan.wk?.length) return null;
  if (plan.wk.length === 1 && plan.wk[0].d === "Daily") return { day: plan.wk[0], idx: 0, isToday: true, next: null as WorkoutDay | null };
  const todayLabel = WEEKDAYS[now.getDay()];
  const idx = plan.wk.findIndex(d => d.d === todayLabel);
  if (idx >= 0) return { day: plan.wk[idx], idx, isToday: true, next: null as WorkoutDay | null };
  // Find the next training day.
  for (let k = 1; k <= 7; k++) {
    const lbl = WEEKDAYS[(now.getDay() + k) % 7];
    const j = plan.wk.findIndex(d => d.d === lbl);
    if (j >= 0) return { day: null as WorkoutDay | null, idx: j, isToday: false, next: plan.wk[j] };
  }
  return null;
}

export function streakDays(logs: Record<string, { x?: Record<string, number> }>, now = new Date()) {
  let streak = 0;
  const cursor = new Date(now);
  const has = (d: Date) => Object.keys(logs[dayKey(d)]?.x || {}).length > 0;
  if (!has(cursor)) cursor.setDate(cursor.getDate() - 1);
  while (has(cursor)) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function weekDates(now = new Date()) {
  const mon = new Date(now);
  mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  return [...Array(7)].map((_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return dayKey(d);
  });
}

export function dayKcal(logs: Record<string, { x?: Record<string, number> }>, key: string) {
  return Object.values(logs[key]?.x || {}).reduce((a, b) => a + Number(b || 0), 0);
}

export function mealTotals(meals: { totals?: { kcal?: number; protein_g?: number; carbs_g?: number; fat_g?: number } }[] = []) {
  return meals.reduce(
    (acc, m) => ({
      kcal: acc.kcal + Number(m.totals?.kcal || 0),
      pro: acc.pro + Number(m.totals?.protein_g || 0),
      carbs: acc.carbs + Number(m.totals?.carbs_g || 0),
      fat: acc.fat + Number(m.totals?.fat_g || 0)
    }),
    { kcal: 0, pro: 0, carbs: 0, fat: 0 }
  );
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
