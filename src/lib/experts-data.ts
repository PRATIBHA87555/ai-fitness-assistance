export interface ExpertItem {
  n: string;
  sp: string[];
  lang: string;
  fee: string;
  time: string;
  phone: string;
  video: string;
  demo?: number;
}

export const EXPERTS_CATALOG: { doctors: ExpertItem[]; trainers: ExpertItem[] } = {
  doctors: [
    { n: "Dr. Sample (Orthopedic)", sp: ["ortho", "physio"], lang: "Hindi, English", fee: "add fee", time: "add timings", phone: "", video: "", demo: 1 },
    { n: "Dr. Sample (General Physician)", sp: ["gp", "card", "diab", "thy", "pulm", "neuro", "gyn", "psy"], lang: "Hindi, English", fee: "add fee", time: "add timings", phone: "", video: "", demo: 1 },
    { n: "Sample Dietitian", sp: ["diet"], lang: "Hindi, English", fee: "add fee", time: "add timings", phone: "", video: "", demo: 1 }
  ],
  trainers: [
    { n: "Sample Online Trainer (Injury and rehab)", sp: ["rehab"], lang: "Hindi, English", fee: "add fee", time: "add timings", phone: "", video: "", demo: 1 },
    { n: "Sample Online Trainer (General fitness)", sp: ["general", "weight", "medical"], lang: "Hindi, English", fee: "add fee", time: "add timings", phone: "", video: "", demo: 1 }
  ]
};

export const DOC_LABELS: Record<string, string> = {
  ortho: "Orthopedic doctor",
  physio: "Physiotherapist",
  card: "Cardiologist",
  gp: "General physician",
  diab: "Diabetologist",
  thy: "Endocrinologist",
  pulm: "Chest specialist",
  neuro: "Neurologist",
  gyn: "Gynecologist",
  diet: "Clinical dietitian",
  psy: "Psychiatrist"
};

export const CONCERN_FILTERS: [string, string[] | null, string[] | null][] = [
  ["All", null, null],
  ["Knee, back or shoulder pain", ["ortho", "physio"], ["rehab"]],
  ["Heart or BP", ["card", "gp"], ["medical"]],
  ["Diabetes or thyroid", ["diab", "thy", "diet"], ["medical"]],
  ["Breathing or asthma", ["pulm"], ["medical"]],
  ["Weight or diet", ["diet", "gp"], ["weight"]],
  ["Pregnancy or surgery", ["gyn", "gp"], ["medical", "general"]],
  ["General fitness", ["gp"], ["general"]]
];

