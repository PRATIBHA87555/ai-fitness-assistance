"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Camera, Check, LineChart, MapPin, Mic, Salad, ScanLine, ShieldCheck } from "lucide-react";
import { useApp } from "@/context/AppContext";

const CONDITIONS: [string, string][] = [
  ["knee", "Knee pain"],
  ["back", "Back pain"],
  ["bp", "High BP"],
  ["shoulder", "Shoulder"],
  ["diabetes", "Diabetes"]
];

const LABEL: Record<string, string> = { knee: "knee pain", back: "back pain", bp: "high BP", shoulder: "your shoulder", diabetes: "diabetes" };

const WORKOUT: { name: string; avoid: string[]; swap: string; rx: string }[] = [
  { name: "Jump squats", avoid: ["knee", "bp"], swap: "Glute bridge", rx: "3 × 12" },
  { name: "Barbell deadlift", avoid: ["back", "bp"], swap: "Band hip hinge", rx: "3 × 10" },
  { name: "Overhead press", avoid: ["shoulder", "bp"], swap: "Incline push-ups", rx: "3 × 10" },
  { name: "Burpees", avoid: ["knee", "bp", "back"], swap: "Brisk walk intervals", rx: "8 min" },
  { name: "Plank", avoid: [], swap: "", rx: "3 × 30 s" }
];

