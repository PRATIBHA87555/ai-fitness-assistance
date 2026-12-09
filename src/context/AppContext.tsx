"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { BuiltPlan, buildPlan, estimateExerciseKcal, FREE_EXERCISES, ProfileAnswers } from "@/lib/fitness-engine";
import { MealAnalysisResult } from "@/lib/food-estimator";

export interface ToastItem {
  id: number;
  msg: string;
  icon: string;
  type: "good" | "warn" | "info";
}

export interface InitialRuntimeConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseEnabled: boolean;
  razorpayKeyId: string;
  razorpayEnabled: boolean;
  aiEnabled: boolean;
}

export interface InitialServerSession {
  user: any;
  cloudProfile: any;
  serverPlan: any;
}

export interface AppliedCoupon {
  code: string;
  discountPct: number;
  planId?: string;
}

export interface BookingEntry {
  expert: string;
  slot: string;
  amount: number;
  status: string;
}

export type LoggedMeal = MealAnalysisResult & { mealSlot?: string; loggedAt?: number };

interface AppContextValue {
  config: InitialRuntimeConfig;
  googleEnabled: boolean;
  authReady: boolean;
  user: any;
  cloudProfile: any;
  authToken: string;
  isPro: boolean;
  planId: string;
  isAdmin: boolean;
  displayName: string;
  profile: ProfileAnswers;
  savedPlan: BuiltPlan | null;
  dailyLogs: Record<string, { x?: Record<string, number>; r?: Record<string, number> }>;
  waterLogs: Record<string, number>;
  mealLogs: Record<string, LoggedMeal[]>;
  weightLogs: Record<string, number>;
  bookings: BookingEntry[];
  appliedCoupon: AppliedCoupon | null;
  clearAppliedCoupon: () => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
  showToast: (msg: string, icon?: string, type?: "good" | "warn" | "info", duration?: number) => void;
  updateProfile: (next: ProfileAnswers) => void;
  saveBuiltPlan: (nextPlan: BuiltPlan) => void;
  toggleExerciseDone: (name: string, rx: string) => boolean;
  hasExerciseToday: (name: string) => boolean;
  logCameraSession: (name: string, rx: string, reps: number) => number;
  addWater: (deltaMl: number) => number;
  waterTargetMl: number;
  todayWaterMl: number;
  logWeight: (kg: number) => void;
  logScannedMeal: (meal: LoggedMeal) => Promise<void>;
  removeMealToday: (idx: number) => void;
  aiRemaining: number;
  camRemaining: number;
  recordAiUse: () => boolean;
  recordCamUse: () => boolean;
  previewAvailable: boolean;
  consumePreview: () => boolean;
  canAccessExercise: (name: string) => boolean;
  authOpen: boolean;
  setAuthOpen: (v: boolean) => void;
  upgradeModal: { open: boolean; reason: string; previewCb?: (() => void) | null };
  openUpgrade: (reason?: string, previewCb?: (() => void) | null) => void;
  closeUpgrade: () => void;
  sandboxOrder: any;
  setSandboxOrder: (v: any) => void;
  redeemCoupon: (rawCode: string) => Promise<{ ok: boolean; error?: string; freeBypass?: boolean; discountPct?: number; data?: any; needsAuth?: boolean }>;
  startCheckout: (planId: string, onSuccess?: (res: any) => void) => Promise<void>;
  verifyAndUnlock: (payload: any, onSuccess?: (res: any) => void) => Promise<void>;
  demoModalExercise: string | null;
  openDemoModal: (name: string | null) => void;
  coachModalExercise: string | null;
  openCoachModal: (name: string | null) => void;
  aiOpen: boolean;
  setAiOpen: (v: boolean) => void;
  pendingPrompt: string;
  askCoach: (prompt: string) => void;
  clearPendingPrompt: () => void;
  syncAllToSupabase: (explicitUser?: any, explicitCfg?: InitialRuntimeConfig) => Promise<boolean>;
  signOut: () => Promise<void>;
  addBooking: (b: BookingEntry) => void;
  todayStr: string;
}

const AppContext = createContext<AppContextValue | null>(null);

export const localToday = (d = new Date()) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

const ld = <T,>(k: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(k);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const sv = (k: string, val: unknown) => {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(k, JSON.stringify(val));
  } catch {}
};

