"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import {
  buildPlan,
  BuiltPlan,
  estimateExerciseKcal,
  HEALTH_NOTES,
  ProfileAnswers
} from "@/lib/fitness-engine";
import { DOC_LABELS, EXPERTS_CATALOG, suggestProfileCare, TRIAGE_COPY } from "@/lib/experts-data";
import CalculatorWidget from "@/components/CalculatorWidget";

const STEPS = [
  {
    t: "About you",
    f: [
      { k: "name", l: "Your name", type: "text" },
      { k: "age", l: "Age (years)", type: "num", min: 14, max: 80 },
      { k: "gender", l: "Gender", type: "one", o: ["Male", "Female", "Other"] },
      { k: "height", l: "Height (cm)", type: "num", min: 120, max: 230 },
      { k: "weight", l: "Weight (kg)", type: "num", min: 30, max: 250 }
    ]
  },
  {
    t: "Your goal",
    f: [{ k: "goal", l: "What do you want most?", type: "one", o: ["Lose weight", "Build muscle", "Stay fit", "Fix posture"] }]
  },
  {
    t: "Your training",
    f: [
      { k: "level", l: "Experience", type: "one", o: ["Beginner", "Intermediate"] },
      { k: "days", l: "Workout days per week", type: "one", o: ["3", "4", "5", "6"] },
      { k: "mins", l: "Time per session", type: "one", o: ["20 min", "30 min", "45 min", "60 min"] },
      { k: "place", l: "Where will you train?", type: "one", o: ["Home, no equipment", "Home, with dumbbells", "Gym"] },
      { k: "activity", l: "Your day outside workouts", type: "one", o: ["Mostly sitting", "Light movement", "On my feet a lot"] }
    ]
  },
  {
    t: "Your health",
    f: [
      {
        k: "cond",
        l: "Do any of these apply? Pick all that fit.",
        type: "many",
        o: [
          ["knee", "Knee pain"],
          ["back", "Back pain"],
          ["shoulder", "Shoulder injury"],
          ["bp", "High blood pressure"],
          ["diabetes", "Diabetes"],
          ["thyroid", "Thyroid"],
          ["asthma", "Asthma"],
          ["dr", "Heart condition, pregnancy or recent surgery"],
          ["none", "None of these"]
        ]
      },
      { k: "notes", l: "Other injuries or medicines (optional)", type: "text" }
    ]
  },
  {
    t: "Your food",
    f: [
      { k: "diet", l: "What do you eat?", type: "one", o: ["Vegetarian", "Eggetarian", "Non-vegetarian", "Vegan"] },
      { k: "allergy", l: "Allergies or foods to avoid", type: "many", o: [["l", "Milk or lactose"], ["g", "Gluten"], ["n", "Nuts"], ["x", "None"]] }
    ]
  }
];

