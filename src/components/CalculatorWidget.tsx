"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";

const ACTIVITY: [number, string][] = [
  [1.2, "Mostly sitting"],
  [1.375, "Light movement, 1 to 3 workouts a week"],
  [1.55, "Active, 3 to 5 workouts a week"],
  [1.725, "Very active, hard training most days"]
];

/** Position on the BMI bar (matches the gradient stops in .bmi-scale). */
function bmiPos(b: number) {
  const pts: [number, number][] = [
    [14, 0],
    [18.5, 18],
    [23, 45],
    [25, 60],
    [35, 100]
  ];
  if (b <= pts[0][0]) return 0;
  for (let i = 1; i < pts.length; i++) {
    if (b <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((b - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return 100;
}

function Slider({ id, label, value, min, max, step = 1, unit, onChange }: { id: string; label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void }) {
  return (
    <div className="slider-field">
      <div className="top">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>
          {value} {unit}
        </output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
    </div>
  );
}

export default function CalculatorWidget() {
  const { profile } = useApp();
  const [tab, setTab] = useState<"kcal" | "bmi" | "hr">("kcal");
  const [gender, setGender] = useState("Male");
  const [age, setAge] = useState(28);
  const [height, setHeight] = useState(170);
  const [weight, setWeight] = useState(68);
  const [activity, setActivity] = useState(1.375);
  const [goal, setGoal] = useState<"cut" | "maintain" | "bulk">("maintain");

  useEffect(() => {
    if (profile.gender) setGender(String(profile.gender));
    if (Number(profile.age)) setAge(Number(profile.age));
    if (Number(profile.height)) setHeight(Number(profile.height));
    if (Number(profile.weight)) setWeight(Number(profile.weight));
    if (profile.goal === "Lose weight") setGoal("cut");
    if (profile.goal === "Build muscle") setGoal("bulk");
    if (profile.activity === "Mostly sitting") setActivity(1.2);
    if (profile.activity === "On my feet a lot") setActivity(1.55);
  }, [profile.gender, profile.age, profile.height, profile.weight, profile.goal, profile.activity]);

  // Mifflin-St Jeor
  const bmr = 10 * weight + 6.25 * height - 5 * age + (gender === "Male" ? 5 : gender === "Female" ? -161 : -78);
  const tdee = Math.round(bmr * activity);
  const target = goal === "cut" ? Math.max(gender === "Male" ? 1500 : 1200, tdee - 450) : goal === "bulk" ? tdee + 300 : tdee;
  const pro = Math.round(weight * (goal === "bulk" ? 1.8 : goal === "cut" ? 1.6 : 1.2));
  const fat = Math.round((target * 0.25) / 9);
  const carb = Math.max(0, Math.round((target - pro * 4 - fat * 9) / 4));

  // Tanaka max HR
  const maxHR = Math.round(208 - 0.7 * age);
  const zones = [
    { n: "Easy", p: [50, 60], c: "#6aa7ff", d: "Warm-up, recovery walks. You can sing." },
    { n: "Steady", p: [60, 70], c: "var(--leaf)", d: "Builds stamina and burns fat. You can talk in full sentences." },
    { n: "Moderate", p: [70, 80], c: "var(--genda)", d: "Brisk cardio. Short sentences only." },
    { n: "Hard", p: [80, 90], c: "#e8772e", d: "Intervals. A few words at a time." },
    { n: "Max", p: [90, 100], c: "var(--sindoor)", d: "Short sprints. Skip this zone with BP or heart issues." }
  ];

  // Asian BMI cut-offs
  const hM = height / 100;
  const bmi = +(weight / (hM * hM)).toFixed(1);
  const [bmiCat, bmiTone] = bmi < 18.5 ? ["Underweight", "warn"] : bmi < 23 ? ["Healthy", "good"] : bmi < 25 ? ["Overweight", "warn"] : ["Obese range", "stop"];
  const idealLo = Math.round(18.5 * hM * hM);
  const idealHi = Math.round(22.9 * hM * hM);

  return (
    <div className="calc">
      <div className="panel stack" style={{ ["--gap" as any]: "18px" }}>
        <div>
          <div className="lbl" id="g-l">
            Gender
          </div>
          <div className="seg" role="group" aria-labelledby="g-l">
            {["Male", "Female", "Other"].map(g => (
              <button key={g} type="button" aria-pressed={gender === g} onClick={() => setGender(g)}>
                {g}
              </button>
            ))}
          </div>
        </div>
        <Slider id="c-age" label="Age" value={age} min={14} max={80} unit="yrs" onChange={setAge} />
        <Slider id="c-h" label="Height" value={height} min={130} max={210} unit="cm" onChange={setHeight} />
        <Slider id="c-w" label="Weight" value={weight} min={35} max={160} step={0.5} unit="kg" onChange={setWeight} />
        <div>
          <label className="lbl" htmlFor="c-act">
            Activity
          </label>
          <select id="c-act" className="select" value={activity} onChange={e => setActivity(Number(e.target.value))}>
            {ACTIVITY.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="panel">
        <div className="tabs-line" role="tablist" style={{ marginTop: -6 }}>
          <button type="button" role="tab" aria-selected={tab === "kcal"} onClick={() => setTab("kcal")}>
            Calories
          </button>
          <button type="button" role="tab" aria-selected={tab === "bmi"} onClick={() => setTab("bmi")}>
            BMI
          </button>
          <button type="button" role="tab" aria-selected={tab === "hr"} onClick={() => setTab("hr")}>
            Heart rate
          </button>
        </div>

        {tab === "kcal" && (
          <div className="stack" role="tabpanel" style={{ ["--gap" as any]: "18px" }}>
            <div className="seg" role="group" aria-label="Goal">
              {(
                [
                  ["cut", "Lose fat"],
                  ["maintain", "Maintain"],
                  ["bulk", "Gain muscle"]
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={goal === k} onClick={() => setGoal(k)}>
                  {l}
                </button>
              ))}
            </div>
            <div>
              <div className="num" style={{ fontSize: "3rem", lineHeight: 1 }}>
                {target}
              </div>
              <p className="muted">
                calories a day. You burn about {tdee}
                {goal === "cut" ? ", so this is a gentle deficit of roughly 0.4 kg a week." : goal === "bulk" ? ", so this is a small surplus for lean gain." : "."}
              </p>
            </div>
            <div className="macro-strip" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
              <div className="macro k">
                <b className="num">{pro}g</b>
                <span>protein</span>
              </div>
              <div className="macro">
                <b className="num">{carb}g</b>
                <span>carbs</span>
              </div>
              <div className="macro">
                <b className="num">{fat}g</b>
                <span>fat</span>
              </div>
            </div>
            <p className="small muted">
              {pro} g protein is about {Math.round(pro / 9)} katoris of dal, or {Math.round(pro / 18)} servings of 100 g paneer. Spread it across meals.
            </p>
            <div>
              <Link className="btn" href="/plan">
                Get a meal plan for {target} kcal
              </Link>
            </div>
          </div>
        )}

        {tab === "bmi" && (
          <div className="stack" role="tabpanel" style={{ ["--gap" as any]: "14px" }}>
            <div className="spread">
              <div>
                <div className="num" style={{ fontSize: "3rem", lineHeight: 1 }}>
                  {bmi}
                </div>
                <p className="muted">BMI</p>
              </div>
              <span className={`pill ${bmiTone === "good" ? "pill-leaf" : bmiTone === "warn" ? "pill-genda" : "pill-sindoor"}`} style={{ fontSize: "0.95rem", padding: "6px 14px" }}>
                {bmiCat}
              </span>
            </div>
            <div className="bmi-scale" role="img" aria-label={`BMI ${bmi}, ${bmiCat}`}>
              <span className="needle" style={{ left: `${bmiPos(bmi)}%` }} />
            </div>
            <div className="bmi-ticks" aria-hidden="true">
              <span>Under</span>
              <span>18.5</span>
              <span>23</span>
              <span>25</span>
              <span>Obese</span>
            </div>
            <p>
              A healthy weight for {height} cm is <b className="tnum">{idealLo} to {idealHi} kg</b>.{" "}
              {weight > idealHi ? `That's ${Math.round(weight - idealHi)} kg above the top of the range.` : weight < idealLo ? `That's ${Math.round(idealLo - weight)} kg below.` : "You're in it."}
            </p>
            <p className="xs faint">
              Uses WHO cut-offs for Asian adults (healthy is 18.5 to 22.9). Indians tend to carry more health risk at a lower BMI. BMI doesn&apos;t tell muscle from fat, so a waist under half your height is a good second check.
            </p>
          </div>
        )}

        {tab === "hr" && (
          <div role="tabpanel">
            <p className="muted" style={{ marginBottom: 6 }}>
              Your estimated max heart rate is <b className="tnum">{maxHR}</b> beats a minute.
            </p>
            {zones.map(z => (
              <div key={z.n} className="zone">
                <span className="bar-c" style={{ background: z.c }} />
                <div>
                  <b>{z.n}</b>
                  <div className="small muted">{z.d}</div>
                </div>
                <span className="tnum" style={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                  {Math.round((maxHR * z.p[0]) / 100)} to {Math.round((maxHR * z.p[1]) / 100)}
                </span>
              </div>
            ))}
            <p className="xs faint" style={{ marginTop: 10 }}>
              BP tablets like beta-blockers lower your heart rate, so these zones won&apos;t fit. Go by how hard it feels instead.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
