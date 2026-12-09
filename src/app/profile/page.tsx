"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CloudUpload, Download, LogOut, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { streakDays } from "@/lib/stats";

const COND_LABEL: Record<string, string> = {
  knee: "Knee pain",
  back: "Back pain",
  shoulder: "Shoulder injury",
  bp: "High BP",
  diabetes: "Diabetes",
  thyroid: "Thyroid",
  asthma: "Asthma",
  dr: "Needs doctor's OK",
  none: "None"
};

const LOCAL_KEYS = ["fs", "fs_plan", "fs_log", "fs_water", "fs_meal_log", "fs_weight", "fs_bookings", "fs_usage", "fs_scan_usage", "fs_loc", "fs_coach_voice", "fs_coach_lang", "fs_chat"];

export default function ProfilePage() {
  const {
    user,
    cloudProfile,
    displayName,
    isPro,
    planId,
    isAdmin,
    profile,
    savedPlan,
    dailyLogs,
    mealLogs,
    weightLogs,
    waterLogs,
    setAuthOpen,
    openUpgrade,
    syncAllToSupabase,
    signOut,
    showToast
  } = useApp();
  const [tab, setTab] = useState<"health" | "data">("health");
  const [syncing, setSyncing] = useState(false);

  const name = displayName || profile.name || "Guest";
  const initial = name.trim().charAt(0).toUpperCase() || "F";
  const expires = cloudProfile?.pro_expires_at ? new Date(cloudProfile.pro_expires_at) : null;
  const daysLeft = expires ? Math.max(0, Math.ceil((expires.getTime() - Date.now()) / 86400000)) : null;
  const workoutDays = Object.values(dailyLogs).filter(d => Object.keys(d?.x || {}).length).length;
  const mealsLogged = Object.values(mealLogs).reduce((a, arr) => a + (arr?.length || 0), 0);

  function exportData() {
    const data = { exportedAt: new Date().toISOString(), profile, plan: savedPlan, workouts: dailyLogs, meals: mealLogs, water: waterLogs, weight: weightLogs };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `fitsaathi-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function clearLocal() {
    if (!window.confirm("Remove your plan, logs and settings from this device? If you're signed in, your synced copy stays in your account.")) return;
    LOCAL_KEYS.forEach(k => {
      try {
        localStorage.removeItem(k);
      } catch {}
    });
    window.location.href = "/";
  }

  const row = (k: string, v: React.ReactNode) => (
    <>
      <dt>{k}</dt>
      <dd>{v || <span className="faint">Not set</span>}</dd>
    </>
  );

  return (
    <div className="shell page">
      <div className="profile-top">
        <div className={`avatar-xl${isPro ? " pro" : ""}`} aria-hidden="true">
          {initial}
        </div>
        <div>
          <h1 style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)" }}>{name}</h1>
          <p className="muted">{user?.email || "Not signed in. Your data is saved on this device only."}</p>
        </div>
        <div className="cluster">
          {isAdmin && (
            <Link href="/admin" className="btn btn-quiet">
              <ShieldCheck size={17} /> Admin
            </Link>
          )}
          {user ? (
            <button type="button" className="btn btn-ghost" onClick={signOut}>
              <LogOut size={17} /> Sign out
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => setAuthOpen(true)}>
              Sign in to sync
            </button>
          )}
        </div>
      </div>

      <div className="grid-3" style={{ marginBottom: 26 }}>
        <div className={isPro ? "panel-neel" : "panel"}>
          <div className="stack" style={{ ["--gap" as any]: "8px" }}>
            <span className="small" style={{ opacity: 0.8 }}>
              Membership
            </span>
            <h2 style={{ fontSize: "1.5rem" }}>{isPro ? (planId === "pro_yearly" ? "Pro Annual" : planId === "pro_monthly" ? "Pro Monthly" : "Pro") : "Free"}</h2>
            <p className="small" style={{ opacity: 0.85 }}>
              {isPro
                ? expires
                  ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left, until ${expires.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}.`
                  : "Active."
                : "3 coach replies, 2 scans and 2 form checks a day."}
            </p>
            <div>
              {isPro ? (
                <Link href="/pricing" className="btn btn-accent btn-sm">
                  Extend
                </Link>
              ) : (
                <button type="button" className="btn btn-accent btn-sm" onClick={() => openUpgrade("account")}>
                  See Pro
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="panel">
          <span className="small muted">Workout days</span>
          <div className="num" style={{ fontSize: "2.4rem", margin: "6px 0 2px" }}>
            {workoutDays}
          </div>
          <span className="small muted">Current streak: {streakDays(dailyLogs)} days</span>
        </div>
        <div className="panel">
          <span className="small muted">Meals logged</span>
          <div className="num" style={{ fontSize: "2.4rem", margin: "6px 0 2px" }}>
            {mealsLogged}
          </div>
          <span className="small muted">{Object.keys(weightLogs).length} weigh-ins</span>
        </div>
      </div>

      <div className="tabs-line" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "health"} onClick={() => setTab("health")}>
          Health profile
        </button>
        <button type="button" role="tab" aria-selected={tab === "data"} onClick={() => setTab("data")}>
          Your data
        </button>
      </div>

      {tab === "health" ? (
        <div className="panel" role="tabpanel">
          <div className="panel-head">
            <div>
              <h3>What your plan is built on</h3>
              <p>Changing these rebuilds your workouts and meals.</p>
            </div>
            <Link href="/plan" className="btn btn-quiet btn-sm">
              <Pencil size={15} /> Edit
            </Link>
          </div>
          {profile.name || profile.age ? (
            <dl className="kv" style={{ gridTemplateColumns: "minmax(140px, 220px) 1fr" }}>
              {row("Age", profile.age ? `${profile.age} years` : "")}
              {row("Height and weight", profile.height && profile.weight ? `${profile.height} cm, ${profile.weight} kg` : "")}
              {row("Goal", profile.goal)}
              {row("Training", [profile.level, profile.days && `${profile.days} days a week`, profile.mins, profile.place].filter(Boolean).join(", "))}
              {row("Health", (profile.cond || []).map(c => COND_LABEL[c] || c).join(", "))}
              {row("Notes", profile.notes)}
              {row("Diet", profile.diet)}
              {row("Targets", savedPlan ? `${savedPlan.kcal} kcal and ${savedPlan.pro} g protein a day` : "")}
            </dl>
          ) : (
            <div className="empty">
              <b>No profile yet.</b>
              <span>Answer a few questions and FitSaathi builds your plan.</span>
              <div>
                <Link href="/plan" className="btn">
                  Build my plan
                </Link>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="stack" role="tabpanel" style={{ ["--gap" as any]: "16px" }}>
          <div className="panel spread" style={{ flexWrap: "wrap", gap: 14 }}>
            <div>
              <h3>Sync</h3>
              <p className="small muted">
                {user ? "Your plan and logs sync to your account automatically. Sync now if you've been offline." : "Sign in to back up your data and use it on another phone."}
              </p>
            </div>
            {user ? (
              <button
                type="button"
                className="btn btn-quiet"
                disabled={syncing}
                onClick={async () => {
                  setSyncing(true);
                  try {
                    await syncAllToSupabase();
                    showToast("Synced.", "✓", "good");
                  } catch {
                    showToast("Sync failed. Check your connection.", "!", "warn");
                  } finally {
                    setSyncing(false);
                  }
                }}
              >
                {syncing ? <span className="spin" aria-hidden="true" /> : <CloudUpload size={17} />} Sync now
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => setAuthOpen(true)}>
                Sign in
              </button>
            )}
          </div>
          <div className="panel spread" style={{ flexWrap: "wrap", gap: 14 }}>
            <div>
              <h3>Download your data</h3>
              <p className="small muted">Profile, plan, workouts, meals, water and weight as a JSON file.</p>
            </div>
            <button type="button" className="btn btn-quiet" onClick={exportData}>
              <Download size={17} /> Download
            </button>
          </div>
          <div className="panel spread" style={{ flexWrap: "wrap", gap: 14 }}>
            <div>
              <h3>Clear this device</h3>
              <p className="small muted">Removes everything FitSaathi saved in this browser. Your account copy is not deleted.</p>
            </div>
            <button type="button" className="btn btn-danger" onClick={clearLocal}>
              <Trash2 size={17} /> Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
