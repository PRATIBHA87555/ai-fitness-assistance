export interface PlanDef {
  amount: number;
  label: string;
  days: number;
  kind: "subscription" | "booking";
}

export const PLANS: Record<string, PlanDef> = {
  pro_monthly: { amount: 14900, label: "FitSaathi Pro (Monthly)", days: 30, kind: "subscription" },
  pro_yearly: { amount: 99900, label: "FitSaathi Pro (Annual)", days: 365, kind: "subscription" },
  expert_consult: { amount: 29900, label: "Online Expert Video Consultation", days: 0, kind: "booking" },
  expert_consult_pro: { amount: 23900, label: "Online Expert Video Consultation (Pro 20% Off)", days: 0, kind: "booking" }
};
