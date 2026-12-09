import { exerciseTk } from "@/lib/fitness-engine";

/** Form cues and common mistakes per movement family (key = exerciseTk). */
export const DEMO_CUES: Record<string, [string[], string]> = {
  sq: [["Feet shoulder-width apart", "Push hips back, then bend your knees", "Chest up, heels flat, push the floor away to stand"], "knees caving in, heels lifting, rounding the back"],
  lu: [["Stand tall and step with control", "Lower until the front knee is near 90 degrees", "Knee over ankle, torso upright, push through the front heel"], "front knee drifting inward, leaning forward"],
  br: [["Lie on your back, knees bent", "Press through your heels and lift your hips", "Squeeze at the top for 2 seconds"], "arching the lower back, pushing through the toes"],
  pl: [["Elbows under shoulders", "Body in one straight line", "Breathe steadily, don't hold your breath"], "hips sagging or piking, holding your breath"],
  pu: [["Hands under shoulders, body straight", "Lower your chest, elbows about 45 degrees from the body", "Press back up without sagging your hips"], "hips sagging, elbows flaring wide"],
  an: [["Back and head against the wall", "Slide arms up and down slowly", "Keep your lower back touching the wall"], "lower back lifting off the wall, shrugging"],
  hi: [["Soft knees, feet hip-width apart", "Push hips back with a flat back", "Squeeze glutes to stand tall"], "rounding the back, squatting instead of hinging"],
  ro: [["Hinge forward with a flat back", "Pull the elbow toward your hip", "Squeeze the shoulder blade, lower slowly"], "rounding the back, jerking the weight"],
  rf: [["Hinge forward, soft elbows", "Open your arms out to the sides", "Squeeze the shoulder blades together"], "shrugging, using too much weight"],
  pr: [["Weights at chest level", "Press until arms are straight", "Lower slowly, don't lock your elbows"], "flared elbows, arching the back"],
  oh: [["Weights at shoulder height", "Press straight overhead, ribs down", "Lower slowly with control"], "arching the lower back, shrugging"],
  lt: [["Slight bend in the elbows", "Raise arms out to shoulder height", "Lower slowly, don't swing"], "swinging the body, shrugging"],
  la: [["Sit tall, grip slightly wider than shoulders", "Pull the bar to your upper chest", "Squeeze shoulder blades, return slowly"], "leaning far back, pulling behind the neck"],
  di: [["Hands on the chair edge, hips close to it", "Bend elbows to about 90 degrees", "Press up, keep shoulders down"], "hunched shoulders, hips drifting away from the chair"],
  de: [["Lie on your back, arms up, knees at 90 degrees", "Lower the opposite arm and leg slowly", "Keep your lower back pressed to the floor"], "arching the lower back, moving too fast"],
  bd: [["Hands under shoulders, knees under hips", "Reach out the opposite arm and leg", "Hold 2 seconds, keep hips level"], "twisting the hips, arching the back"],
  su: [["Lie face down, arms forward", "Lift arms, chest and legs slightly", "Hold 2 seconds, keep your neck neutral"], "lifting too high, straining the neck"],
  mc: [["Start in a strong plank", "Drive knees toward your chest, one at a time", "Keep hips low and keep breathing"], "hips piking up, bouncing"],
  lp: [["Feet shoulder-width on the platform", "Lower until knees are about 90 degrees", "Press up without locking your knees"], "lifting hips off the seat, locking knees"],
  hc: [["Lie face down, legs straight", "Curl your heels toward your hips", "Lower slowly, keep hips down"], "lifting hips, rushing the rep"],
  ma: [["Stand tall, shoulders relaxed", "Lift your knees and swing your arms", "Keep a steady, comfortable pace"], "hunching, going too fast"],
  st: [["Stand tall and breathe slowly", "Stretch gently, no bouncing", "Hold 20 to 30 seconds, breathe out as you ease deeper"], "bouncing, holding your breath"]
};

export function cuesFor(name: string): [string[], string] {
  return DEMO_CUES[exerciseTk(name)] || DEMO_CUES.st;
}

/** Seconds for timed prescriptions ("3 x 30 sec", "5 min", "10 min"), else null. */
export function timedSeconds(rx: string): number | null {
  const sec = String(rx).match(/(\d+)\s*sec/i);
  if (sec) return Number(sec[1]);
  const min = String(rx).match(/(\d+)(?:\s*(?:to|–|-)\s*(\d+))?\s*min/i);
  if (min) return Number(min[2] || min[1]) * 60;
  return null;
}

/** Number of sets in "3 x 12" style prescriptions (1 for timed blocks). */
export function setsOf(rx: string): number {
  const m = String(rx).match(/(\d+)\s*[x×]/i);
  return m ? Math.max(1, Math.min(6, Number(m[1]))) : 1;
}