const N: Record<string, number> = { urgent: 2, consult: 1 };
const R: [RegExp, "urgent" | "consult", string[], number?][] = [
  [/chest (pain|tight|pressure)|seene (me|mein)|dil (me|mein) dard|pain.*(left arm|jaw)|dard.*(baanh|jabda)/i, "urgent", ["card"], 1],
  [/can'?t breathe|cannot breathe|struggling to breathe|saans (nahi|nhi|phool)|breathless/i, "urgent", ["card", "pulm"], 1],
  [/faint|passed out|behosh|unconscious|slurred|face droop|munh tedha|lakwa|sudden weakness|vomit\w* blood|coughing blood|khoon ki ulti|heavy bleeding/i, "urgent", ["gp", "neuro"], 1],
  [/dizz|chakkar|palpitat|dhadkan|heart racing|ghabrahat|lightheaded/i, "urgent", ["gp", "card"]],
  [/numb|tingling|sunn|jhanjhan|pins and needles/i, "urgent", ["neuro", "ortho"]],
  [/swell|swollen|sujan|can'?t (walk|put weight)|chal nahi/i, "urgent", ["ortho", "physio"]],
  [/fever|bukhar|sharp pain|tez dard|severe pain|bahut dard|hurts a lot|night pain|pain.*(since|for).*(week|days|hafte|din)/i, "urgent", ["gp", "ortho"]],
  [/(blood )?sugar.*(high|low|\d{3})|hypo|shaky|bahut pyaas|frequent urination/i, "urgent", ["diab"]],
  [/(bp|blood pressure).*(high|\d{3})|high (bp|blood pressure)|severe headache|sir dard (tez|bahut)/i, "urgent", ["gp", "card"]],
  [/knee|ghutn|back pain|kamar|spine|disc|shoulder|kandha|neck pain|gardan/i, "consult", ["ortho", "physio"]],
  [/thyroid/i, "consult", ["thy"]],
  [/asthma|dama/i, "consult", ["pulm"]],
  [/pregnan|garbh|surgery|operation/i, "consult", ["gyn", "gp"]],
  [/diabet|madhumeh|blood sugar/i, "consult", ["diab", "diet"]],
  [/\bbp\b|blood pressure|hypertension/i, "consult", ["gp", "card"]],
  [/obes|overweight|underweight|mota|patla/i, "consult", ["gp", "diet"]]
];
const MIND = /suicid|end my life|kill myself|jeena nahi|marna chahta|marna chahti|self.?harm/i;
const CM: Record<string, string[]> = {
  knee: ["ortho", "physio"],
  back: ["ortho", "physio"],
  shoulder: ["ortho", "physio"],
  bp: ["gp", "card"],
  diabetes: ["diab", "diet"],
  thyroid: ["thy"],
  asthma: ["pulm"],
  dr: ["gp", "card"]
};

export interface TriageResult {
  lv: "urgent" | "consult";
  doc: string[];
  now?: number;
  mind?: number;
}

export function triageSymptom(q: string): TriageResult | null {
  if (MIND.test(q)) return { lv: "urgent", mind: 1, doc: ["psy"] };
  let lv = 0;
  let now = 0;
  const doc: string[] = [];
  for (const [r, l, d, n] of R) {
    if (r.test(q)) {
      lv = Math.max(lv, N[l]);
      doc.push(...d);
      if (n) now = 1;
    }
  }
  if (!lv) return null;
  const t: TriageResult = { lv: lv === 2 ? "urgent" : "consult", doc: [...new Set(doc)], now };
  if (lv > 1 && typeof window !== "undefined") {
    try {
      localStorage.setItem("fs_health", JSON.stringify({ lv: t.lv, doc: t.doc, t: Date.now() }));
    } catch {}
  }
  return t;
}

export function suggestProfileCare(cond?: string[], cat?: string, age?: number | string): TriageResult | null {
  const c = (cond || []).filter(x => CM[x]);
  const doc = c.flatMap(x => CM[x]);
  if (cat === "Underweight" || cat === "Obese") doc.push("gp", "diet");
  if (Number(age) >= 45) doc.push("gp");
  return doc.length ? { lv: "consult", doc: [...new Set(doc)] } : null;
}

export const TRIAGE_COPY = {
  en: {
    now: ["See a doctor right away", "Stop exercising and get checked by a doctor today. Please do not wait."],
    mind: ["You are not alone", "Please talk to a trusted person and to a doctor or counsellor today. Tele-MANAS 14416 is a free 24x7 helpline."],
    urgent: ["See a doctor soon", "Pause workouts until a doctor has checked you, ideally within 1 to 2 days. This is not a diagnosis.", "Trainer: after the doctor says OK, start with FitSaathi's AI trainer (light plan). For an injury, work with a physiotherapist."],
    consult: ["Check with a doctor first", "A doctor can tell you which exercises are safe for you. Until then, keep sessions light and low-impact.", "Trainer: use FitSaathi's AI trainer for a safe plan. For injury, BP, diabetes or heart issues, a physiotherapist or a certified trainer experienced with medical conditions is best, once your doctor agrees."]
  },
  hi: {
    now: ["Abhi doctor ko dikhayein", "Exercise rok dein aur aaj hi doctor se check karayein. Intezaar na karein."],
    mind: ["Aap akele nahi hain", "Kripya kisi bharose ke insaan se aur aaj hi doctor ya counsellor se baat karein. Tele-MANAS 14416 free 24x7 helpline hai."],
    urgent: ["Jaldi doctor ko dikhayein", "Doctor ke check karne tak workout rok dein, behtar hai 1 se 2 din mein. Ye diagnosis nahi hai.", "Trainer: doctor ke OK ke baad FitSaathi ke AI trainer ka halka plan shuru karein. Chot ho to physiotherapist ke saath kaam karein."],
    consult: ["Pehle doctor se poochhein", "Doctor batayenge kaun si exercise aapke liye safe hai. Tab tak halke, low-impact session karein.", "Trainer: safe plan ke liye FitSaathi ka AI trainer use karein. Chot, BP, sugar ya dil ki dikkat mein physiotherapist ya medical conditions jaanne wale certified trainer behtar hain."]
  }
};
