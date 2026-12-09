"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Activity, BarChart3, CalendarCheck2, Camera, MapPin, UtensilsCrossed } from "lucide-react";
import { useApp } from "@/context/AppContext";

const CONDITIONS = [
  ["knee", "Knee pain"],
  ["back", "Lower back pain"],
  ["shoulder", "Shoulder injury"],
  ["bp", "High BP"],
  ["diabetes", "Diabetes"],
  ["dr", "Heart or pregnancy"]
] as const;

const PREVIEW_EX: [string, string[], string][] = [
  ["Bodyweight squat", ["knee", "back"], "Glute bridge"],
  ["Jump lunges", ["knee", "bp", "dr"], "Low step-ups"],
  ["Barbell deadlift", ["back", "bp", "dr"], "Hip hinge with band"],
  ["Overhead press", ["bp", "shoulder"], "Seated lateral raise"],
  ["Burpees", ["knee", "bp", "dr"], "Brisk walking intervals"],
  ["Plank", [], "Incline plank"]
];

export default function HomePage() {
  const { profile, savedPlan, setAiOpen } = useApp();
  const [selectedConds, setSelectedConds] = useState<string[]>([]);

  const toggleCond = (k: string) => {
    setSelectedConds(prev => (prev.includes(k) ? prev.filter(x => x !== k) : [...prev, k]));
  };

  const swappedCount = PREVIEW_EX.filter(e => e[1].some(c => selectedConds.includes(c))).length;
  const hasDr = selectedConds.includes("dr");
  const hasDiab = selectedConds.includes("diabetes");

  return (
    <>
      <div className="wrap">
        {profile?.name && (
          <div id="userWelcomeBanner" className="fs-welcome-banner">
            <div className="card fs-personal-card">
              <div className="fs-personal-left">
                <span className="eyebrow" style={{ marginBottom: 4 }}>Personalized For You</span>
                <h3>Welcome back, {profile.name}!</h3>
                <p className="lead" style={{ fontSize: "0.92rem", marginTop: 2 }}>
                  Current focus: <b>{(profile.goal || "fitness").toLowerCase()}</b>
                  {profile.days ? ` · ${profile.days} workout days/week` : ""}
                  {savedPlan?.kcal ? ` · Target: ` : ""}
                  {savedPlan?.kcal && <b>{savedPlan.kcal} kcal/day</b>}
                  {savedPlan?.pro && (
                    <>
                      {" & "}
                      <b>{savedPlan.pro}g protein</b>
                    </>
                  )}
                </p>
              </div>
              <div className="fs-personal-actions">
                <Link className="btn" href="/plan" style={{ padding: "10px 20px", fontSize: "0.9rem" }}>
                  Today&apos;s Plan &rarr;
                </Link>
                <button type="button" className="btn ghost" style={{ padding: "10px 18px", fontSize: "0.9rem" }} onClick={() => setAiOpen(true)}>
                  Ask AI Coach
                </button>
              </div>
            </div>
          </div>
        )}

        <header className="hero fs-reveal" id="top">
          <div>
            <span className="eyebrow">AI fitness coach for India</span>
            <h1>Train smart around your body, not against it.</h1>
            <p className="lead">
              FitSaathi builds your workout and meal plan from your goals, your medical history and your posture. Every exercise is checked for safety before it reaches you.
            </p>
            <div className="cta">
              <Link className="btn" href="/plan">
                Build my plan
              </Link>
              <Link className="btn ghost" href="/demos">
                Watch exercise videos
              </Link>
            </div>
            <div className="fs-hero-links">
              <Link href="/scanner" className="chip">
                AI Meal Scanner
              </Link>
              <Link href="/calculator" className="chip">
                TDEE &amp; Asian BMI
              </Link>
              <Link href="/nutrition" className="chip">
                Indian Nutrition
              </Link>
              <Link href="/experts" className="chip">
                Nearby Specialists
              </Link>
            </div>
            <p className="trust">Indian meals, Hindi and English, works on any phone. Your health data stays private.</p>
          </div>

          <div className="heroPhoto" id="posture">
            <img src="/assets/squat.jpg" alt="Group doing lunges in a gym" />
          </div>
        </header>
      </div>

      <section className="photoBand fs-reveal" aria-label="Strength training">
        <div className="wrap">
          <div className="pb">
            <img src="/assets/hero-lift.jpg" alt="Athlete lifting a barbell in a gym" loading="lazy" />
            <div className="pbTxt">
              <span className="eyebrow">Strength, done safely</span>
              <h2>Lift smart. Stay injury-free.</h2>
              <p>Form tips, safe swaps and a coach that watches your reps.</p>
              <Link className="btn" href="/plan">
                Build my plan
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="strip fs-reveal">
        <div className="wrap stats">
          <div>
            <b>27</b>
            <span>exercise video demos</span>
          </div>
          <div>
            <b>6</b>
            <span>camera posture checks</span>
          </div>
          <div>
            <b>EN + Hinglish</b>
            <span>AI coach in your language</span>
          </div>
          <div>
            <b>Doctors</b>
            <span>and physios nearby</span>
          </div>
        </div>
      </section>

      <section id="how" className="fs-reveal">
        <div className="wrap">
          <span className="eyebrow">How it works</span>
          <h2>Three steps to a safer start.</h2>
          <div className="grid3">
            <div className="card step">
              <i>1</i>
              <h3>Tell us about you</h3>
              <p>Your goal, body metrics, health conditions and diet preference in two minutes.</p>
            </div>
            <div className="card step">
              <i>2</i>
              <h3>Get your safe plan</h3>
              <p>Workouts and Indian meals, with unsafe exercises swapped automatically.</p>
            </div>
            <div className="card step">
              <i>3</i>
              <h3>Train with a coach</h3>
              <p>Use the camera posture coach, scan meals and track progress daily.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="fs-reveal">
        <div className="wrap">
          <span className="eyebrow">Platform</span>
          <h2>Focused tools for training, nutrition &amp; recovery.</h2>
          <div className="grid3">
            <Link className="card feat" href="/scanner">
              <div className="ico"><Camera size={20} /></div>
              <h3>AI Meal Photo Scanner</h3>
              <p>Snap your plate to get calories, protein, carbs and condition-specific safety alerts.</p>
            </Link>
            <Link className="card feat" href="/plan">
              <div className="ico"><CalendarCheck2 size={20} /></div>
              <h3>Personalized Plan</h3>
              <p>Adaptive weekly workouts and balanced meal targets built around your schedule.</p>
            </Link>
            <Link className="card feat" href="/progress">
              <div className="ico"><Activity size={20} /></div>
              <h3>Progress &amp; Hydration</h3>
              <p>Track streaks, weekly completion ring, calories burned and daily water intake.</p>
            </Link>
            <Link className="card feat" href="/calculator">
              <div className="ico"><BarChart3 size={20} /></div>
              <h3>TDEE, BMI &amp; Heart Rate</h3>
              <p>Calculate daily macro requirements, Heart Rate training zones and Asian BMI range.</p>
            </Link>
            <Link className="card feat" href="/nutrition">
              <div className="ico"><UtensilsCrossed size={20} /></div>
              <h3>Indian Nutrition Guide</h3>
              <p>Search 15 protein-rich Indian staples and healthier everyday macro swaps.</p>
            </Link>
            <Link className="card feat" href="/experts">
              <div className="ico"><MapPin size={20} /></div>
              <h3>Specialists &amp; Gyms</h3>
              <p>Locate nearby doctors, physiotherapists, personal trainers and local studios.</p>
            </Link>
          </div>
        </div>
      </section>

      <section id="health" className="fs-reveal">
        <div className="wrap two">
          <div>
            <span className="eyebrow">Health-safe plans</span>
            <h2>Your plan changes when your health does.</h2>
            <p className="lead" style={{ marginTop: 16 }}>
              Tell us about injuries and conditions once. Unsafe exercises are swapped automatically, before any AI suggestion is shown.
            </p>
            <div className="chips" role="group" aria-label="Health conditions">
              {CONDITIONS.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className="chip"
                  aria-pressed={selectedConds.includes(k)}
                  onClick={() => toggleCond(k)}
                >
                  {label}
                </button>
              ))}
            </div>
            {hasDr ? (
              <div className="note stop">Please get your doctor&apos;s approval first. We keep the plan gentle until then.</div>
            ) : hasDiab ? (
              <div className="note">Meals use low-GI Indian options like dal, roti and sabzi. Check sugar before hard sessions.</div>
            ) : selectedConds.length > 0 ? (
              <div className="note">We swapped {swappedCount} exercise(s) automatically to protect your joints and health.</div>
            ) : null}
          </div>

          <div className="card" aria-live="polite">
            <h3>Today&apos;s workout</h3>
            {PREVIEW_EX.map(([name, tags, swap]) => {
              const bad = tags.some(t => selectedConds.includes(t));
              return (
                <div key={name} className="row">
                  <div>
                    {bad ? (
                      <>
                        <s>{name}</s>
                        <br />
                        <strong>{swap}</strong>
                      </>
                    ) : (
                      <strong>{name}</strong>
                    )}
                  </div>
                  <span className={`tag ${bad ? "sw" : ""}`}>{bad ? "Swapped" : "Safe for you"}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="fs-reveal">
        <div className="wrap fs-two-even">
          <div className="card">
            <span className="eyebrow" style={{ marginBottom: 8 }}>Analytics &amp; Habits</span>
            <h3>Progress Dashboard &amp; Water</h3>
            <p className="lead" style={{ fontSize: "0.94rem", margin: "8px 0 18px" }}>
              Monitor your 7-day completion ring, active workout streak, and hydration target in a dedicated workspace.
            </p>
            <Link className="btn" href="/progress">
              Open Progress Dashboard
            </Link>
          </div>
          <div className="card">
            <span className="eyebrow" style={{ marginBottom: 8 }}>Nutrition Database</span>
            <h3>Indian Protein &amp; Smart Swaps</h3>
            <p className="lead" style={{ fontSize: "0.94rem", margin: "8px 0 18px" }}>
              Compare dal, paneer, soya, curd and everyday food swaps tailored to your daily protein target.
            </p>
            <Link className="btn ghost" href="/nutrition">
              Browse Nutrition Guide
            </Link>
          </div>
        </div>
      </section>

      <section id="videos" className="fs-reveal">
        <div className="wrap">
          <div className="cta-band">
            <div>
              <span className="eyebrow">Video library</span>
              <h2>See every exercise done right.</h2>
              <p className="lead">27 exercises with demo videos, form cues and common mistakes.</p>
            </div>
            <Link className="btn" href="/demos">
              Open video library
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
