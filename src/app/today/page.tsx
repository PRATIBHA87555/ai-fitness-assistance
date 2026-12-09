"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Camera, Check, Flame, MapPin, Mic, Play, ScanLine, Scale, Sparkles } from "lucide-react";
import { useApp } from "@/context/AppContext";
import GuidedSession from "@/components/GuidedSession";
import { Meter, Ring } from "@/components/ui";
import { greeting, mealTotals, streakDays, todaysWorkout } from "@/lib/stats";

export default function TodayPage() {
  const {
    profile,
    savedPlan,
    dailyLogs,
    mealLogs,
    weightLogs,
    todayStr,
    todayWaterMl,
    waterTargetMl,
    addWater,
    logWeight,
    hasExerciseToday,
    toggleExerciseDone,
    showToast,
    askCoach,
    openCoachModal
  } = useApp();

  const [session, setSession] = useState(false);
  const [weightInput, setWeightInput] = useState("");

  const now = new Date();
  const tw = todaysWorkout(savedPlan, now);
  const day = tw?.day || null;
  const streak = streakDays(dailyLogs, now);
  const meals = mealTotals(mealLogs[todayStr] || []);
  const kcalTarget = savedPlan?.kcal || 2000;
  const proTarget = savedPlan?.pro || 80;
  const doneCount = day ? day.x.filter(([n]) => hasExerciseToday(n)).length : 0;
  const glasses = Math.round(waterTargetMl / 250);
  const filled = Math.min(glasses, Math.round(todayWaterMl / 250));
  const lastWeight = useMemo(() => {
    const keys = Object.keys(weightLogs).sort();
    return keys.length ? weightLogs[keys[keys.length - 1]] : Number(profile.weight) || null;
  }, [weightLogs, profile.weight]);

  const dateLine = now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="shell page">
      <div className="ph-row">
        <div className="ph">
          <span className="date-line">{dateLine}</span>
          <h1>
            {greeting(now)}
            {profile.name ? `, ${profile.name}` : ""}.
          </h1>
        </div>
        {streak > 0 && (
          <span className="pill pill-genda" style={{ fontSize: "0.95rem", padding: "6px 14px" }}>
            <Flame size={16} /> {streak}-day streak
          </span>
        )}
      </div>

      {!savedPlan ? (
        <div className="panel-neel" style={{ marginBottom: 20 }}>
          <div className="stack" style={{ ["--gap" as any]: "12px", maxWidth: 560 }}>
            <h2>Let&apos;s make your plan first.</h2>
            <p style={{ opacity: 0.85 }}>
              Answer a few questions about your body, goal and any pain. You&apos;ll get a weekly workout and Indian meal plan, and this
              page becomes your daily checklist.
            </p>
            <div>
              <Link href="/plan" className="btn btn-accent btn-lg">
                Build my plan
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      <div className="today-grid">
        <div className="stack" style={{ ["--gap" as any]: "20px" }}>
          {savedPlan && (
            <div className="panel-neel session-card">
              {day ? (
                <>
                  <div className="spread" style={{ marginBottom: 6 }}>
                    <div>
                      <div style={{ opacity: 0.75, fontWeight: 600 }}>Today&apos;s workout</div>
                      <h2 style={{ marginTop: 4 }}>{day.n}</h2>
                    </div>
                    <Ring value={day.x.length ? doneCount / day.x.length : 0} size={72} stroke={8} color="var(--genda)" label={`${doneCount} of ${day.x.length} done`}>
                      <b className="num" style={{ fontSize: "1.1rem" }}>
                        {doneCount}/{day.x.length}
                      </b>
                    </Ring>
                  </div>
                  <div style={{ margin: "8px 0 18px" }}>
                    {day.x.map(([n, rx], i) => {
                      const done = hasExerciseToday(n);
                      return (
                        <div key={n} className="ex-mini">
                          <button
                            type="button"
                            className="check"
                            aria-pressed={done}
                            aria-label={done ? `Mark ${n} not done` : `Mark ${n} done`}
                            onClick={() => {
                              const on = toggleExerciseDone(n, rx);
                              if (on) showToast(`${n} done.`, "✓", "good", 1800);
                            }}
                          >
                            {done && <Check size={16} strokeWidth={3} />}
                          </button>
                          <span style={{ opacity: done ? 0.6 : 1, textDecoration: done ? "line-through" : "none" }}>
                            <span className="faint" style={{ color: "inherit", opacity: 0.6, marginRight: 8 }}>
                              {i + 1}
                            </span>
                            {n}
                          </span>
                          <span style={{ opacity: 0.8, fontSize: "0.9rem" }}>{rx}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="cluster">
                    <button type="button" className="btn btn-accent btn-lg" onClick={() => setSession(true)}>
                      <Play size={18} /> {doneCount ? "Continue workout" : "Start guided workout"}
                    </button>
                    <Link href="/plan" className="btn btn-ghost" style={{ color: "inherit" }}>
                      Full plan
                    </Link>
                  </div>
                </>
              ) : (
                <div className="stack" style={{ ["--gap" as any]: "10px" }}>
                  <div style={{ opacity: 0.75, fontWeight: 600 }}>Rest day</div>
                  <h2>Recover today.</h2>
                  <p style={{ opacity: 0.85 }}>
                    A 20-minute walk and 5 minutes of stretching help your muscles recover.
                    {tw?.next ? ` Next session: ${tw.next.d}, ${tw.next.n.toLowerCase()}.` : ""}
                  </p>
                  <div className="cluster">
                    <button type="button" className="btn btn-accent" onClick={() => openCoachModal("Wall angels")}>
                      <Camera size={17} /> 1-minute posture check
                    </button>
                    <Link href="/plan" className="btn btn-ghost" style={{ color: "inherit" }}>
                      See the week
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="quick-grid">
            <Link href="/scanner" className="quick">
              <ScanLine size={22} />
              Scan a meal
              <small>Photo or text</small>
            </Link>
            <button type="button" className="quick" onClick={() => askCoach("")}>
              <Mic size={22} />
              Ask the coach
              <small>Hindi or English</small>
            </button>
            <button type="button" className="quick" onClick={() => openCoachModal(day?.x.find(([n]) => /squat|push|lunge|plank|bridge/i.test(n))?.[0] || "Bodyweight squat")}>
              <Camera size={22} />
              Check my form
              <small>Camera rep counter</small>
            </button>
            <Link href="/experts?cat=physio" className="quick">
              <MapPin size={22} />
              Find a physio
              <small>Near you</small>
            </Link>
          </div>

          {savedPlan && (
            <div className="panel">
              <div className="panel-head">
                <div>
                  <h3>Meals today</h3>
                  <p>Pick one option per meal. Scan what you actually eat to keep count.</p>
                </div>
                <Link href="/scanner" className="btn btn-quiet btn-sm">
                  <ScanLine size={16} /> Scan
                </Link>
              </div>
              <div className="list">
                {savedPlan.meals.map(m => (
                  <div key={m.s} className="li">
                    <div className="li-main">
                      <div className="li-title">{m.s}</div>
                      <div className="li-sub">{m.o.slice(0, 2).join(" or ")}</div>
                    </div>
                    <span className="pill">{m.k} kcal</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="stack" style={{ ["--gap" as any]: "20px" }}>
          <div className="panel">
            <div className="panel-head">
              <h3>Food</h3>
              <Link href="/scanner" className="link small">
                Log a meal
              </Link>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 20, alignItems: "center" }}>
              <Ring
                value={meals.kcal / kcalTarget}
                size={116}
                stroke={11}
                color={meals.kcal > kcalTarget ? "var(--sindoor)" : "var(--neel)"}
                label={`${meals.kcal} of ${kcalTarget} kcal eaten`}
              >
                <div>
                  <b className="num" style={{ fontSize: "1.5rem" }}>
                    {Math.max(0, kcalTarget - meals.kcal)}
                  </b>
                  <div className="xs muted">kcal left</div>
                </div>
              </Ring>
              <div className="stack" style={{ ["--gap" as any]: "12px" }}>
                <div>
                  <div className="spread small">
                    <span>Protein</span>
                    <span className="tnum">
                      <b>{Math.round(meals.pro)}</b> / {proTarget} g
                    </span>
                  </div>
                  <Meter value={meals.pro / proTarget} tone="leaf" label="Protein" />
                </div>
                <div>
                  <div className="spread small">
                    <span>Eaten</span>
                    <span className="tnum">
                      <b>{meals.kcal}</b> / {kcalTarget} kcal
                    </span>
                  </div>
                  <Meter value={meals.kcal / kcalTarget} tone={meals.kcal > kcalTarget ? "over" : ""} label="Calories" />
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Water</h3>
                <p className="tnum">
                  {(todayWaterMl / 1000).toFixed(2)} of {(waterTargetMl / 1000).toFixed(1)} litres
                </p>
              </div>
            </div>
            <div className="glasses" aria-hidden="true" style={{ marginBottom: 14 }}>
              {Array.from({ length: glasses }).map((_, i) => (
                <i key={i} className={i < filled ? "full" : ""} />
              ))}
            </div>
            <div className="water-btns">
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => addWater(250)}>
                + Glass
              </button>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => addWater(500)}>
                + Bottle
              </button>
              {todayWaterMl > 0 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => addWater(-250)}>
                  Undo
                </button>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Weight</h3>
                <p>{lastWeight ? `Last: ${lastWeight} kg` : "Weigh in once a week, same time of day."}</p>
              </div>
              <Scale size={20} className="faint" />
            </div>
            <form
              className="input-group"
              onSubmit={e => {
                e.preventDefault();
                const v = Number(weightInput);
                if (!(v >= 20 && v <= 300)) {
                  showToast("Enter a weight between 20 and 300 kg.", "!", "warn");
                  return;
                }
                logWeight(v);
                setWeightInput("");
              }}
            >
              <div className="with-unit" style={{ flex: 1 }}>
                <input
                  className="input"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  placeholder={lastWeight ? String(lastWeight) : "e.g. 68.5"}
                  value={weightInput}
                  onChange={e => setWeightInput(e.target.value)}
                  aria-label="Today's weight in kg"
                />
                <span className="u">kg</span>
              </div>
              <button type="submit" className="btn">
                Save
              </button>
            </form>
            <Link href="/progress" className="link small" style={{ display: "inline-block", marginTop: 12 }}>
              See weight trend
            </Link>
          </div>

          <button
            type="button"
            className="panel"
            style={{ textAlign: "left", display: "grid", gridTemplateColumns: "auto 1fr", gap: 14, alignItems: "center", color: "var(--ink)" }}
            onClick={() => askCoach(savedPlan ? "Based on my plan and what I've done today, what should I focus on?" : "How should I start getting fit safely?")}
          >
            <span className="coach-av">
              <Sparkles size={20} />
            </span>
            <span>
              <b>What should I focus on today?</b>
              <span className="li-sub" style={{ display: "block" }}>
                Ask your coach for a quick tip based on your plan.
              </span>
            </span>
          </button>
        </div>
      </div>

      {session && day && <GuidedSession title={day.n} exercises={day.x} onClose={() => setSession(false)} />}
    </div>
  );
}
