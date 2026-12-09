"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase/client";
import {
  BuiltPlan,
  buildPlan,
  estimateExerciseKcal,
  FREE_EXERCISES,
  ProfileAnswers
} from "@/lib/fitness-engine";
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
  mealLogs: Record<string, Array<MealAnalysisResult & { mealSlot?: string }>>;
  bookings: BookingEntry[];
  appliedCoupon: AppliedCoupon | null;
  clearAppliedCoupon: () => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  toasts: ToastItem[];
  showToast: (msg: string, icon?: string, type?: "good" | "warn" | "info", duration?: number) => void;
  updateProfile: (next: ProfileAnswers) => void;
  saveBuiltPlan: (nextPlan: BuiltPlan) => void;
  toggleExerciseDone: (name: string, rx: string) => boolean;
  hasExerciseToday: (name: string) => boolean;
  logCameraSession: (name: string, rx: string, reps: number) => number;
  addWater: (deltaMl: number) => number;
  waterTargetMl: number;
  todayWaterMl: number;
  logScannedMeal: (meal: MealAnalysisResult & { mealSlot?: string }) => Promise<void>;
  removeMealToday: (idx: number) => void;
  aiRemaining: number;
  camRemaining: number;
  recordAiUse: () => boolean;
  recordCamUse: () => boolean;
  canAccessExercise: (name: string) => boolean;
  authOpen: boolean;
  setAuthOpen: (v: boolean) => void;
  upgradeModal: { open: boolean; reason: string; previewCb?: (() => void) | null };
  openUpgrade: (reason?: string, previewCb?: (() => void) | null) => void;
  closeUpgrade: () => void;
  sandboxOrder: any;
  setSandboxOrder: (v: any) => void;
  redeemCoupon: (rawCode: string) => Promise<{ ok: boolean; error?: string; freeBypass?: boolean; discountPct?: number; data?: any }>;
  startCheckout: (planId: string, onSuccess?: (res: any) => void) => Promise<void>;
  verifyAndUnlock: (payload: any, onSuccess?: (res: any) => void) => Promise<void>;
  demoModalExercise: string | null;
  openDemoModal: (name: string | null) => void;
  coachModalExercise: string | null;
  openCoachModal: (name: string | null) => void;
  aiOpen: boolean;
  setAiOpen: (v: boolean) => void;
  syncAllToSupabase: (explicitUser?: any, explicitCfg?: InitialRuntimeConfig) => Promise<boolean>;
  signOut: () => Promise<void>;
  addBooking: (b: BookingEntry) => void;
  todayStr: string;
}

const AppContext = createContext<AppContextValue | null>(null);