export default function HomePage() {
  const { profile, savedPlan, setAiOpen } = useApp();
  const [conds, setConds] = useState<string[]>([]);

  const toggle = (k: string) => setConds(p => (p.includes(k) ? p.filter(x => x !== k) : [...p, k]));
  const swaps = WORKOUT.filter(w => w.avoid.some(a => conds.includes(a))).length;
  const dayName = new Date().toLocaleDateString("en-IN", { weekday: "long" });

  return (
    <>
      {profile?.name && savedPlan && (
        <div className="shell">
          <div className="welcome">
            <div>
              <h2>Welcome back, {profile.name}.</h2>
              <p className="muted">
                Your target today is {savedPlan.kcal} kcal and {savedPlan.pro} g protein.
              </p>
            </div>
            <Link className="btn" href="/today">
              Open today
            </Link>
          </div>
        </div>
      )}

      <section className="hero">
        <div className="shell hero-grid">
          <div>
            <h1>Workouts that know about your knees.</h1>
            <p className="hi-sub hi" lang="hi">
              आपके शरीर के हिसाब से, आपकी भाषा में।
            </p>
            <p className="lead">
              Tell FitSaathi about your pain, BP or sugar once. Every workout, meal and tip after that is planned around it,
              with Indian food and a coach you can talk to in Hindi or English.
            </p>
            <div className="hero-cta">
              <Link className="btn btn-accent btn-lg" href="/plan">
                Build my free plan
              </Link>
              <button type="button" className="btn btn-quiet btn-lg" onClick={() => setAiOpen(true)}>
                <Mic size={18} /> Talk to the coach
              </button>
            </div>
            <div className="hero-proof">
              <span>
                <Check size={18} /> Free to start, no card
              </span>
              <span>
                <Check size={18} /> Dal, roti and sabzi meal plans
              </span>
              <span>
                <Check size={18} /> Works on any phone
              </span>
            </div>
          </div>

          <div className="swapcard" aria-live="polite">
            <div className="swapcard-top">
              <div className="ttl">{dayName} workout</div>
              <div className="sub">Full body, 30 minutes</div>
              <p className="swapcard-q">Does anything here apply to you?</p>
              <div className="swapcard-conds" role="group" aria-label="Health conditions">
                {CONDITIONS.map(([k, l]) => (
                  <button key={k} type="button" aria-pressed={conds.includes(k)} onClick={() => toggle(k)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <ol className="swaplist">
              {WORKOUT.map((w, i) => {
                const hit = w.avoid.find(a => conds.includes(a));
                return (
                  <li key={w.name} className={`swaprow${hit ? " swapped" : ""}`}>
                    <span className="idx">{i + 1}</span>
                    <div className="names">
                      <span className="orig">{w.name}</span>
                      <span className="repl">{w.swap}</span>
                      {hit && <span className="why">Changed for {LABEL[hit]}</span>}
                    </div>
                    <span className={`pill ${hit ? "pill-genda" : "pill-leaf"}`}>{hit ? "Swapped" : w.rx}</span>
                  </li>
                );
              })}
            </ol>
            <div className="swapcard-foot">
              <span>
                {conds.includes("diabetes")
                  ? "Diabetes: meals switch to low-GI dal, roti and sabzi."
                  : swaps
                    ? `${swaps} exercise${swaps > 1 ? "s" : ""} replaced with safer options.`
                    : "Tap a condition to see your plan change."}
              </span>
              <Link className="link" href="/plan">
                Make mine
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 24 }}>
        <div className="shell">
          <div className="sec-head">
            <h2>One app for training, food and finding help.</h2>
            <p>Each tool already knows your goal, your body and your health conditions, so you never fill the same form twice.</p>
          </div>

          <div className="feature-band">
            <Link className="fcard wide" href="/scanner">
              <span className="ico">
                <ScanLine size={22} />
              </span>
              <h3>Photograph your thali, get the numbers.</h3>
              <p>
                Snap your plate. FitSaathi names each item in Indian portions (katori, roti, bowl), counts calories and protein,
                and warns you when a meal is high-GI or salty for your sugar or BP.
              </p>
              <div className="macro-strip" style={{ marginTop: 6, maxWidth: 520 }}>
                <div className="macro k">
                  <b className="num">512</b>
                  <span>kcal</span>
                </div>
                <div className="macro">
                  <b className="num">21g</b>
                  <span>protein</span>
                </div>
                <div className="macro">
                  <b className="num">68g</b>
                  <span>carbs</span>
                </div>
                <div className="macro">
                  <b className="num">15g</b>
                  <span>fat</span>
                </div>
              </div>
              <span className="more">
                Scan a meal <ArrowRight size={16} />
              </span>
            </Link>

            <Link className="fcard" href="/demos">
              <span className="ico">
                <Camera size={22} />
              </span>
              <h3>A camera that counts your reps.</h3>
              <p>Prop your phone up. The form coach tracks squats, push-ups, lunges and planks, and tells you out loud when your back rounds.</p>
              <span className="more">
                Try form check <ArrowRight size={16} />
              </span>
            </Link>

            <div className="fcard" style={{ cursor: "default" }}>
              <span className="ico">
                <Mic size={22} />
              </span>
              <h3>Ask in Hindi, Hinglish or English.</h3>
              <div className="voice-demo">
                <div className="bubble u hi" lang="hi">
                  घुटने में दर्द है, आज क्या करूँ?
                </div>
                <div className="bubble b hi" lang="hi">
                  आज स्क्वाट छोड़ दें। ग्लूट ब्रिज और वॉल सिट करें, और दर्द बढ़े तो रुक जाएँ।
                </div>
              </div>
              <button type="button" className="more link" style={{ textDecoration: "none" }} onClick={() => setAiOpen(true)}>
                Open the coach <ArrowRight size={16} />
              </button>
            </div>

            <Link className="fcard" href="/experts">
              <span className="ico">
                <MapPin size={22} />
              </span>
              <h3>Physios, gyms and labs near you.</h3>
              <p>Find doctors, physiotherapists, gyms, yoga studios, dietitians, diagnostic labs and parks around your location, with directions.</p>
              <span className="more">
                Search nearby <ArrowRight size={16} />
              </span>
            </Link>

            <Link className="fcard" href="/progress">
              <span className="ico">
                <LineChart size={22} />
              </span>
              <h3>See the streak build.</h3>
              <p>Workouts, water, weight and meals in one place. Signed in, it all syncs to your other devices.</p>
              <span className="more">
                View progress <ArrowRight size={16} />
              </span>
            </Link>

            <Link className="fcard fcard-photo wide" href="/nutrition">
              <img src="/assets/hero-lift.jpg" alt="Woman lifting a barbell in a gym" loading="lazy" />
              <div className="fc-body">
                <span className="ico">
                  <Salad size={22} />
                </span>
                <h3>Protein from your own kitchen.</h3>
                <p>
                  Soya chunks, paneer, sattu, dal and eggs compared side by side, plus everyday swaps like moong chilla for samosa.
                  Targets use Asian BMI ranges, which suit Indian bodies better.
                </p>
                <span className="more">
                  Browse Indian foods <ArrowRight size={16} />
                </span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="shell">
          <div className="sec-head">
            <h2>Start in two minutes.</h2>
          </div>
          <ol className="how" style={{ padding: 0, margin: 0 }}>
            <li>
              <span className="step-n">1</span>
              <h3>Answer a few questions</h3>
              <p>Age, height, weight, goal, where you train, what you eat, and any pain or condition.</p>
            </li>
            <li>
              <span className="step-n">2</span>
              <h3>Get a plan that&apos;s safe for you</h3>
              <p>A weekly workout and Indian meal plan with risky exercises already replaced.</p>
            </li>
            <li>
              <span className="step-n">3</span>
              <h3>Train with your coach</h3>
              <p>Follow guided sessions, check form on camera, scan meals and ask questions any time.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="shell">
          <div className="cta-band">
            <div>
              <h2>Your first plan is free.</h2>
              <p>
                <ShieldCheck size={16} style={{ verticalAlign: "-3px", marginRight: 6 }} />
                Your health details stay on your phone unless you sign in to sync them.
              </p>
            </div>
            <Link className="btn btn-accent btn-lg" href="/plan">
              Build my plan
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
