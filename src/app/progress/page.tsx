"use client";

import React from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";

const dayKey = (d: Date) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

export default function ProgressPage() {
  const {
    dailyLogs,
    savedPlan,
    todayWaterMl,
    waterTargetMl,
    addWater,
    planId,
    openUpgrade
  } = useApp();

  const now = new Date();
  const mon = new Date(now);
  mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const wkDates = [...Array(7)].map((_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return dayKey(d);
  });

  const dayKcal = (key: string) =>
    Object.values(dailyLogs[key]?.x || {}).reduce((a: number, b: number) => a + Number(b || 0), 0);

  const kc = wkDates.map(dayKcal);
  const doneDays = kc.filter(x => x > 0).length;
  const camReps = wkDates.reduce(
    (acc, key) => acc + Object.values(dailyLogs[key]?.r || {}).reduce((a: number, b: number) => a + Number(b || 0), 0),
    0
  );
  const goalDays = savedPlan?.wk?.length || 3;

  let streak = 0;
  const cursor = new Date();
  if (!dailyLogs[dayKey(cursor)]) cursor.setDate(cursor.getDate() - 1);
  while (dailyLogs[dayKey(cursor)]) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const pct = Math.min(100, Math.round((doneDays / goalDays) * 100));
  const maxBar = Math.max(...kc, 1);
  const C = 2 * Math.PI * 54;
  const todayIdx = (now.getDay() + 6) % 7;

  // Hydration metrics
  const waterPct = Math.min(100, Math.round((todayWaterMl / waterTargetMl) * 100));
  const WC = 2 * Math.PI * 46;
  const waterOffset = WC * (1 - waterPct / 100);
  const waterMsg =
    waterPct >= 100
      ? "Optimal hydration achieved for recovery."
      : waterPct >= 60
        ? "Strong pace. Keep sipping through the afternoon."
        : waterPct >= 30
          ? "Building up. Drink a glass after every workout set."
          : "Start early to maintain energy and muscular output.";

  const daysLoggedTotal = Object.keys(dailyLogs).length;

  return (
    <div className="wrap">
      <section style={{ padding: "32px 0 64px" }}>
        <div className="fs-page-head fs-reveal">
          <span className="eyebrow">Weekly Analytics</span>
          <h1>Your training &amp; hydration progress.</h1>
          <p className="lead">
            Track completed sessions, estimated calorie burn, active streak, and daily water intake synced with Supabase.
          </p>
        </div>

        <div className="dash fs-reveal" id="dashLive">
          <div className="card" style={{ textAlign: "center" }}>
            <svg className="ring" viewBox="0 0 130 130" role="img" aria-label={`${pct} percent of weekly goal`}>
              <circle cx="65" cy="65" r="54" stroke="var(--mint)" />
              <circle
                cx="65"
                cy="65"
                r="54"
                stroke="var(--brand)"
                strokeDasharray={`${(C * pct) / 100} ${C}`}
                transform="rotate(-90 65 65)"
              />
            </svg>
            <div className="big">{pct}%</div>
            <p className="lead" style={{ fontSize: "0.95rem", margin: "4px auto 0" }}>
              of weekly goal ({doneDays} of {goalDays} days)
            </p>
          </div>

          <div className="card">
            <div className="big">{streak}</div>
            <p className="lead" style={{ fontSize: "0.95rem" }}>
              day streak
            </p>
            <p style={{ marginTop: 18, fontWeight: 600 }}>Calories burned</p>
            <div className="big" style={{ color: "var(--good)" }}>
              {kc.reduce((a, b) => a + b, 0)}
            </div>
            <p className="lead" style={{ fontSize: "0.9rem" }}>
              this week · {kc[todayIdx]} today{camReps ? ` · ${camReps} camera reps` : ""}
            </p>
          </div>

          <div className="card">
            <h3>Calories burned this week</h3>
            <div className="bars" aria-hidden="true">
              {"MTWTFSS".split("").map((l, i) => (
                <i key={i} style={{ height: `${Math.max(kc[i] ? 14 : 4, (kc[i] / maxBar) * 100)}%` }} className={kc[i] ? "on" : undefined}>
                  <span style={i === todayIdx ? { color: "var(--brand)", fontWeight: 700 } : undefined}>{l}</span>
                </i>
              ))}
            </div>
            <div style={{ height: 22 }} />
            {daysLoggedTotal === 0 && (
              <p className="lead" style={{ fontSize: "0.9rem" }}>
                Nothing logged yet. Open your plan and mark exercises complete.
              </p>
            )}
          </div>
        </div>

        <div className="fs-reveal" style={{ marginTop: 24 }}>
          <div className="card fs-water-card">
            <div className="fs-water-head">
              <div>
                <span className="eyebrow" style={{ marginBottom: 6 }}>Hydration Health</span>
                <h3 style={{ marginTop: 2 }}>Daily Water Intake</h3>
              </div>
              <span className={`fs-water-pct-badge${waterPct >= 100 ? " done" : ""}`}>{waterPct}%</span>
            </div>

            <div className="fs-water-body">
              <div className="fs-water-dial">
                <svg className="ring" viewBox="0 0 110 110" style={{ width: 96, height: 96, margin: 0 }}>
                  <circle cx="55" cy="55" r="46" stroke="var(--mint)" strokeWidth="12" fill="none" />
                  <circle
                    cx="55"
                    cy="55"
                    r="46"
                    stroke="var(--brand)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={WC}
                    strokeDashoffset={waterOffset}
                    transform="rotate(-90 55 55)"
                    style={{ transition: "stroke-dashoffset .4s ease" }}
                  />
                </svg>
                <div className="fs-water-dial-center">
                  <b>{(todayWaterMl / 1000).toFixed(1)}</b>
                  <span>/ {(waterTargetMl / 1000).toFixed(1)} L</span>
                </div>
              </div>

              <div className="fs-water-details">
                <p className="fs-water-msg">{waterMsg}</p>
                <div className="fs-water-bar-track">
                  <div className="fs-water-bar-fill" style={{ width: `${waterPct}%` }} />
                </div>
                <div className="fs-water-quick-btns">
                  <button type="button" className="chip fs-w-btn" onClick={() => addWater(250)}>
                    +250 ml <small>(Glass)</small>
                  </button>
                  <button type="button" className="chip fs-w-btn" onClick={() => addWater(500)}>
                    +500 ml <small>(Bottle)</small>
                  </button>
                  <button type="button" className="chip fs-w-btn ghost" onClick={() => addWater(-250)}>
                    -250
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {planId === "pro_monthly" && (
          <div className="card fs-habit-hook fs-reveal" style={{ marginTop: 20 }}>
            <div>
              <span className="eyebrow" style={{ marginBottom: 4 }}>Pro Monthly Active</span>
              <h4>Save 44% by upgrading to FitSaathi Pro Annual</h4>
              <p className="lead" style={{ fontSize: "0.88rem" }}>
                Lock in ₹83/month (₹999/year) with uninterrupted Cloud Sync &amp; 20% off expert visits.
              </p>
            </div>
            <button type="button" className="btn" onClick={() => openUpgrade("account")}>
              Upgrade to Annual &rarr;
            </button>
          </div>
        )}

        {planId === "free" && daysLoggedTotal >= 1 && (
          <div className="card fs-habit-hook fs-reveal" style={{ marginTop: 20 }}>
            <div>
              <span className="eyebrow" style={{ marginBottom: 4 }}>Momentum Unlocked</span>
              <h4>You&apos;ve already logged {daysLoggedTotal} workout day{daysLoggedTotal > 1 ? "s" : ""}!</h4>
              <p className="lead" style={{ fontSize: "0.88rem" }}>
                Unlock unlimited Voice AI coaching, all 27 Pro demos, and multi-device sync from ₹83/month.
              </p>
            </div>
            <button type="button" className="btn" onClick={() => openUpgrade("streak")}>
              Go Pro
            </button>
          </div>
        )}

        <div className="fs-reveal" style={{ marginTop: 28, display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link className="btn" href="/plan">
            Open Workout Plan
          </Link>
          <Link className="btn ghost" href="/scanner">
            Scan Today&apos;s Meals
          </Link>
        </div>
      </section>
    </div>
  );
}
