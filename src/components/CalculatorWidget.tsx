"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";

export default function CalculatorWidget() {
  const { profile } = useApp();
  const [tab, setTab] = useState<"tdee" | "hr" | "bmi">("tdee");
  const [gender, setGender] = useState("Male");
  const [age, setAge] = useState(26);
  const [height, setHeight] = useState(172);
  const [weight, setWeight] = useState(68);
  const [activity, setActivity] = useState(1.375);
  const [goal, setGoal] = useState<"cut" | "maintain" | "bulk">("cut");

  useEffect(() => {
    if (profile.gender) setGender(String(profile.gender));
    if (profile.age) setAge(Number(profile.age) || 26);
    if (profile.height) setHeight(Number(profile.height) || 172);
    if (profile.weight) setWeight(Number(profile.weight) || 68);
  }, [profile]);

  // TDEE & Macros
  const bmr = 10 * weight + 6.25 * height - 5 * age + (gender === "Male" ? 5 : gender === "Female" ? -161 : -78);
  const tdee = Math.round(bmr * activity);
  const targetKcal = goal === "cut" ? Math.max(gender === "Male" ? 1500 : 1200, tdee - 450) : goal === "bulk" ? tdee + 300 : tdee;
  const pro = Math.round(weight * (goal === "bulk" ? 1.8 : 1.6));
  const fat = Math.round((targetKcal * 0.25) / 9);
  const carb = Math.round((targetKcal - pro * 4 - fat * 9) / 4);

  // Heart Rate (Tanaka)
  const maxHR = Math.round(208 - 0.7 * age);
  const zones = [
    { z: "Zone 1", name: "Warm-up / Recovery", pct: "50–60%", lo: Math.round(maxHR * 0.5), hi: Math.round(maxHR * 0.6), desc: "Gentle brisk walk, dynamic mobility, active recovery." },
    { z: "Zone 2", name: "Fat Burning / Base", pct: "60–70%", lo: Math.round(maxHR * 0.6), hi: Math.round(maxHR * 0.7), desc: "Optimal fat oxidation and aerobic endurance base." },
    { z: "Zone 3", name: "Aerobic Cardio", pct: "70–80%", lo: Math.round(maxHR * 0.7), hi: Math.round(maxHR * 0.8), desc: "Moderate tempo, increases cardiac output and lung capacity." },
    { z: "Zone 4", name: "Anaerobic / Threshold", pct: "80–90%", lo: Math.round(maxHR * 0.8), hi: Math.round(maxHR * 0.9), desc: "Hard intervals, improves lactate clearance." },
    { z: "Zone 5", name: "Maximum Effort / VO2", pct: "90–100%", lo: Math.round(maxHR * 0.9), hi: maxHR, desc: "Short sprints and peak power bursts." }
  ];

  // WHO Asian BMI
  const hM = height / 100;
  const bmi = +(weight / (hM * hM)).toFixed(1);
  let bmiCat = "Healthy weight";
  let bmiColor = "var(--good)";
  let bmiAdvice = "Your weight is within the optimal Asian health range.";
  if (bmi < 18.5) {
    bmiCat = "Underweight";
    bmiColor = "var(--warn)";
    bmiAdvice = "Focus on nutrient-dense calorie surplus and progressive strength training.";
  } else if (bmi >= 25.0) {
    bmiCat = "Obese range";
    bmiColor = "var(--bad)";
    bmiAdvice = "Aim for a moderate 400 kcal deficit, daily steps, and low-impact strength work.";
  } else if (bmi >= 23.0) {
    bmiCat = "Overweight range";
    bmiColor = "var(--warn)";
    bmiAdvice = "Slight calorie deficit and resistance training will bring you to ideal range.";
  }
  const idealLo = Math.round(18.5 * hM * hM);
  const idealHi = Math.round(22.9 * hM * hM);

  return (
    <div className="fs-calc-wrap">
      <div className="fs-calc-head">
        <span className="eyebrow">Interactive Fitness Tools</span>
        <h2>Instant Body &amp; Calorie Calculator</h2>
        <p className="lead">Scientifically backed numbers tuned for Asian body composition and daily Indian diets.</p>

        <div className="tabs fs-calc-nav" role="tablist">
          <button type="button" className={`chip${tab === "tdee" ? " active" : ""}`} onClick={() => setTab("tdee")}>
            TDEE &amp; Macros
          </button>
          <button type="button" className={`chip${tab === "hr" ? " active" : ""}`} onClick={() => setTab("hr")}>
            Heart Rate Zones
          </button>
          <button type="button" className={`chip${tab === "bmi" ? " active" : ""}`} onClick={() => setTab("bmi")}>
            Asian BMI Gauge
          </button>
        </div>
      </div>

      <div className="card fs-calc-body">
        <div className="fs-calc-inputs">
          <div className="fs-input-grid">
            <div className="fld">
              <label>Gender</label>
              <div className="chips" style={{ marginTop: 4 }}>
                {["Male", "Female"].map(g => (
                  <button key={g} type="button" className={`chip${gender === g ? " active" : ""}`} onClick={() => setGender(g)}>
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="fld">
              <label>
                Age: <b>{age} yrs</b>
              </label>
              <input type="range" min={15} max={80} value={age} onChange={e => setAge(Number(e.target.value))} />
            </div>

            <div className="fld">
              <label>
                Height: <b>{height} cm</b>
              </label>
              <input type="range" min={130} max={215} value={height} onChange={e => setHeight(Number(e.target.value))} />
            </div>

            <div className="fld">
              <label>
                Weight: <b>{weight} kg</b>
              </label>
              <input type="range" min={35} max={160} value={weight} onChange={e => setWeight(Number(e.target.value))} />
            </div>
          </div>

          {tab === "tdee" && (
            <>
              <div className="fld" style={{ marginTop: 16 }}>
                <label>Daily Activity Level</label>
                <select className="fs-calc-select" style={{ marginTop: 6 }} value={activity} onChange={e => setActivity(Number(e.target.value))}>
                  <option value={1.2}>Sedentary (Desk job, little movement)</option>
                  <option value={1.375}>Lightly Active (1-3 light workout days)</option>
                  <option value={1.55}>Moderately Active (3-5 strength days)</option>
                  <option value={1.725}>Very Active (6+ intense days or physical job)</option>
                </select>
              </div>

              <div className="fld" style={{ marginTop: 14 }}>
                <label>Your Goal</label>
                <div className="chips" style={{ marginTop: 6 }}>
                  <button type="button" className={`chip${goal === "cut" ? " active" : ""}`} onClick={() => setGoal("cut")}>
                    Fat Loss (-450 kcal)
                  </button>
                  <button type="button" className={`chip${goal === "maintain" ? " active" : ""}`} onClick={() => setGoal("maintain")}>
                    Maintain Fitness
                  </button>
                  <button type="button" className={`chip${goal === "bulk" ? " active" : ""}`} onClick={() => setGoal("bulk")}>
                    Muscle Gain (+300 kcal)
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="fs-calc-results">
          {tab === "tdee" && (
            <div className="fs-result-card">
              <span className="fs-res-title">Target Daily Energy</span>
              <div className="fs-res-big">
                {targetKcal} <span>kcal / day</span>
              </div>
              <p className="fs-res-sub">
                Maintenance TDEE: <b>{tdee} kcal</b> · Basal BMR: <b>{Math.round(bmr)} kcal</b>
              </p>
              <div className="fs-macro-split">
                <div className="fs-macro-box pro">
                  <b>{pro} g</b>
                  <span>Protein (4 kcal/g)</span>
                  <small>{Math.round((pro * 4 / targetKcal) * 100)}% calories</small>
                </div>
                <div className="fs-macro-box carb">
                  <b>{carb} g</b>
                  <span>Carbs (4 kcal/g)</span>
                  <small>{Math.round((carb * 4 / targetKcal) * 100)}% calories</small>
                </div>
                <div className="fs-macro-box fat">
                  <b>{fat} g</b>
                  <span>Fats (9 kcal/g)</span>
                  <small>{Math.round((fat * 9 / targetKcal) * 100)}% calories</small>
                </div>
              </div>
              <Link className="btn" href="/plan" style={{ marginTop: 18, width: "100%", textAlign: "center" }}>
                Generate Full Custom Plan &rarr;
              </Link>
            </div>
          )}

          {tab === "hr" && (
            <div className="fs-result-card">
              <span className="fs-res-title">Estimated Maximum Heart Rate</span>
              <div className="fs-res-big">
                {maxHR} <span>BPM</span>
              </div>
              <p className="fs-res-sub">Calculated via Tanaka Formula [208 - (0.7 × Age)]</p>
              <div className="fs-hr-zones-list" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
                {zones.map(z => (
                  <div key={z.z} className="row" style={{ alignItems: "flex-start" }}>
                    <div>
                      <strong>{z.z}: {z.name}</strong>
                      <small style={{ display: "block", color: "var(--muted)" }}>{z.desc}</small>
                    </div>
                    <span className="tag">
                      {z.lo}–{z.hi} bpm ({z.pct})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "bmi" && (
            <div className="fs-result-card">
              <span className="fs-res-title">WHO Asian BMI Index</span>
              <div className="fs-res-big" style={{ color: bmiColor }}>
                {bmi} <span>{bmiCat}</span>
              </div>
              <p className="fs-res-sub">
                Healthy Asian range for {height} cm: <b>{idealLo} – {idealHi} kg</b>
              </p>
              <div className="note" style={{ marginTop: 14 }}>
                {bmiAdvice}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
