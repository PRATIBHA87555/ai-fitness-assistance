const hiRe =
  /[\u0900-\u097F]|\b(kya|kaise|kaisa|kaisi|mujhe|mera|meri|mere|hai|hain|ho|hoga|karu|karo|karein|karna|karni|dard|khana|khane|peene|kitna|kitni|kitne|vajan|wazan|patla|mota|moti|chahiye|batao|bataiye|bataye|samjhao|pet|charbi|subah|shaam|raat|aaj|kal|din|sehat|ghutne|kamar|gardan|kasrat|paani|pani|namaste|bhai|yaar|theek|accha|achha|zyada|kam|bahut|nahi|nhi|haan|han|kahan|kaun|kyu|kyon)\b/i;

export function buildOfflineCoachReply(message: string, profile: any = {}, voiceLang = "auto") {
  const hi = voiceLang === "hi" || (voiceLang === "auto" && hiRe.test(message));
  const nm = profile?.name ? `${profile.name}, ` : "";
  const w = Number(profile?.weight || 0);
  const plan = profile?.plan;
  const conds: string[] = Array.isArray(profile?.conditions) ? profile.conditions : [];
  const hasSafety = conds.some(c => c && c !== "none");

  const safetyEn = hasSafety ? " Note: you listed health conditions, so keep movements gentle and confirm with your doctor." : "";
  const safetyHi = hasSafety ? " Dhyan rahe: aapne health conditions batayi hain, doctor se salah lekar hi tez exercise karein." : "";

  const proEn = plan?.protein ? `${plan.protein}g protein a day (your plan target)` : w ? `about ${Math.round(w * 1.2)}–${Math.round(w * 1.6)}g protein a day` : "1.2–1.6g protein per kg bodyweight";
  const proHi = plan?.protein ? `roz lagbhag ${plan.protein} gram protein` : w ? `roz lagbhag ${Math.round(w * 1.2)} se ${Math.round(w * 1.6)} gram protein` : "body weight ke hisaab se 1.2 se 1.6 gram protein per kg";

  const rules: [RegExp, string, string][] = [
    [/chest pain|seene|dizz|chakkar|faint|behosh|saans|breathless|heart/i,
      "Please stop exercising immediately and see a doctor today. Chest pain, dizziness, or breathlessness should never be trained through.",
      "Kripya turant exercise rok dein aur aaj hi doctor ko dikhayein. Seene mein dard, chakkar ya saans phoolne par exercise bilkul na karein."],
    [/calorie|kcal|macro|carb|fat\b/i,
      plan?.kcal ? `Your daily target is ${plan.kcal} kcal and ${plan.protein || 80}g protein.` : "Build your custom plan on the Plan page to unlock exact daily calories and macro targets.",
      plan?.kcal ? `Aapka roz ka target ${plan.kcal} kcal aur ${plan.protein || 80}g protein hai.` : "Plan page par apna profile bharkar exact daily calories aur macros nikal sakte hain."],
    [/today|aaj|workout|exercise|plan|schedule|kasrat/i,
      plan?.week?.[0] ? `Next scheduled session (${plan.week[0].d}): ${plan.week[0].n}. Focus on controlled form and steady breathing.` : "Start with a safe 25-minute routine: bodyweight squats or glute bridges, incline push-ups, wall angels, and a plank.",
      plan?.week?.[0] ? `Aapka agla session (${plan.week[0].d}) ${plan.week[0].n} hai. Sahi posture aur shant breathing par dhyan dein.` : "Aaj 25 minute ka safe session karein: glute bridge, incline push-ups, wall angels aur plank."],
    [/protein|diet|meal|khana|food|eat/i,
      `Target ${proEn}. Top Indian sources: dal, low-fat paneer, soya chunks, sprouts, hung curd, eggs, and lean chicken or fish.`,
      `Aapka target ${proHi} hai. Achhe Indian options: moong/toor dal, paneer, soya chunks, sprouts, dahi, ande aur lean chicken ya fish.`],
    [/water|paani|pani|hydrat/i,
      "Aim for 2.5 to 3.2 litres daily, sipping consistently around workouts and meals.",
      "Rozana 2.5 se 3.2 litre paani thoda-thoda karke piyein, khaas kar workout aur dhoop ke baad."],
    [/knee|ghutn/i,
      "For knee comfort: avoid deep jumps/lunges and focus on glute bridges, wall sits, and shallow step-ups.",
      "Ghutno ki suraksha ke liye jump aur deep lunges na karein; glute bridge aur wall sit zyada safe rehte hain."],
    [/back|kamar|spine/i,
      "Protect your lower back with bird dog, dead bug, and glute bridges. Stop right away if pain radiates down your leg.",
      "Kamar ke liye dead bug, bird dog aur glute bridge karein. Agar dard pair tak jaaye to turant rukein aur doctor se milein."],
    [/hi\b|hello|namaste|hey/i,
      `Hi ${nm}ask me about your workouts, Indian diet macros, posture form checks, hydration, or injury-safe alternatives.`,
      `Namaste ${nm}mujhse apne workout, Indian diet, protein, posture form ya recovery ke baare mein poochhein.`]
  ];

  const match = rules.find(r => r[0].test(message));
  if (!match) {
    return hi
      ? `${nm}aap workout plan, Indian high-protein khana, posture correction ya knee/back safe exercise ke baare mein poochh sakte hain.${safetyHi}`
      : `${nm}I can help with your workout schedule, Indian protein & calories, posture form, and injury-safe swaps.${safetyEn}`;
  }
  return (hi ? match[2] : match[1]) + (match[0].source.startsWith("chest") ? "" : hi ? safetyHi : safetyEn);
}