const localToday = (d = new Date()) =>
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
  const [mealLogs, setMealLogs] = useState<Record<string, any[]>>({});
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

  const toastIdRef = useRef(1);
  const syncingRef = useRef(false);

  const showToast = useCallback((msg: string, icon = "✓", type: "good" | "warn" | "info" = "good", duration = 3200) => {
    const id = toastIdRef.current++;
    setToasts(prev => [...prev, { id, msg, icon, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  }, []);

  // Hydrate instant client cache BEFORE Supabase async check finishes so UI never flashes unauthenticated state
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
    setProLocal(ld("fs_pro", null));
    setAppliedCoupon(ld("fs_coupon", null));
    setBookings(ld("fs_bookings", []));

    const d = localToday();
    const u = ld<any>("fs_usage", {});
    setUsage(u.date === d ? u : { date: d, ai: 0, cam: 0, previewUsed: false });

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

        const { data: rows } = await sb.from("profiles").select("*").eq("id", uid).limit(1);
        const existing = rows?.[0];

        let latestCloud = existing;

        if (!existing) {
          const insertRow = {
            id: uid,
            email: usr.email,
            name: localProf.name || usr.user_metadata?.full_name || usr.email?.split("@")[0] || "Athlete",
            age: Number(localProf.age) || null,
            gender: localProf.gender || null,
            height: Number(localProf.height) || null,
            weight: Number(localProf.weight) || null,
            goal: localProf.goal || null,
            level: localProf.level || null,
            days: Number(localProf.days) || null,
            place: localProf.place || null,
            activity: localProf.activity || null,
            conditions: localProf.cond || [],
            diet: localProf.diet || null,
            allergy: localProf.allergy || [],
            notes: localProf.notes || null
          };
          const { data: created } = await sb.from("profiles").upsert(insertRow).select().single();
          latestCloud = created || insertRow;
        } else if (!localProf.name && existing.name) {
          const hydrated = profileFromCloud(existing);
          if (hydrated) {
            sv("fs", hydrated);
            setProfile(hydrated);
          }
        } else if (localProf.name) {
          const { data: updated } = await sb
            .from("profiles")
            .update({
              name: localProf.name,
              age: Number(localProf.age) || existing.age,
              gender: localProf.gender || existing.gender,
              height: Number(localProf.height) || existing.height,
              weight: Number(localProf.weight) || existing.weight,
              goal: localProf.goal || existing.goal,
              level: localProf.level || existing.level,
              days: Number(localProf.days) || existing.days,
              place: localProf.place || existing.place,
              activity: localProf.activity || existing.activity,
              conditions: localProf.cond || existing.conditions,
              diet: localProf.diet || existing.diet,
              allergy: localProf.allergy || existing.allergy,
              notes: localProf.notes ?? existing.notes,
              updated_at: new Date().toISOString()
            })
            .eq("id", uid)
            .select()
            .single();
          if (updated) latestCloud = updated;
        }

        if (latestCloud) {
          setCloudProfile(latestCloud);
          sv("fs_auth_snap", { user: usr, cloudProfile: latestCloud });
          if (latestCloud.tier === "pro") {
            const nextPro = {
              active: true,
              planId: latestCloud.plan_id || "pro_monthly",
              expiresAt: latestCloud.pro_expires_at,
              source: "supabase"
            };
            sv("fs_pro", nextPro);
            setProLocal(nextPro);
          }
        }

        // Hydrate workout plan from cloud if local is missing
        if (!lPlan) {
          const { data: wpRows } = await sb.from("workout_plans").select("*").eq("user_id", uid).limit(1);
          const wp = wpRows?.[0];
          const profObj = profileFromCloud(latestCloud) || localProf;
          if (wp && profObj.height && profObj.weight) {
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

        for (const dateKey of Object.keys(lLogs).slice(-14)) {
          const entry = lLogs[dateKey];
          if (entry && entry.x) {
            await sb.from("daily_logs").upsert(
              {
                user_id: uid,
                log_date: dateKey,
                exercises: entry.x || {},
                camera_reps: entry.r || {},
                updated_at: new Date().toISOString()
              },
              { onConflict: "user_id,log_date" }
            );
          }
        }

        for (const dateKey of Object.keys(lWater).slice(-14)) {
          await sb.from("hydration_logs").upsert(
            {
              user_id: uid,
              log_date: dateKey,
              water_ml: Number(lWater[dateKey]) || 0,
              updated_at: new Date().toISOString()
            },
            { onConflict: "user_id,log_date" }
          );
        }

        return true;
      } catch {
        return false;
      } finally {
        syncingRef.current = false;
      }
    },
    [config, user]
  );

  // Initialize Supabase browser client once on mount
  useEffect(() => {
    let channel: any = null;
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

      try {
        const sr = await fetch(`${activeCfg.supabaseUrl}/auth/v1/settings`, {
          headers: { apikey: activeCfg.supabaseAnonKey }
        });
        if (sr.ok) {
          const sj = await sr.json();
          if (active) setGoogleEnabled(Boolean(sj?.external?.google));
        }
      } catch {}

      const urlParams = new URLSearchParams(window.location.search);
      const oauthErr =
        urlParams.get("error_description") ||
        new URLSearchParams(window.location.hash.replace(/^#/, "")).get("error_description");
      if (oauthErr && active) {
        showToast("Sign-in notice: " + oauthErr.slice(0, 80), "!", "warn", 5000);
      }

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
              if (payload.new && active) {
                setCloudProfile(payload.new);
                sv("fs_auth_snap", { user: data.session?.user, cloudProfile: payload.new });
                if (payload.new.tier === "pro") {
                  const np = {
                    active: true,
                    planId: payload.new.plan_id || "pro_monthly",
                    expiresAt: payload.new.pro_expires_at,
                    source: "supabase"
                  };
                  sv("fs_pro", np);
                  setProLocal(np);
                }
              }
            }
          )
          .subscribe();
      } else if (!initialSession?.user && active) {
        // Clear stale auth snap only if confirmed signed out on client
        try {
          localStorage.removeItem("fs_auth_snap");
        } catch {}
        setUser(null);
      }

      if (active) setAuthReady(true);

      sb.auth.onAuthStateChange(async (event, session) => {
        if (!active) return;
        setUser(session ? session.user : null);
        setAuthToken(session ? session.access_token : "");
        setAuthReady(true);
        if (session?.user && (event === "SIGNED_IN" || event === "USER_UPDATED")) {
          await syncAllToSupabase(session.user, activeCfg);
        } else if (!session) {
          setCloudProfile(null);
          try {
            localStorage.removeItem("fs_auth_snap");
          } catch {}
        }
      });
    }

    boot();
    return () => {
      active = false;
      if (channel) {
        try {
          getBrowserSupabase(config.supabaseUrl, config.supabaseAnonKey)?.removeChannel(channel);
        } catch {}
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isPro = useMemo(() => {
    if (cloudProfile && cloudProfile.tier === "pro") {
      if (!cloudProfile.pro_expires_at || new Date(cloudProfile.pro_expires_at) > new Date()) return true;
    }
    if (proLocal && proLocal.active) {
      if (!proLocal.expiresAt || new Date(proLocal.expiresAt) > new Date()) return true;
    }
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
    if (user?.email) return String(user.email).split("@")[0];
    return String(profile?.name || "Account");
  }, [cloudProfile, user, profile]);

  const updateProfile = useCallback((next: ProfileAnswers) => {
    setProfile(next);
    sv("fs", next);
  }, []);

  const saveBuiltPlan = useCallback(
    (nextPlan: BuiltPlan) => {
      setSavedPlan(nextPlan);
      sv("fs_plan", nextPlan);
      if (user) syncAllToSupabase();
    },
    [user, syncAllToSupabase]
  );

  const todayStr = localToday();

  const toggleExerciseDone = useCallback(
    (name: string, rx: string) => {
      const d = localToday();
      const w = Number(profile.weight) || 70;
      let turnedOn = false;
      setDailyLogs(prev => {
        const next = { ...prev };
        const dayObj = { ...(next[d] || { x: {} }), x: { ...((next[d] && next[d].x) || {}) } };
        if (dayObj.x[name] != null) {
          delete dayObj.x[name];
          if (dayObj.r) {
            dayObj.r = { ...dayObj.r };
            delete dayObj.r[name];
          }
          turnedOn = false;
        } else {
          dayObj.x[name] = estimateExerciseKcal(name, rx, w);
          turnedOn = true;
        }
        if (!Object.keys(dayObj.x).length) delete next[d];
        else next[d] = dayObj;
        sv("fs_log", next);
        return next;
      });
      if (user) setTimeout(() => syncAllToSupabase(), 50);
      return turnedOn;
    },
    [profile.weight, user, syncAllToSupabase]
  );

  const hasExerciseToday = useCallback(
    (name: string) => {
      const d = localToday();
      return dailyLogs[d]?.x?.[name] != null;
    },
    [dailyLogs]
  );

  const logCameraSession = useCallback(
    (name: string, rx: string, reps: number) => {
      const d = localToday();
      const k = estimateExerciseKcal(name, rx, Number(profile.weight) || 70);
      setDailyLogs(prev => {
        const next = { ...prev };
        const cur = next[d] || { x: {}, r: {} };
        const x = { ...(cur.x || {}) };
        const r = { ...(cur.r || {}) };
        x[name] = (r[name] != null ? x[name] || 0 : 0) + k;
        r[name] = (r[name] || 0) + reps;
        next[d] = { x, r };
        sv("fs_log", next);
        return next;
      });
      if (user) setTimeout(() => syncAllToSupabase(), 50);
      return k;
    },
    [profile.weight, user, syncAllToSupabase]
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
      let updatedVal = 0;
      setWaterLogs(prev => {
        const cur = prev[d] || 0;
        updatedVal = Math.max(0, cur + deltaMl);
        const next = { ...prev, [d]: updatedVal };
        sv("fs_water", next);
        return next;
      });
      if (deltaMl > 0) {
        const glasses = Math.round(updatedVal / 250);
        showToast(`+${deltaMl} ml logged (${updatedVal} / ${waterTargetMl} ml · ~${glasses} glasses)`, "✓", "good", 2600);
      }
      if (user) setTimeout(() => syncAllToSupabase(), 50);
      return updatedVal;
    },
    [waterTargetMl, showToast, user, syncAllToSupabase]
  );

  const logScannedMeal = useCallback(
    async (meal: MealAnalysisResult & { mealSlot?: string }) => {
      const d = localToday();
      setMealLogs(prev => {
        const next = { ...prev, [d]: [meal, ...(prev[d] || [])] };
        sv("fs_meal_log", next);
        return next;
      });
      showToast(`Logged ${meal.mealTitle} (${meal.totals?.kcal || 0} kcal)`, "✓", "good");
      try {
        const hdr: Record<string, string> = { "Content-Type": "application/json" };
        if (authToken) hdr.Authorization = "Bearer " + authToken;
        await fetch("/api/analyze-food", {
          method: "POST",
          headers: hdr,
          body: JSON.stringify({ action: "log", meal })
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
  const aiRemaining = isPro ? 999 : Math.max(0, AI_FREE_LIMIT - (usage.date === todayStr ? usage.ai : 0));
  const camRemaining = isPro ? 999 : Math.max(0, CAM_FREE_LIMIT - (usage.date === todayStr ? usage.cam : 0));

  const recordAiUse = useCallback(() => {
    if (isPro) return true;
    const d = localToday();
    const cur = usage.date === d ? usage : { date: d, ai: 0, cam: 0, previewUsed: false };
    if (cur.ai >= AI_FREE_LIMIT) return false;
    const next = { ...cur, ai: cur.ai + 1 };
    setUsage(next);
    sv("fs_usage", next);
    return true;
  }, [isPro, usage]);

  const recordCamUse = useCallback(() => {
    if (isPro) return true;
    const d = localToday();
    const cur = usage.date === d ? usage : { date: d, ai: 0, cam: 0, previewUsed: false };
    if (cur.cam >= CAM_FREE_LIMIT) return false;
    const next = { ...cur, cam: cur.cam + 1 };
    setUsage(next);
    sv("fs_usage", next);
    return true;
  }, [isPro, usage]);

  const canAccessExercise = useCallback(
    (name: string) => isPro || FREE_EXERCISES.has(name),
    [isPro]
  );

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
      let verifiedData: any = null;
      try {
        const r = await fetch("/api/verify-payment", {
          method: "POST",
          headers,
          body: JSON.stringify(payload)
        });
        if (r.ok) verifiedData = await r.json();
      } catch {}

      const days = payload.planId === "pro_yearly" ? 365 : payload.planId === "pro_monthly" ? 30 : 0;
      const expiresAt =
        verifiedData?.expiresAt || (days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null);

      if (String(payload.planId || "").startsWith("pro_")) {
        const np = {
          active: true,
          planId: payload.planId,
          expiresAt,
          paymentId: payload.razorpay_payment_id
        };
        sv("fs_pro", np);
        setProLocal(np);
        clearAppliedCoupon();
        if (cloudProfile) {
          const updatedCloud = { ...cloudProfile, tier: "pro", plan_id: payload.planId, pro_expires_at: expiresAt };
          setCloudProfile(updatedCloud);
          sv("fs_auth_snap", { user, cloudProfile: updatedCloud });
        }
        showToast("Welcome to FitSaathi Pro! All features unlocked.", "✦", "good", 4200);
      } else {
        showToast("Consultation payment confirmed.", "✓", "good", 3800);
      }

      setSandboxOrder(null);
      closeUpgrade();
      if (typeof onSuccess === "function") onSuccess(verifiedData || { verified: true, expiresAt });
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
        const r = await fetch("/api/redeem-coupon", {
          method: "POST",
          headers,
          body: JSON.stringify({ code })
        });
        const j = await r.json();
        if (!r.ok) return { ok: false, error: j.error || "Invalid coupon code." };

        if (j.freeBypass) {
          const np = { active: true, planId: j.planId || "pro_yearly", expiresAt: j.expiresAt, coupon: code };
          sv("fs_pro", np);
          setProLocal(np);
          const cpObj = { code, discountPct: 100, planId: j.planId || "pro_yearly" };
          setAppliedCoupon(cpObj);
          sv("fs_coupon", cpObj);
          if (cloudProfile) {
            const updatedCloud = { ...cloudProfile, tier: "pro", plan_id: j.planId || "pro_yearly", pro_expires_at: j.expiresAt };
            setCloudProfile(updatedCloud);
            sv("fs_auth_snap", { user, cloudProfile: updatedCloud });
          }
          showToast(`Coupon ${code} applied! Pro unlocked for ${j.durationDays} days.`, "✓", "good", 4500);
          closeUpgrade();
          return { ok: true, freeBypass: true, data: j };
        }

        const cpObj = { code, discountPct: j.discountPct, planId: j.planId };
        setAppliedCoupon(cpObj);
        sv("fs_coupon", cpObj);
        showToast(`${j.discountPct}% discount applied to checkout prices.`, "✓", "good");
        return { ok: true, freeBypass: false, discountPct: j.discountPct };
      } catch {
        return { ok: false, error: "Could not verify coupon. Check internet connection." };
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
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (authToken) headers.Authorization = "Bearer " + authToken;

      let orderRes: any = null;
      try {
        const r = await fetch("/api/create-order", {
          method: "POST",
          headers,
          body: JSON.stringify({
            planId: pId,
            userId: user?.id || "guest",
            couponCode: appliedCoupon?.code || ""
          })
        });
        if (r.ok) orderRes = await r.json();
      } catch {}

      if (!orderRes) {
        showToast("Unable to start payment order. Please try again.", "!", "warn");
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
            name: "FitSaathi AI",
            description: orderRes.planLabel,
            order_id: orderRes.order.id,
            prefill: {
              name: user?.user_metadata?.full_name || "",
              email: user?.email || ""
            },
            theme: { color: "#2F80ED" },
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
          rzp.open();
          return;
        } catch {
          showToast("Unable to launch Razorpay Checkout.", "!", "warn");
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
      localStorage.removeItem("fs_demo_user");
      localStorage.removeItem("fs_auth_snap");
      localStorage.removeItem("fs_coupon");
    } catch {}
    setUser(null);
    setCloudProfile(null);
    setAuthToken("");
    setAppliedCoupon(null);
    setAuthOpen(false);
    showToast("Signed out cleanly.", "✓", "good");
  }, [config.supabaseUrl, config.supabaseAnonKey, showToast]);

  const addBooking = useCallback((b: BookingEntry) => {
    setBookings(prev => {
      const next = [b, ...prev];
      sv("fs_bookings", next);
      return next;
    });
  }, []);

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
    bookings,
    appliedCoupon,
    clearAppliedCoupon,
    theme,
    toggleTheme,
    toasts,
    showToast,
    updateProfile,
    saveBuiltPlan,
    toggleExerciseDone,
    hasExerciseToday,
    logCameraSession,
    addWater,
    waterTargetMl,
    todayWaterMl,
    logScannedMeal,
    removeMealToday,
    aiRemaining,
    camRemaining,
    recordAiUse,
    recordCamUse,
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
