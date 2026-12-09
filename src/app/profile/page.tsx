"use client";

import React from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";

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
    todayWaterMl,
    waterTargetMl,
    mealLogs,
    todayStr,
    bookings,
    setAuthOpen,
    openUpgrade,
    syncAllToSupabase,
    signOut,
    showToast
  } = useApp();

  const todayMeals = mealLogs[todayStr] || [];
  const totalWorkoutsLogged = Object.keys(dailyLogs).length;

  return (
    <div className="wrap">
      <section style={{ padding: "28px 0 64px" }} className="fs-reveal">
        <div className="fs-adm-head" style={{ marginBottom: 24 }}>
          <div>
            <span className="eyebrow" style={{ marginBottom: 6 }}>Member Dashboard</span>
            <h1>{user ? `${displayName}'s Profile` : "Your Profile & Preferences"}</h1>
            <p className="lead" style={{ marginTop: 4 }}>
              View your saved health profile, fitness preferences, active membership, and synced cloud data.
            </p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {isAdmin && (
              <Link href="/admin" className="btn">
                Open Admin Panel
              </Link>
            )}
            {user ? (
              <>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={async () => {
                    await syncAllToSupabase();
                    showToast("Synced cleanly with Supabase.", "✓", "good");
                  }}
                >
                  Sync Now
                </button>
                <button type="button" className="btn ghost" style={{ color: "var(--bad)" }} onClick={signOut}>
                  Sign out
                </button>
              </>
            ) : (
              <button type="button" className="btn" onClick={() => setAuthOpen(true)}>
                Sign in to Sync Cloud
              </button>
            )}
          </div>
        </div>

        <div className="grid2" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20 }}>
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h3>Account &amp; Membership</h3>
              <span className={`fs-tier-badge ${isPro ? "pro" : "free"}`}>
                {planId === "pro_yearly" ? "PRO ANNUAL" : planId === "pro_monthly" ? "PRO MONTHLY" : "FREE TIER"}
              </span>
            </div>
            <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="row"><span>Name</span><strong>{displayName}</strong></div>
              <div className="row"><span>Email</span><strong>{user?.email || "Not signed in"}</strong></div>
              <div className="row"><span>Role</span><strong>{isAdmin ? "Administrator" : "Member"}</strong></div>
              <div className="row">
                <span>City</span>
                <strong>{cloudProfile?.location_city || "Not set"}</strong>
              </div>
              {cloudProfile?.pro_expires_at && (
                <div className="row">
                  <span>Pro Valid Until</span>
                  <strong>{String(cloudProfile.pro_expires_at).slice(0, 10)}</strong>
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
              {planId !== "pro_yearly" && (
                <button type="button" className="btn" onClick={() => openUpgrade("account")}>
                  {planId === "pro_monthly" ? "Upgrade to Annual (Save 44%)" : "Upgrade to Pro"}
                </button>
              )}
              {isAdmin && (
                <Link href="/admin" className="btn ghost">
                  Open Admin Control Center
                </Link>
              )}
            </div>
          </div>

          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h3>Saved Body &amp; Health Preferences</h3>
              <Link href="/plan" className="camb">Edit</Link>
            </div>
            {profile?.name || profile?.goal || profile?.weight ? (
              <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="row"><span>Primary Goal</span><strong>{profile.goal || "Not set"}</strong></div>
                <div className="row"><span>Body Stats</span><strong>{profile.age || "-"} yrs · {profile.height || "-"} cm · {profile.weight || "-"} kg</strong></div>
                <div className="row"><span>Training Setup</span><strong>{profile.level || "-"} · {profile.days || "-"} days/wk · {profile.place || "-"}</strong></div>
                <div className="row"><span>Diet Preference</span><strong>{profile.diet || "Not set"}</strong></div>
                <div className="row">
                  <span>Health Conditions</span>
                  <strong>{Array.isArray(profile.cond) && profile.cond.length ? profile.cond.join(", ") : "None"}</strong>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 14 }}>
                <p className="lead" style={{ fontSize: "0.92rem" }}>No fitness profile saved yet. Complete the 2-minute questionnaire to generate your plan.</p>
                <Link href="/plan" className="btn" style={{ marginTop: 12 }}>
                  Build My Plan
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ marginTop: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div>
              <h3>Saved Workout &amp; Macro Plan</h3>
              <p className="lead" style={{ fontSize: "0.88rem" }}>
                {savedPlan ? `${savedPlan.wk?.length || 0} workout days configured · BMI ${savedPlan.bmi} (${savedPlan.cat})` : "No plan built yet."}
              </p>
            </div>
            <Link href="/plan" className="btn ghost">
              Open Full Plan
            </Link>
          </div>

          {savedPlan && (
            <div className="stats" style={{ marginTop: 14 }}>
              <div className="stat"><b>{savedPlan.kcal}</b>kcal / day</div>
              <div className="stat"><b>{savedPlan.pro}g</b>protein</div>
              <div className="stat"><b>{savedPlan.carb}g</b>carbs</div>
              <div className="stat"><b>{savedPlan.fat}g</b>fats</div>
            </div>
          )}
        </div>

        <div className="card" style={{ marginTop: 20 }}>
          <h3>Activity &amp; Meals Snapshot</h3>
          <div className="stats" style={{ marginTop: 12 }}>
            <div className="stat"><b>{totalWorkoutsLogged}</b>workout days logged</div>
            <div className="stat"><b>{todayWaterMl} ml</b>water today (target {waterTargetMl} ml)</div>
            <div className="stat"><b>{todayMeals.length}</b>meals logged today</div>
            <div className="stat"><b>{bookings.length}</b>expert consultations</div>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
            <Link href="/progress" className="btn ghost">View Progress Charts</Link>
            <Link href="/scanner" className="btn ghost">Open Food Scanner</Link>
            <Link href="/experts" className="btn ghost">Nearby Specialists</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