function profileFromCloud(row: any): ProfileAnswers | null {
  if (!row) return null;
  return {
    name: row.name || undefined,
    age: row.age || undefined,
    gender: row.gender || undefined,
    height: row.height || undefined,
    weight: row.weight || undefined,
    goal: row.goal || undefined,
    level: row.level || undefined,
    days: row.days || undefined,
    place: row.place || undefined,
    activity: row.activity || undefined,
    cond: Array.isArray(row.conditions) ? row.conditions : [],
    diet: row.diet || undefined,
    allergy: Array.isArray(row.allergy) ? row.allergy : [],
    notes: row.notes || ""
  };
}

const proFromCloud = (row: any) =>
  row && row.tier === "pro" && (!row.pro_expires_at || new Date(row.pro_expires_at) > new Date());

export function AppProvider({
  children,
  initialConfig,
  initialSession
}: {
  children: React.ReactNode;
  initialConfig: InitialRuntimeConfig;
  initialSession?: InitialServerSession;
}) {
  const [config, setConfig] = useState<InitialRuntimeConfig>(initialConfig);
  const [googleEnabled, setGoogleEnabled] = useState(true);
  const [authReady, setAuthReady] = useState(Boolean(initialSession?.user));
  const [user, setUser] = useState<any>(() => initialSession?.user || null);
  const [cloudProfile, setCloudProfile] = useState<any>(() => initialSession?.cloudProfile || null);
  const [authToken, setAuthToken] = useState("");
  const [profile, setProfile] = useState<ProfileAnswers>(() => profileFromCloud(initialSession?.cloudProfile) || {});
  const [savedPlan, setSavedPlan] = useState<BuiltPlan | null>(() => {
    const p = profileFromCloud(initialSession?.cloudProfile);
    if (p && p.name && p.height && p.weight) return buildPlan(p);
    return null;
  });
  const [dailyLogs, setDailyLogs] = useState<Record<string, any>>({});
  const [waterLogs, setWaterLogs] = useState<Record<string, number>>({});
  const [mealLogs, setMealLogs] = useState<Record<string, LoggedMeal[]>>({});
  const [weightLogs, setWeightLogs] = useState<Record<string, number>>({});
  const [proLocal, setProLocal] = useState<any>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [usage, setUsage] = useState<{ date: string; ai: number; cam: number; previewUsed: boolean }>({
    date: localToday(),
    ai: 0,
    cam: 0,
    previewUsed: false
  });
  const [bookings, setBookings] = useState<BookingEntry[]>([]);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [authOpen, setAuthOpen] = useState(false);
  const [upgradeModal, setUpgradeModal] = useState<{ open: boolean; reason: string; previewCb?: (() => void) | null }>({
    open: false,
    reason: "general",
    previewCb: null
  });
  const [sandboxOrder, setSandboxOrder] = useState<any>(null);
  const [demoModalExercise, setDemoModalExercise] = useState<string | null>(null);
  const [coachModalExercise, setCoachModalExercise] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState("");

  const toastIdRef = useRef(1);
  const syncingRef = useRef(false);
  const syncTimerRef = useRef<any>(null);
  // Mirrors of state for synchronous reads inside callbacks (avoids stale closures).
  const dailyRef = useRef<Record<string, any>>({});
  const waterRef = useRef<Record<string, number>>({});
  dailyRef.current = dailyLogs;
  waterRef.current = waterLogs;

  const dismissToast = useCallback((id: number) => setToasts(prev => prev.filter(t => t.id !== id)), []);

  const showToast = useCallback((msg: string, icon = "✓", type: "good" | "warn" | "info" = "good", duration = 3200) => {
    const id = toastIdRef.current++;
    setToasts(prev => [...prev.slice(-2), { id, msg, icon, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
  }, []);

  // Hydrate local cache before Supabase answers so the UI never flashes a signed-out state.
  useEffect(() => {
    const snap = ld<any>("fs_auth_snap", null);
    if (!initialSession?.user && snap?.user) {
      setUser(snap.user);
      if (snap.cloudProfile) setCloudProfile(snap.cloudProfile);
    }

    const localProf = ld<ProfileAnswers>("fs", {});
    if (localProf && Object.keys(localProf).length > 0) setProfile(localProf);
    const localPlan = ld<BuiltPlan | null>("fs_plan", null);
    if (localPlan) setSavedPlan(localPlan);

    setDailyLogs(ld("fs_log", {}));
    setWaterLogs(ld("fs_water", {}));
    setMealLogs(ld("fs_meal_log", {}));
    setWeightLogs(ld("fs_weight", {}));
    setProLocal(ld("fs_pro", null));
    setAppliedCoupon(ld("fs_coupon", null));
    setBookings(ld("fs_bookings", []));

    const d = localToday();
    const u = ld<any>("fs_usage", {});
    setUsage(u.date === d ? { previewUsed: false, ...u } : { date: d, ai: 0, cam: 0, previewUsed: false });

    try {
      const savedTheme = localStorage.getItem("fs_theme");
      const preferDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const t = savedTheme === "dark" || savedTheme === "light" ? savedTheme : preferDark ? "dark" : "light";
      setTheme(t);
      document.documentElement.dataset.theme = t;
    } catch {}
  }, [initialSession?.user]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("fs_theme", next);
      } catch {}
      return next;
    });
  }, []);

  const applyCloudProfile = useCallback((row: any, usr: any) => {
    setCloudProfile(row);
    sv("fs_auth_snap", { user: usr, cloudProfile: row });
    if (proFromCloud(row)) {
      const np = { active: true, planId: row.plan_id || "pro_monthly", expiresAt: row.pro_expires_at, source: "supabase" };
      sv("fs_pro", np);
      setProLocal(np);
    } else {
      // The account is not Pro (expired or revoked): drop any stale local unlock.
      try {
        localStorage.removeItem("fs_pro");
      } catch {}
      setProLocal(null);
    }
  }, []);

  const syncAllToSupabase = useCallback(
    async (explicitUser?: any, explicitCfg?: InitialRuntimeConfig): Promise<boolean> => {
      if (syncingRef.current) return true;
      const cfg = explicitCfg || config;
      const usr = explicitUser || user;
      const sb = getBrowserSupabase(cfg.supabaseUrl, cfg.supabaseAnonKey);
      if (!sb || !usr) return false;

      syncingRef.current = true;
      try {
        const uid = usr.id;
        const localProf = ld<ProfileAnswers>("fs", {});
        const lPlan = ld<BuiltPlan | null>("fs_plan", null);
        const lLogs = ld<Record<string, any>>("fs_log", {});
        const lWater = ld<Record<string, number>>("fs_water", {});
        const lWeight = ld<Record<string, number>>("fs_weight", {});

        const { data: rows } = await sb.from("profiles").select("*").eq("id", uid).limit(1);
        const existing = rows?.[0];
        let latestCloud = existing;

        const editable = (p: ProfileAnswers, fallback: any = {}) => ({
          name: p.name || fallback.name || usr.user_metadata?.full_name || usr.email?.split("@")[0] || "Athlete",
          age: Number(p.age) || fallback.age || null,
          gender: p.gender || fallback.gender || null,
          height: Number(p.height) || fallback.height || null,
          weight: Number(p.weight) || fallback.weight || null,
          goal: p.goal || fallback.goal || null,
          level: p.level || fallback.level || null,
          days: Number(p.days) || fallback.days || null,
          place: p.place || fallback.place || null,
          activity: p.activity || fallback.activity || null,
          conditions: p.cond || fallback.conditions || [],
          diet: p.diet || fallback.diet || null,
          allergy: p.allergy || fallback.allergy || [],
          notes: p.notes ?? fallback.notes ?? null
        });

        if (!existing) {
          const { data: created } = await sb
            .from("profiles")
            .upsert({ id: uid, email: usr.email, ...editable(localProf) })
            .select()
            .single();
          latestCloud = created || existing;
        } else if (!localProf.name && existing.name) {
          const hydrated = profileFromCloud(existing);
          if (hydrated) {
            sv("fs", hydrated);
            setProfile(hydrated);
          }
        } else if (localProf.name) {
          const { data: updated } = await sb
            .from("profiles")
            .update({ ...editable(localProf, existing), updated_at: new Date().toISOString() })
            .eq("id", uid)
            .select()
            .single();
          if (updated) latestCloud = updated;
        }

        if (latestCloud) applyCloudProfile(latestCloud, usr);

        if (!lPlan) {
          const profObj = profileFromCloud(latestCloud) || localProf;
          if (profObj.height && profObj.weight && profObj.name) {
            const rebuilt = buildPlan(profObj);
            sv("fs_plan", rebuilt);
            setSavedPlan(rebuilt);
          }
        } else {
          await sb.from("workout_plans").upsert({
            user_id: uid,
            kcal: lPlan.kcal,
            protein: lPlan.pro,
            carbs: lPlan.carb,
            fat: lPlan.fat,
            bmi: Number(lPlan.bmi) || null,
            weight_status: lPlan.ws,
            week_schedule: lPlan.wk,
            updated_at: new Date().toISOString()
          });
        }

        const now = new Date().toISOString();
        const logRows = Object.keys(lLogs)
          .sort()
          .slice(-21)
          .filter(k => lLogs[k]?.x)
          .map(k => ({ user_id: uid, log_date: k, exercises: lLogs[k].x || {}, camera_reps: lLogs[k].r || {}, updated_at: now }));
        if (logRows.length) await sb.from("daily_logs").upsert(logRows, { onConflict: "user_id,log_date" });

        const waterRows = Object.keys(lWater)
          .sort()
          .slice(-21)
          .map(k => ({ user_id: uid, log_date: k, water_ml: Number(lWater[k]) || 0, updated_at: now }));
        if (waterRows.length) await sb.from("hydration_logs").upsert(waterRows, { onConflict: "user_id,log_date" });

        const weightRows = Object.keys(lWeight)
          .sort()
          .slice(-60)
          .map(k => ({ user_id: uid, log_date: k, weight_kg: Number(lWeight[k]), updated_at: now }));
        // weight_logs is created by the Dec 2026 migration; ignore if it isn't there yet.
        if (weightRows.length) await sb.from("weight_logs").upsert(weightRows, { onConflict: "user_id,log_date" });

        return true;
      } catch {
        return false;
      } finally {
        syncingRef.current = false;
      }
    },
    [config, user, applyCloudProfile]
  );

  /** Coalesces rapid changes (ticking exercises, logging water) into one sync. */
  const scheduleSync = useCallback(() => {
    if (!user) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => syncAllToSupabase(), 1500);
  }, [user, syncAllToSupabase]);

  // Boot Supabase once.
  useEffect(() => {
    let channel: any = null;
    let authSub: { unsubscribe: () => void } | null = null;
    let active = true;

    async function boot() {
      let activeCfg = config;
      if (!activeCfg.supabaseEnabled) {
        try {
          const r = await fetch("/api/config", { cache: "no-store" });
          if (r.ok) {
            const j = await r.json();
            activeCfg = { ...activeCfg, ...j };
            if (active) setConfig(activeCfg);
          }
        } catch {}
      }

      const sb = getBrowserSupabase(activeCfg.supabaseUrl, activeCfg.supabaseAnonKey);
      if (!sb) {
        if (active) setAuthReady(true);
        return;
      }

      fetch(`${activeCfg.supabaseUrl}/auth/v1/settings`, { headers: { apikey: activeCfg.supabaseAnonKey } })
        .then(r => (r.ok ? r.json() : null))
        .then(sj => {
          if (sj && active) setGoogleEnabled(Boolean(sj?.external?.google));
        })
        .catch(() => {});

      const urlParams = new URLSearchParams(window.location.search);
      const oauthErr =
        urlParams.get("error_description") || new URLSearchParams(window.location.hash.replace(/^#/, "")).get("error_description");
      if (oauthErr && active) showToast("Sign-in didn't finish: " + oauthErr.slice(0, 80), "!", "warn", 5000);

      const { data } = await sb.auth.getSession();
      if (data?.session && active) {
        setUser(data.session.user);
        setAuthToken(data.session.access_token);
        await syncAllToSupabase(data.session.user, activeCfg);
        channel = sb
          .channel("fs-profile-rt")
          .on(
            "postgres_changes",
            { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${data.session.user.id}` },
            payload => {
              if (payload.new && active) applyCloudProfile(payload.new, data.session?.user);
            }
          )
          .subscribe();
      } else if (active) {
        try {
          localStorage.removeItem("fs_auth_snap");
        } catch {}
        if (!initialSession?.user) setUser(null);
      }

      if (active) setAuthReady(true);

      const { data: sub } = sb.auth.onAuthStateChange(async (event, session) => {
        if (!active) return;
        setUser(session ? session.user : null);
        setAuthToken(session ? session.access_token : "");
        setAuthReady(true);
        if (session?.user && event === "SIGNED_IN") {
          await syncAllToSupabase(session.user, activeCfg);
        } else if (!session) {
          setCloudProfile(null);
          try {
            localStorage.removeItem("fs_auth_snap");
          } catch {}
        }
      });
      authSub = sub?.subscription || null;
    }

    boot();
    return () => {
      active = false;
      authSub?.unsubscribe();
      if (channel) {
        try {
          getBrowserSupabase(config.supabaseUrl, config.supabaseAnonKey)?.removeChannel(channel);
        } catch {}
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isPro = useMemo(() => {
    if (cloudProfile) return Boolean(proFromCloud(cloudProfile));
    if (proLocal && proLocal.active) return !proLocal.expiresAt || new Date(proLocal.expiresAt) > new Date();
    return false;
  }, [cloudProfile, proLocal]);

  const planId = useMemo(() => {
    if (!isPro) return "free";
    if (cloudProfile?.plan_id && cloudProfile.plan_id !== "free") return cloudProfile.plan_id;
    return proLocal?.planId || "pro_monthly";
  }, [isPro, cloudProfile, proLocal]);

  const isAdmin = Boolean(cloudProfile?.is_admin);

  const displayName = useMemo(() => {
    if (cloudProfile?.name) return String(cloudProfile.name);
    if (user?.user_metadata?.full_name) return String(user.user_metadata.full_name);
    if (profile?.name) return String(profile.name);
    if (user?.email) return String(user.email).split("@")[0];
    return "Guest";
  }, [cloudProfile, user, profile]);

  const updateProfile = useCallback((next: ProfileAnswers) => {
    setProfile(next);
    sv("fs", next);
  }, []);

  const saveBuiltPlan = useCallback(
    (nextPlan: BuiltPlan) => {
      setSavedPlan(nextPlan);
      sv("fs_plan", nextPlan);
      scheduleSync();
    },
    [scheduleSync]
  );

  const todayStr = localToday();

  const toggleExerciseDone = useCallback(
    (name: string, rx: string) => {
      const d = localToday();
      const w = Number(profile.weight) || 70;
      const prev = dailyRef.current;
      const next = { ...prev };
      const dayObj = { ...(next[d] || {}), x: { ...(next[d]?.x || {}) }, r: { ...(next[d]?.r || {}) } };
      const turnedOn = dayObj.x[name] == null;
      if (turnedOn) dayObj.x[name] = estimateExerciseKcal(name, rx, w);
      else {
        delete dayObj.x[name];
        delete dayObj.r[name];
      }
      if (!Object.keys(dayObj.x).length) delete next[d];
      else next[d] = dayObj;
      dailyRef.current = next;
      setDailyLogs(next);
      sv("fs_log", next);
      scheduleSync();
      return turnedOn;
    },
    [profile.weight, scheduleSync]
  );

  const hasExerciseToday = useCallback((name: string) => dailyLogs[localToday()]?.x?.[name] != null, [dailyLogs]);

  const logCameraSession = useCallback(
    (name: string, rx: string, reps: number) => {
      const d = localToday();
      const k = estimateExerciseKcal(name, rx, Number(profile.weight) || 70);
      const next = { ...dailyRef.current };
      const cur = next[d] || { x: {}, r: {} };
      const x = { ...(cur.x || {}) };
      const r = { ...(cur.r || {}) };
      x[name] = (x[name] || 0) + k;
      r[name] = (r[name] || 0) + reps;
      next[d] = { x, r };
      dailyRef.current = next;
      setDailyLogs(next);
      sv("fs_log", next);
      scheduleSync();
      return k;
    },
    [profile.weight, scheduleSync]
  );

  const waterTargetMl = useMemo(() => {
    const w = Number(profile.weight || 0);
    if (w >= 35 && w <= 200) return Math.min(4500, Math.max(2200, Math.round((w * 38) / 100) * 100));
    return 2750;
  }, [profile.weight]);

  const todayWaterMl = waterLogs[todayStr] || 0;

  const addWater = useCallback(
    (deltaMl: number) => {
      const d = localToday();
      const cur = waterRef.current[d] || 0;
      const updatedVal = Math.max(0, cur + deltaMl);
      const next = { ...waterRef.current, [d]: updatedVal };
      waterRef.current = next;
      setWaterLogs(next);
      sv("fs_water", next);
      if (deltaMl > 0) {
        const left = Math.max(0, waterTargetMl - updatedVal);
        showToast(
          left > 0 ? `Water logged. ${(updatedVal / 1000).toFixed(2)} L today, ${(left / 1000).toFixed(1)} L to go.` : "Water goal reached for today.",
          "💧",
          "good",
          2600
        );
      }
      scheduleSync();
      return updatedVal;
    },
    [waterTargetMl, showToast, scheduleSync]
  );

  const logWeight = useCallback(
    (kg: number) => {
      if (!(kg >= 20 && kg <= 300)) return;
      const d = localToday();
      setWeightLogs(prev => {
        const next = { ...prev, [d]: +kg.toFixed(1) };
        sv("fs_weight", next);
        return next;
      });
      // Keep the profile's current weight in step so calorie targets stay accurate.
      setProfile(prev => {
        const next = { ...prev, weight: +kg.toFixed(1) };
        sv("fs", next);
        return next;
      });
      showToast(`Weight saved: ${kg.toFixed(1)} kg`, "✓", "good");
      scheduleSync();
    },
    [showToast, scheduleSync]
  );

  const logScannedMeal = useCallback(
    async (meal: LoggedMeal) => {
      const d = localToday();
      const entry = { ...meal, loggedAt: Date.now() };
      setMealLogs(prev => {
        const next = { ...prev, [d]: [entry, ...(prev[d] || [])] };
        sv("fs_meal_log", next);
        return next;
      });
      showToast(`Logged: ${meal.totals?.kcal || 0} kcal, ${meal.totals?.protein_g || 0} g protein`, "✓", "good");
      try {
        const hdr: Record<string, string> = { "Content-Type": "application/json" };
        if (authToken) hdr.Authorization = "Bearer " + authToken;
        await fetch("/api/analyze-food", {
          method: "POST",
          headers: hdr,
          body: JSON.stringify({ action: "log", meal: entry, logDate: d })
        });
      } catch {}
    },
    [authToken, showToast]
  );

  const removeMealToday = useCallback((idx: number) => {
    const d = localToday();
    setMealLogs(prev => {
      const arr = [...(prev[d] || [])];
      arr.splice(idx, 1);
      const next = { ...prev, [d]: arr };
      sv("fs_meal_log", next);
      return next;
    });
  }, []);

  const AI_FREE_LIMIT = 3;
  const CAM_FREE_LIMIT = 2;
  const usageToday = usage.date === todayStr ? usage : { date: todayStr, ai: 0, cam: 0, previewUsed: false };
  const aiRemaining = isPro ? 999 : Math.max(0, AI_FREE_LIMIT - usageToday.ai);
  const camRemaining = isPro ? 999 : Math.max(0, CAM_FREE_LIMIT - usageToday.cam);
  const previewAvailable = !isPro && !usageToday.previewUsed;

  const bumpUsage = useCallback(
    (field: "ai" | "cam" | "preview", limit: number) => {
      if (isPro) return true;
      const d = localToday();
      const cur = ld<any>("fs_usage", {});
      const base = cur.date === d ? { previewUsed: false, ai: 0, cam: 0, ...cur } : { date: d, ai: 0, cam: 0, previewUsed: false };
      if (field === "preview") {
        if (base.previewUsed) return false;
        base.previewUsed = true;
      } else {
        if (base[field] >= limit) return false;
        base[field] += 1;
      }
      setUsage(base);
      sv("fs_usage", base);
      return true;
    },
    [isPro]
  );

  const recordAiUse = useCallback(() => bumpUsage("ai", AI_FREE_LIMIT), [bumpUsage]);
  const recordCamUse = useCallback(() => bumpUsage("cam", CAM_FREE_LIMIT), [bumpUsage]);
  const consumePreview = useCallback(() => bumpUsage("preview", 1), [bumpUsage]);

  const canAccessExercise = useCallback((name: string) => isPro || FREE_EXERCISES.has(name), [isPro]);

  const openUpgrade = useCallback((reason = "general", previewCb: (() => void) | null = null) => {
    setUpgradeModal({ open: true, reason, previewCb });
  }, []);

  const closeUpgrade = useCallback(() => {
    setUpgradeModal({ open: false, reason: "general", previewCb: null });
  }, []);

  const clearAppliedCoupon = useCallback(() => {
    setAppliedCoupon(null);
    sv("fs_coupon", null);
  }, []);

  const verifyAndUnlock = useCallback(
    async (payload: any, onSuccess?: (res: any) => void) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (authToken) headers.Authorization = "Bearer " + authToken;
      let verified: any = null;
      let errMsg = "";
      try {
        const r = await fetch("/api/verify-payment", { method: "POST", headers, body: JSON.stringify(payload) });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.verified) verified = j;
        else errMsg = j.error || "";
      } catch {
        errMsg = "network";
      }

      if (!verified) {
        // Never unlock on an unverified payment. Razorpay's webhook will still credit
        // the account if money was captured.
        showToast(
          errMsg === "network"
            ? "We couldn't confirm the payment. If money was debited, Pro activates automatically within a few minutes."
            : `Payment not confirmed: ${errMsg || "please try again"}.`,
          "!",
          "warn",
          6500
        );
        setSandboxOrder(null);
        return;
      }

      const pId = String(verified.planId || payload.planId || "");
      if (pId.startsWith("pro_")) {
        const np = { active: true, planId: pId, expiresAt: verified.expiresAt, paymentId: payload.razorpay_payment_id };
        sv("fs_pro", np);
        setProLocal(np);
        clearAppliedCoupon();
        if (cloudProfile) {
          const updatedCloud = { ...cloudProfile, tier: "pro", plan_id: pId, pro_expires_at: verified.expiresAt };
          setCloudProfile(updatedCloud);
          sv("fs_auth_snap", { user, cloudProfile: updatedCloud });
        }
        showToast("You're on FitSaathi Pro. Everything is unlocked.", "✦", "good", 4200);
      } else {
        showToast("Payment confirmed.", "✓", "good", 3800);
      }

      setSandboxOrder(null);
      closeUpgrade();
      if (typeof onSuccess === "function") onSuccess({ ...verified, razorpay_payment_id: payload.razorpay_payment_id });
    },
    [authToken, clearAppliedCoupon, closeUpgrade, cloudProfile, showToast, user]
  );

  const redeemCoupon = useCallback(
    async (rawCode: string) => {
      const code = String(rawCode || "").trim().toUpperCase();
      if (!code) return { ok: false, error: "Enter a coupon code first." };
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (authToken) headers.Authorization = "Bearer " + authToken;

      try {
        const r = await fetch("/api/redeem-coupon", { method: "POST", headers, body: JSON.stringify({ code }) });
        const j = await r.json();
        if (!r.ok) {
          if (j.needsAuth) setAuthOpen(true);
          return { ok: false, error: j.error || "That code didn't work.", needsAuth: Boolean(j.needsAuth) };
        }

        if (j.freeBypass) {
          const np = { active: true, planId: j.planId || "pro_yearly", expiresAt: j.expiresAt, coupon: code };
          sv("fs_pro", np);
          setProLocal(np);
          if (cloudProfile) {
            const updatedCloud = { ...cloudProfile, tier: "pro", plan_id: j.planId || "pro_yearly", pro_expires_at: j.expiresAt };
            setCloudProfile(updatedCloud);
            sv("fs_auth_snap", { user, cloudProfile: updatedCloud });
          }
          showToast(`Code ${code} applied. Pro is on for ${j.durationDays} days.`, "✓", "good", 4500);
          closeUpgrade();
          return { ok: true, freeBypass: true, data: j };
        }

        const cpObj = { code, discountPct: j.discountPct, planId: j.planId };
        setAppliedCoupon(cpObj);
        sv("fs_coupon", cpObj);
        showToast(`${j.discountPct}% off applied to checkout.`, "✓", "good");
        return { ok: true, freeBypass: false, discountPct: j.discountPct };
      } catch {
        return { ok: false, error: "Couldn't check the code. Check your connection and try again." };
      }
    },
    [authToken, closeUpgrade, cloudProfile, showToast, user]
  );

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve, reject) => {
      if ((window as any).Razorpay) return resolve(true);
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = () => resolve(true);
      s.onerror = () => reject(new Error("Could not load Razorpay Checkout"));
      document.head.appendChild(s);
    });

  const startCheckout = useCallback(
    async (pId: string, onSuccess?: (res: any) => void) => {
      if (!user) {
        // Pro must belong to an account, otherwise it's lost on a new phone or after clearing data.
        showToast("Sign in first so Pro is saved to your account.", "!", "info", 4000);
        setAuthOpen(true);
        return;
      }
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (authToken) headers.Authorization = "Bearer " + authToken;

      let orderRes: any = null;
      let err = "";
      try {
        const r = await fetch("/api/create-order", {
          method: "POST",
          headers,
          body: JSON.stringify({ planId: pId, couponCode: appliedCoupon?.code || "" })
        });
        const j = await r.json().catch(() => ({}));
        if (r.ok) orderRes = j;
        else err = j.error || "";
      } catch {}

      if (!orderRes) {
        showToast(err ? `Couldn't start payment: ${err}` : "Couldn't start payment. Check your connection and try again.", "!", "warn");
        return;
      }

      if (!orderRes.demoMode && orderRes.keyId) {
        try {
          await loadRazorpayScript();
          const RazorpayCtor = (window as any).Razorpay;
          const rzp = new RazorpayCtor({
            key: orderRes.keyId,
            amount: orderRes.order.amount,
            currency: orderRes.order.currency,
            name: "FitSaathi",
            description: orderRes.planLabel,
            order_id: orderRes.order.id,
            prefill: { name: user?.user_metadata?.full_name || "", email: user?.email || "" },
            notes: { planId: pId, userId: user?.id || "guest" },
            theme: { color: "#2A2F8F" },
            handler: async (resp: any) => {
              await verifyAndUnlock(
                {
                  planId: pId,
                  demoMode: false,
                  razorpay_order_id: resp.razorpay_order_id,
                  razorpay_payment_id: resp.razorpay_payment_id,
                  razorpay_signature: resp.razorpay_signature
                },
                onSuccess
              );
            }
          });
          rzp.on?.("payment.failed", (resp: any) => {
            showToast(`Payment failed: ${resp?.error?.description || "try another method"}.`, "!", "warn", 5000);
          });
          rzp.open();
          return;
        } catch {
          showToast("Couldn't open Razorpay. Disable ad-blockers for this site and try again.", "!", "warn");
          return;
        }
      }

      setSandboxOrder({ orderRes, onSuccess });
    },
    [appliedCoupon, authToken, user, verifyAndUnlock, showToast]
  );

  const signOut = useCallback(async () => {
    const sb = getBrowserSupabase(config.supabaseUrl, config.supabaseAnonKey);
    if (sb) await sb.auth.signOut();
    try {
      // Pro belongs to the account, so it must not stay unlocked on this device.
      ["fs_demo_user", "fs_auth_snap", "fs_coupon", "fs_pro"].forEach(k => localStorage.removeItem(k));
    } catch {}
    setUser(null);
    setCloudProfile(null);
    setProLocal(null);
    setAuthToken("");
    setAppliedCoupon(null);
    setAuthOpen(false);
    showToast("Signed out.", "✓", "good");
  }, [config.supabaseUrl, config.supabaseAnonKey, showToast]);

  const addBooking = useCallback((b: BookingEntry) => {
    setBookings(prev => {
      const next = [b, ...prev];
      sv("fs_bookings", next);
      return next;
    });
  }, []);

  const askCoach = useCallback((prompt: string) => {
    setPendingPrompt(prompt);
    setAiOpen(true);
  }, []);
  const clearPendingPrompt = useCallback(() => setPendingPrompt(""), []);

  const value: AppContextValue = {
    config,
    googleEnabled,
    authReady,
    user,
    cloudProfile,
    authToken,
    isPro,
    planId,
    isAdmin,
    displayName,
    profile,
    savedPlan,
    dailyLogs,
    waterLogs,
    mealLogs,
    weightLogs,
    bookings,
    appliedCoupon,
    clearAppliedCoupon,
    theme,
    toggleTheme,
    toasts,
    dismissToast,
    showToast,
    updateProfile,
    saveBuiltPlan,
    toggleExerciseDone,
    hasExerciseToday,
    logCameraSession,
    addWater,
    waterTargetMl,
    todayWaterMl,
    logWeight,
    logScannedMeal,
    removeMealToday,
    aiRemaining,
    camRemaining,
    recordAiUse,
    recordCamUse,
    previewAvailable,
    consumePreview,
    canAccessExercise,
    authOpen,
    setAuthOpen,
    upgradeModal,
    openUpgrade,
    closeUpgrade,
    sandboxOrder,
    setSandboxOrder,
    redeemCoupon,
    startCheckout,
    verifyAndUnlock,
    demoModalExercise,
    openDemoModal: setDemoModalExercise,
    coachModalExercise,
    openCoachModal: setCoachModalExercise,
    aiOpen,
    setAiOpen,
    pendingPrompt,
    askCoach,
    clearPendingPrompt,
    syncAllToSupabase,
    signOut,
    addBooking,
    todayStr
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