export default function PlanPage() {
  const {
    profile,
    updateProfile,
    saveBuiltPlan,
    savedPlan,
    toggleExerciseDone,
    hasExerciseToday,
    dailyLogs,
    todayStr,
    openDemoModal,
    openCoachModal,
    showToast
  } = useApp();

  const [stepIdx, setStepIdx] = useState(0);
  const [form, setForm] = useState<ProfileAnswers>({});
  const [err, setErr] = useState("");
  const [planResult, setPlanResult] = useState<BuiltPlan | null>(null);
  const [activeDay, setActiveDay] = useState(0);
  const [calcOpen, setCalcOpen] = useState(false);

  // Rest Timer state
  const [restSec, setRestSec] = useState<number | null>(null);
  const [restExercise, setRestExercise] = useState("");

  useEffect(() => {
    setForm(profile || {});
    if (savedPlan && profile?.name) {
      setPlanResult(buildPlan(profile));
    }
  }, [profile, savedPlan]);

  useEffect(() => {
    if (restSec === null || restSec <= 0) return;
    const t = setInterval(() => {
      setRestSec(prev => {
        if (prev === null || prev <= 1) {
          showToast("Rest complete — start your next set.", "✓", "good", 3000);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [restSec, showToast]);

  const setField = (k: string, val: any) => {
    const next = { ...form, [k]: val };
    setForm(next);
    updateProfile(next);
  };

  const toggleMulti = (k: string, v: string) => {
    const cur: string[] = Array.isArray((form as any)[k]) ? (form as any)[k] : [];
    const exclusive = v === "none" || v === "x";
    const nextArr = cur.includes(v)
      ? cur.filter(x => x !== v)
      : exclusive
        ? [v]
        : [...cur.filter(x => x !== "none" && x !== "x"), v];
    setField(k, nextArr);
  };

  function handleNext() {
    const s = STEPS[stepIdx];
    for (const f of s.f as any[]) {
      const val = (form as any)[f.k];
      if (f.type === "num") {
        const n = Number(val);
        if (!(n >= f.min && n <= f.max)) {
          setErr(`${f.l}: enter a number from ${f.min} to ${f.max}.`);
          return;
        }
      }
      if (f.type === "one" && !val) {
        setErr(`Please choose: ${f.l}`);
        return;
      }
      if (f.type === "many" && !(Array.isArray(val) && val.length)) {
        setErr("Please pick at least one option.");
        return;
      }
    }
    setErr("");
    if (stepIdx < STEPS.length - 1) {
      setStepIdx(i => i + 1);
      window.scrollTo(0, 0);
    } else {
      const built = buildPlan(form);
      saveBuiltPlan(built);
      setPlanResult(built);
      setActiveDay(0);
      window.scrollTo(0, 0);
    }
  }

  const todayEntry = dailyLogs[todayStr]?.x || {};
  const todayCount = Object.keys(todayEntry).length;
  const todayKcalBurned = Object.values(todayEntry).reduce((a: number, b: any) => a + Number(b || 0), 0);

  if (planResult) {
    const careTriage = suggestProfileCare(form.cond, planResult.cat, form.age);
    const dayObj = planResult.wk[activeDay] || planResult.wk[0];

    return (
      <div className="wrap">
        <div className="card fs-reveal" style={{ marginTop: 24, marginBottom: 40 }} id="app">
          <div className="res">
            <h2>{form.name ? `${form.name}’s` : "Your"} plan is ready</h2>
            <p className="lead" style={{ marginTop: 8 }}>
              Built for your goal: {(form.goal || "Stay fit").toLowerCase()}. {form.diet}, {form.days} days a week.
            </p>

            {planResult.dr && <div className="note stop">{HEALTH_NOTES.dr}</div>}

            <div className="stats">
              <div className="stat"><b>{planResult.kcal}</b>calories a day</div>
              <div className="stat"><b>{planResult.pro} g</b>protein</div>
              <div className="stat"><b>{planResult.carb} g</b>carbs</div>
              <div className="stat"><b>{planResult.fat} g</b>fats</div>
              <div className="stat"><b>{planResult.bmi}</b>BMI, {planResult.cat}</div>
            </div>

            {careTriage && (
              <div className="hwrap">
                <h3>Doctor and trainer advice</h3>
                <div className={`hcard ${careTriage.lv}`}>
                  <b>{TRIAGE_COPY.en[careTriage.lv][0]}</b>
                  <p>{TRIAGE_COPY.en[careTriage.lv][1]}</p>
                  {TRIAGE_COPY.en[careTriage.lv][2] && <p>{TRIAGE_COPY.en[careTriage.lv][2]}</p>}
                  <div className="hbs">
                    {EXPERTS_CATALOG.doctors
                      .filter(d => d.sp.some(s => careTriage.doc.includes(s)))
                      .slice(0, 2)
                      .map((d, i) => (
                        <span key={i} className="hb off">
                          {d.n} ({d.sp.map(s => DOC_LABELS[s]).filter(Boolean).slice(0, 1).join("")})
                        </span>
                      ))}
                    <Link className="hb" href="/experts">
                      See all doctors and trainers
                    </Link>
                  </div>
                </div>
              </div>
            )}

            <div className="note">
              <strong>
                Weight status: {planResult.cat} (BMI {planResult.bmi})
              </strong>
              <br />
              {planResult.ws.msg}
              <br />
              <small>Asian BMI ranges used. BMI can mislead if you have a lot of muscle.</small>
            </div>

            {planResult.notes.length > 0 && !planResult.dr && (
              <>
                <h3>Health notes</h3>
                {planResult.notes.map((n, i) => (
                  <div key={i} className="note">
                    {n}
                  </div>
                ))}
              </>
            )}

            <h3>Workout plan</h3>
            <div className="chips" role="group" aria-label="Choose a day">
              {planResult.wk.map((d, j) => (
                <button key={d.d} type="button" className="chip" aria-pressed={j === activeDay} onClick={() => setActiveDay(j)}>
                  {d.d}
                </button>
              ))}
            </div>

            {dayObj && (
              <div id="day">
                <p style={{ margin: "14px 0 4px" }}>
                  <strong>{dayObj.n}</strong>
                </p>
                {dayObj.x.map(([exName, rx]) => {
                  const done = hasExerciseToday(exName);
                  const kcal = estimateExerciseKcal(exName, rx, Number(form.weight) || 70);
                  return (
                    <div key={exName} className="ex">
                      <div>
                        {exName}
                        <div className="exb">
                          <button type="button" className="camb" onClick={() => openDemoModal(exName)}>
                            Video
                          </button>
                          <button type="button" className="camb" onClick={() => openCoachModal(exName)}>
                            Camera
                          </button>
                          <button
                            type="button"
                            className="camb done"
                            aria-pressed={done}
                            onClick={() => {
                              const on = toggleExerciseDone(exName, rx);
                              if (on) {
                                showToast(`Completed: ${exName}`, "✓", "good");
                                setRestExercise(exName);
                                setRestSec(60);
                              }
                            }}
                          >
                            {done ? "✓ Done" : "Mark done"}
                          </button>
                        </div>
                      </div>
                      <span>
                        {rx}
                        <small className="kc">about {kcal} kcal</small>
                      </span>
                    </div>
                  );
                })}

                <div className="note" id="daySum">
                  {todayCount ? (
                    <>
                      <strong>
                        Today: {todayCount} exercise{todayCount > 1 ? "s" : ""} done, about {todayKcalBurned} kcal burned.
                      </strong>
                      <br />
                      <small>Estimate based on your weight ({Number(form.weight) || 70} kg).</small>
                    </>
                  ) : (
                    'Tap "Mark done" after each exercise to track calories burned and your streak.'
                  )}
                </div>
              </div>
            )}

            <h3>Meal plan</h3>
            <p className="lead" style={{ fontSize: "0.95rem" }}>
              Pick one option per meal. Portion size should match the calories shown.
            </p>
            <div style={{ margin: "10px 0 14px" }}>
              <Link className="btn ghost" href="/scanner" style={{ padding: "10px 18px", fontSize: "0.88rem" }}>
                Snap Meal Photo to Check Calories &amp; Safety &rarr;
              </Link>
            </div>

            {planResult.meals.map(m => (
              <div key={m.s} className="meal">
                <strong>{m.s}</strong> <span className="tag">about {m.k} kcal</span>
                <ul>
                  {m.o.map(x => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            ))}

            <details className="fs-calc-details" open={calcOpen} onToggle={e => setCalcOpen((e.target as HTMLDetailsElement).open)}>
              <summary>Heart Rate Zones, TDEE Macros &amp; Asian BMI Calculator</summary>
              {calcOpen && (
                <div style={{ marginTop: 14 }}>
                  <CalculatorWidget />
                </div>
              )}
            </details>

            <div className="acts">
              <button type="button" className="btn" onClick={() => window.print()}>
                Print or save as PDF
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setPlanResult(null);
                  setStepIdx(0);
                }}
              >
                Change my answers
              </button>
            </div>
          </div>
        </div>

        {restSec !== null && (
          <div className="card" style={{ position: "fixed", bottom: 84, right: 20, zIndex: 80, width: 260, padding: "14px 16px" }}>
            <small style={{ color: "var(--muted)" }}>REST TIMER · {restExercise}</small>
            <div style={{ fontSize: "1.6rem", fontWeight: 800, color: "var(--brand)", margin: "4px 0" }}>{restSec}s</div>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="camb" onClick={() => setRestSec(s => (s || 0) + 15)}>
                +15s
              </button>
              <button type="button" className="camb" onClick={() => setRestSec(null)}>
                Skip
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const s = STEPS[stepIdx];
  const pct = Math.round((stepIdx / STEPS.length) * 100);

  return (
    <div className="wrap">
      <div className="card fs-reveal" style={{ marginTop: 24, marginBottom: 48 }} id="app">
        <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${pct + 8}%` }} />
        </div>
        <p className="sm">
          Step {stepIdx + 1} of {STEPS.length}
        </p>
        <h2>{s.t}</h2>

        {s.f.map((f: any) => (
          <div key={f.k} className="fld">
            <div className="lb">{f.l}</div>
            {f.type === "text" && (
              <input type="text" value={String((form as any)[f.k] || "")} onChange={e => setField(f.k, e.target.value)} />
            )}
            {f.type === "num" && (
              <input
                type="number"
                inputMode="decimal"
                value={String((form as any)[f.k] || "")}
                onChange={e => setField(f.k, e.target.value)}
              />
            )}
            {(f.type === "one" || f.type === "many") && (
              <div className="chips" role="group" aria-label={f.l}>
                {f.o.map((opt: any) => {
                  const v = Array.isArray(opt) ? opt[0] : opt;
                  const lbl = Array.isArray(opt) ? opt[1] : opt;
                  const pressed =
                    f.type === "many"
                      ? ((form as any)[f.k] || []).includes(v)
                      : (form as any)[f.k] === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      className="chip"
                      aria-pressed={pressed}
                      onClick={() => (f.type === "many" ? toggleMulti(f.k, v) : setField(f.k, v))}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        <p className="err" role="alert">
          {err}
        </p>

        <div className="nav2">
          {stepIdx > 0 ? (
            <button type="button" className="btn ghost" onClick={() => setStepIdx(i => i - 1)}>
              Back
            </button>
          ) : (
            <span />
          )}
          <button type="button" className="btn" onClick={handleNext}>
            {stepIdx === STEPS.length - 1 ? "Make my plan" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
