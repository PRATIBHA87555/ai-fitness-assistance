"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Camera, Check, Pencil, Play, Printer, ScanLine, Stethoscope, Video } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { buildPlan, estimateExerciseKcal, HEALTH_NOTES, ProfileAnswers } from "@/lib/fitness-engine";
import { suggestProfileCare, TRIAGE_COPY } from "@/lib/experts-data";
import { todaysWorkout } from "@/lib/stats";
import GuidedSession from "@/components/GuidedSession";

type Field =
  | { k: keyof ProfileAnswers; l: string; type: "text"; ph?: string }
  | { k: keyof ProfileAnswers; l: string; type: "num"; min: number; max: number; unit: string }
  | { k: keyof ProfileAnswers; l: string; type: "one"; o: string[] }
  | { k: keyof ProfileAnswers; l: string; type: "many"; o: [string, string][] };

const STEPS: { t: string; sub: string; f: Field[] }[] = [
  {
    t: "About you",
    sub: "We use this to work out your calories and a healthy weight range.",
    f: [
      { k: "name", l: "Your name", type: "text", ph: "What should the coach call you?" },
      { k: "age", l: "Age", type: "num", min: 14, max: 80, unit: "yrs" },
      { k: "height", l: "Height", type: "num", min: 120, max: 230, unit: "cm" },
      { k: "weight", l: "Weight", type: "num", min: 30, max: 250, unit: "kg" },
      { k: "gender", l: "Gender", type: "one", o: ["Male", "Female", "Other"] }
    ]
  },
  {
    t: "What do you want most?",
    sub: "Pick the one that matters most right now. You can change it later.",
    f: [{ k: "goal", l: "Goal", type: "one", o: ["Lose weight", "Build muscle", "Stay fit", "Fix posture"] }]
  },
  {
    t: "How you'll train",
    sub: "Be honest about time. A plan you can keep beats a perfect one you skip.",
    f: [
      { k: "level", l: "Experience", type: "one", o: ["Beginner", "Intermediate"] },
      { k: "days", l: "Workout days per week", type: "one", o: ["3", "4", "5", "6"] },
      { k: "mins", l: "Time per session", type: "one", o: ["20 min", "30 min", "45 min", "60 min"] },
      { k: "place", l: "Where", type: "one", o: ["Home, no equipment", "Home, with dumbbells", "Gym"] },
      { k: "activity", l: "Your day outside workouts", type: "one", o: ["Mostly sitting", "Light movement", "On my feet a lot"] }
    ]
  },
  {
    t: "Anything we should be careful about?",
    sub: "Optional. Just want to get fit? Pick \"Nothing, I'm healthy\" or tap Next.",
    f: [
      {
        k: "cond",
        l: "Pick all that apply",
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
          ["none", "Nothing, I'm healthy"]
        ]
      },
      { k: "notes", l: "Other injuries or medicines (optional)", type: "text", ph: "e.g. slip disc in 2022, on metformin" }
    ]
  },
  {
    t: "What do you eat?",
    sub: "Meals are Indian home food: dal, roti, sabzi, poha, and the like.",
    f: [
      { k: "diet", l: "Diet", type: "one", o: ["Vegetarian", "Eggetarian", "Non-vegetarian", "Vegan"] },
      {
        k: "allergy",
        l: "Allergies or foods to avoid",
        type: "many",
        o: [
          ["l", "Milk or lactose"],
          ["g", "Gluten"],
          ["n", "Nuts"],
          ["x", "None"]
        ]
      }
    ]
  }
];

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

  // Editing is explicit, so profile changes during the wizard never bounce back to the plan view.
  const [editing, setEditing] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [form, setForm] = useState<ProfileAnswers>({});
  const [err, setErr] = useState("");
  const [activeDay, setActiveDay] = useState(0);
  const [session, setSession] = useState(false);

  useEffect(() => {
    if (!editing) setForm(profile || {});
  }, [profile, editing]);

  // Open on today's session, and auto-start it with ?session=1.
  useEffect(() => {
    if (!savedPlan) return;
    const tw = todaysWorkout(savedPlan);
    if (tw) setActiveDay(tw.idx);
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("session") === "1" && tw?.day) {
      setSession(true);
    }
  }, [savedPlan]);

  const setField = (k: string, val: any) => {
    setErr("");
    setForm(f => ({ ...f, [k]: val }));
  };

  const toggleMulti = (k: string, v: string) => {
    const cur: string[] = Array.isArray((form as any)[k]) ? (form as any)[k] : [];
    const exclusive = v === "none" || v === "x";
    const nextArr = cur.includes(v) ? cur.filter(x => x !== v) : exclusive ? [v] : [...cur.filter(x => x !== "none" && x !== "x"), v];
    setField(k, nextArr);
  };

  function validate(stepI: number) {
    for (const f of STEPS[stepI].f) {
      const val = (form as any)[f.k];
      if (f.type === "num") {
        const n = Number(val);
        if (!(n >= f.min && n <= f.max)) return `${f.l}: enter a number from ${f.min} to ${f.max} ${f.unit}.`;
      }
      if (f.type === "one" && !val) return `Choose your ${f.l.toLowerCase()}.`;
    }
    return "";
  }

  function handleNext() {
    const e = validate(stepIdx);
    if (e) {
      setErr(e);
      return;
    }
    setErr("");
    // Health and allergy questions are optional: an empty answer means "none".
    const blanks: Record<string, string[]> = {};
    for (const f of STEPS[stepIdx].f) {
      const val = (form as any)[f.k];
      if (f.type === "many" && !(Array.isArray(val) && val.length)) blanks[f.k] = [f.k === "allergy" ? "x" : "none"];
    }
    const filled = { ...form, ...blanks } as ProfileAnswers;
    if (Object.keys(blanks).length) setForm(filled);
    if (stepIdx < STEPS.length - 1) {
      setStepIdx(i => i + 1);
      window.scrollTo({ top: 0 });
      return;
    }
    const built = buildPlan(filled);
    updateProfile(filled);
    saveBuiltPlan(built);
    setEditing(false);
    setStepIdx(0);
    const tw = todaysWorkout(built);
    setActiveDay(tw ? tw.idx : 0);
    window.scrollTo({ top: 0 });
    showToast("Your plan is ready.", "✓", "good");
  }

  const todayEntry = dailyLogs[todayStr]?.x || {};
  const todayCount = Object.keys(todayEntry).length;
  const todayKcalBurned = Object.values(todayEntry).reduce((a: number, b: any) => a + Number(b || 0), 0);
  const todayLabel = WEEKDAY[new Date().getDay()];

  const care = useMemo(
    () => (savedPlan ? suggestProfileCare(profile.cond, savedPlan.cat, profile.age) : null),
    [savedPlan, profile.cond, profile.age]
  );

  /* ------------------------------------------------------------------ plan view */
  if (savedPlan && !editing) {
    const plan = savedPlan;
    const dayObj = plan.wk[activeDay] || plan.wk[0];
    const isTodayTab = dayObj && (dayObj.d === todayLabel || dayObj.d === "Daily");
    const weight = Number(profile.weight) || 70;

    return (
      <div className="shell page">
        <div className="plan-head">
          <div className="ph" style={{ marginBottom: 0 }}>
            <h1>{profile.name ? `${profile.name}'s plan` : "Your plan"}</h1>
            <p className="lead">
              {(profile.goal || "Stay fit").replace(/^./, c => c.toUpperCase())}, {profile.days} days a week, {profile.mins} sessions,{" "}
              {String(profile.diet || "vegetarian").toLowerCase()} meals.
            </p>
          </div>
          <div className="cluster no-print">
            <button type="button" className="btn btn-quiet" onClick={() => window.print()}>
              <Printer size={17} /> Print
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                setForm(profile || {});
                setStepIdx(0);
                setEditing(true);
                window.scrollTo({ top: 0 });
              }}
            >
              <Pencil size={16} /> Change answers
            </button>
          </div>
        </div>

        {plan.dr && (
          <div className="callout callout-stop" style={{ marginBottom: 20 }}>
            <Stethoscope size={20} />
            <div>
              <strong>Get a doctor&apos;s OK first.</strong> {HEALTH_NOTES.dr}
            </div>
          </div>
        )}

        <div className="panel metric-row" style={{ marginBottom: 20 }}>
          <div className="metric">
            <span className="num">{plan.kcal}</span>
            <span className="cap">calories a day</span>
          </div>
          <div className="metric">
            <span className="num">
              {plan.pro}
              <span className="unit">g</span>
            </span>
            <span className="cap">protein</span>
          </div>
          <div className="metric">
            <span className="num">
              {plan.carb}
              <span className="unit">g</span>
            </span>
            <span className="cap">carbs</span>
          </div>
          <div className="metric">
            <span className="num">
              {plan.fat}
              <span className="unit">g</span>
            </span>
            <span className="cap">fat</span>
          </div>
          <div className="metric">
            <span className="num">{plan.bmi}</span>
            <span className="cap">BMI, {plan.cat.toLowerCase()}</span>
          </div>
        </div>

        <div className="plan-layout">
          <div className="stack" style={{ ["--gap" as any]: "20px" }}>
            <section className="panel" aria-labelledby="wk-h">
              <div className="panel-head">
                <div>
                  <h2 id="wk-h" style={{ fontSize: "1.35rem" }}>
                    Workouts
                  </h2>
                  <p>Tick each exercise as you finish it. Ticks reset every day.</p>
                </div>
              </div>

              <div className="day-tabs" role="tablist" aria-label="Choose a day">
                {plan.wk.map((d, j) => {
                  const today = d.d === todayLabel || d.d === "Daily";
                  return (
                    <button
                      key={d.d}
                      type="button"
                      role="tab"
                      aria-selected={j === activeDay}
                      className={`day-tab${today ? " is-today" : ""}`}
                      onClick={() => setActiveDay(j)}
                    >
                      {d.d}
                      <small>{today ? "Today" : `${d.x.length} moves`}</small>
                    </button>
                  );
                })}
              </div>

              {dayObj && (
                <div role="tabpanel">
                  <div className="spread" style={{ marginBottom: 4 }}>
                    <h3>{dayObj.n}</h3>
                    <button type="button" className={`btn btn-sm no-print ${isTodayTab ? "btn-accent" : "btn-quiet"}`} onClick={() => setSession(true)}>
                      <Play size={16} /> {isTodayTab ? "Start guided" : "Do this one"}
                    </button>
                  </div>
                  <div>
                    {dayObj.x.map(([exName, rx]) => {
                      const done = hasExerciseToday(exName);
                      const kcal = estimateExerciseKcal(exName, rx, weight);
                      return (
                        <div key={exName} className={`ex-row${done ? " done" : ""}`}>
                          <button
                            type="button"
                            className="tick"
                            aria-pressed={done}
                            aria-label={done ? `Mark ${exName} not done` : `Mark ${exName} done`}
                            onClick={() => {
                              const on = toggleExerciseDone(exName, rx);
                              if (on) showToast(`${exName} done, about ${kcal} kcal.`, "✓", "good", 2200);
                            }}
                          >
                            <Check size={20} strokeWidth={3} />
                          </button>
                          <div>
                            <div className="ex-name">{exName}</div>
                            <div className="ex-meta">
                              <span className="tnum">{rx}</span>
                              <span className="faint">about {kcal} kcal</span>
                            </div>
                          </div>
                          <div className="ex-acts no-print">
                            <button type="button" className="icon-btn" aria-label={`Watch how to do ${exName}`} title="Watch demo" onClick={() => openDemoModal(exName)}>
                              <Video size={18} />
                            </button>
                            <button type="button" className="icon-btn" aria-label={`Check form for ${exName} with camera`} title="Check form" onClick={() => openCoachModal(exName)}>
                              <Camera size={18} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {todayCount > 0 && (
                    <p className="small muted" style={{ marginTop: 12 }}>
                      Today: {todayCount} exercise{todayCount > 1 ? "s" : ""} done, about {todayKcalBurned} kcal burned (estimate for {weight} kg).
                    </p>
                  )}
                </div>
              )}
            </section>

            <section className="panel" aria-labelledby="meal-h">
              <div className="panel-head">
                <div>
                  <h2 id="meal-h" style={{ fontSize: "1.35rem" }}>
                    Meals
                  </h2>
                  <p>Pick one option for each meal. Keep the portion close to the calories shown.</p>
                </div>
                <Link href="/scanner" className="btn btn-quiet btn-sm no-print">
                  <ScanLine size={16} /> Scan a meal
                </Link>
              </div>
              {plan.meals.map(m => (
                <div key={m.s} className="meal-block">
                  <div className="spread">
                    <b>{m.s}</b>
                    <span className="pill">about {m.k} kcal</span>
                  </div>
                  <ul>
                    {m.o.map(x => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          </div>

          <aside className="stack" style={{ ["--gap" as any]: "20px" }}>
            <div className="panel">
              <h3 style={{ marginBottom: 8 }}>Your weight</h3>
              <p className="small" style={{ marginBottom: 10 }}>
                {plan.ws.msg}
              </p>
              <dl className="kv">
                <dt>Healthy range for you</dt>
                <dd className="tnum">
                  {plan.ws.lo} to {plan.ws.hi} kg
                </dd>
                <dt>BMI</dt>
                <dd className="tnum">
                  {plan.bmi} ({plan.cat})
                </dd>
              </dl>
              <p className="xs faint" style={{ marginTop: 10 }}>
                Uses Asian BMI cut-offs. BMI can mislead if you carry a lot of muscle.
              </p>
            </div>

            {plan.notes.length > 0 && !plan.dr && (
              <div className="panel">
                <h3 style={{ marginBottom: 10 }}>Adjusted for your health</h3>
                <ul className="stack" style={{ ["--gap" as any]: "8px", paddingLeft: 18, margin: 0 }}>
                  {plan.notes.map((n, i) => (
                    <li key={i} className="small">
                      {n}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {care && (
              <div className="callout callout-warn">
                <Stethoscope size={20} />
                <div className="stack" style={{ ["--gap" as any]: "8px" }}>
                  <strong>{TRIAGE_COPY.en[care.lv][0]}</strong>
                  <span className="small">{TRIAGE_COPY.en[care.lv][1]}</span>
                  <div className="cluster no-print">
                    <Link className="btn btn-sm" href="/experts?cat=physio">
                      Find a physio nearby
                    </Link>
                    <Link className="btn btn-quiet btn-sm" href="/experts?cat=doctor">
                      Find a doctor
                    </Link>
                  </div>
                </div>
              </div>
            )}

            <Link href="/calculator" className="panel no-print" style={{ display: "block", color: "var(--ink)" }}>
              <b>BMI, calorie and heart-rate calculator</b>
              <span className="li-sub" style={{ display: "block" }}>
                Try other weights or goals and see how your numbers change.
              </span>
            </Link>
          </aside>
        </div>

        {session && dayObj && <GuidedSession title={dayObj.n} exercises={dayObj.x} onClose={() => setSession(false)} />}
      </div>
    );
  }

  /* ------------------------------------------------------------------ wizard */
  const s = STEPS[stepIdx];
  const numFields = s.f.filter(f => f.type === "num");
  const otherFields = s.f.filter(f => f.type !== "num");

  const renderField = (f: Field) => {
    const id = `f-${String(f.k)}`;
    if (f.type === "text") {
      return (
        <div key={id}>
          <label className="lbl" htmlFor={id}>
            {f.l}
          </label>
          <input id={id} className="input" type="text" placeholder={f.ph} value={String((form as any)[f.k] || "")} onChange={e => setField(f.k as string, e.target.value)} />
        </div>
      );
    }
    if (f.type === "num") {
      return (
        <div key={id}>
          <label className="lbl" htmlFor={id}>
            {f.l}
          </label>
          <div className="with-unit">
            <input
              id={id}
              className="input tnum"
              type="number"
              inputMode="decimal"
              min={f.min}
              max={f.max}
              value={String((form as any)[f.k] ?? "")}
              onChange={e => setField(f.k as string, e.target.value)}
            />
            <span className="u">{f.unit}</span>
          </div>
        </div>
      );
    }
    const many = f.type === "many";
    return (
      <div key={id}>
        <div className="lbl" id={`${id}-l`}>
          {f.l}
        </div>
        <div className="opts" role="group" aria-labelledby={`${id}-l`}>
          {(f.o as any[]).map(opt => {
            const v = Array.isArray(opt) ? opt[0] : opt;
            const lbl = Array.isArray(opt) ? opt[1] : opt;
            const pressed = many ? ((form as any)[f.k] || []).includes(v) : (form as any)[f.k] === v;
            return (
              <button
                key={v}
                type="button"
                className="opt"
                aria-pressed={pressed}
                onClick={() => (many ? toggleMulti(f.k as string, v) : setField(f.k as string, v))}
              >
                {lbl}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="shell page">
      <div className="wizard">
        <div className="wizard-steps" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={stepIdx + 1} aria-label={`Step ${stepIdx + 1} of ${STEPS.length}`}>
          {STEPS.map((_, i) => (
            <span key={i} className={i < stepIdx ? "done" : i === stepIdx ? "cur" : ""} />
          ))}
        </div>
        <p className="small muted" style={{ marginBottom: 6 }}>
          Step {stepIdx + 1} of {STEPS.length}
        </p>
        <div className="ph" style={{ marginBottom: 26 }}>
          <h1>{s.t}</h1>
          <p className="lead">{s.sub}</p>
        </div>

        <form
          className="wizard-q"
          onSubmit={e => {
            e.preventDefault();
            handleNext();
          }}
        >
          {otherFields.filter(f => f.k === "name").map(renderField)}
          {numFields.length > 0 && <div className="num-field">{numFields.map(renderField)}</div>}
          {otherFields.filter(f => f.k !== "name").map(renderField)}

          {err && (
            <p className="err-text" role="alert">
              {err}
            </p>
          )}

          <div className="wizard-nav">
            {stepIdx > 0 ? (
              <button type="button" className="btn btn-quiet" onClick={() => setStepIdx(i => i - 1)}>
                Back
              </button>
            ) : savedPlan ? (
              <button type="button" className="btn btn-quiet" onClick={() => setEditing(false)}>
                Cancel
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="btn btn-lg">
              {stepIdx === STEPS.length - 1 ? (savedPlan ? "Rebuild my plan" : "Make my plan") : "Next"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
