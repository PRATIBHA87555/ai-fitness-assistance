"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Video, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { MealAnalysisResult } from "@/lib/food-estimator";

const COND_OPTIONS: [string, string][] = [
  ["type1_diabetes", "Type 1 Diabetes"],
  ["type2_diabetes", "Type 2 Diabetes"],
  ["bp", "High BP"],
  ["thyroid", "Thyroid"],
  ["fat_loss", "Fat Loss (Excess Cal Check)"],
  ["muscle_gain", "Muscle Gain (Protein Check)"]
];

const QUICK_EXAMPLES = [
  { label: "2 Roti + Dal + Rice", text: "2 whole wheat chapati, 1 katori yellow dal tadka, 1 bowl steamed white rice, cucumber salad" },
  { label: "Paneer Bhurji + 2 Roti", text: "100g paneer bhurji with 2 multigrain roti and 1 cup curd" },
  { label: "2 Samosa + Sweet Chai", text: "2 fried samosa with sweet imli chutney and 1 cup sweet milk masala chai" }
];

function compressFile(file: File, maxW = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        ctx?.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function ScannerPage() {
  const {
    profile,
    savedPlan,
    mealLogs,
    todayStr,
    logScannedMeal,
    removeMealToday,
    isPro,
    authToken,
    openUpgrade,
    showToast
  } = useApp();

  const [mealSlot, setMealSlot] = useState("Lunch");
  const [selectedConds, setSelectedConds] = useState<string[]>([]);
  const [imgData, setImgData] = useState("");
  const [mealNote, setMealNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [liveCamOpen, setLiveCamOpen] = useState(false);
  const [result, setResult] = useState<MealAnalysisResult | null>(null);
  const [manualPresets, setManualPresets] = useState<{ label: string; text: string }[] | null>(null);
  const [notice, setNotice] = useState("");
  const [scansUsedToday, setScansUsedToday] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const FREE_SCANS_PER_DAY = 2;

  useEffect(() => {
    const initial = new Set<string>();
    if (Array.isArray(profile.cond)) {
      if (profile.cond.includes("diabetes")) initial.add("type2_diabetes");
      if (profile.cond.includes("bp")) initial.add("bp");
      if (profile.cond.includes("thyroid")) initial.add("thyroid");
    }
    if (profile.goal === "Lose weight") initial.add("fat_loss");
    if (profile.goal === "Build muscle") initial.add("muscle_gain");
    setSelectedConds([...initial]);
  }, [profile]);

  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem("fs_scan_usage") || "{}");
      setScansUsedToday(u.date === todayStr ? Number(u.count || 0) : 0);
    } catch {}
  }, [todayStr]);

  useEffect(() => {
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, []);

  const targetKcal = Number(savedPlan?.kcal || 2000);
  const targetPro = Number(savedPlan?.pro || 80);
  const todayMeals = mealLogs[todayStr] || [];

  const totals = todayMeals.reduce(
    (acc, m) => ({
      kcal: acc.kcal + Number(m.totals?.kcal || 0),
      pro: acc.pro + Number(m.totals?.protein_g || 0),
      carbs: acc.carbs + Number(m.totals?.carbs_g || 0)
    }),
    { kcal: 0, pro: 0, carbs: 0 }
  );

  const remKcal = Math.max(0, targetKcal - totals.kcal);
  const remPro = Math.max(0, targetPro - Math.round(totals.pro));
  const kcalPct = Math.min(100, Math.round((totals.kcal / targetKcal) * 100));
  const proPct = Math.min(100, Math.round((totals.pro / targetPro) * 100));
  const overKcal = totals.kcal > targetKcal;
  const scansLeft = Math.max(0, FREE_SCANS_PER_DAY - scansUsedToday);

  const toggleCond = (k: string) => {
    setSelectedConds(prev => (prev.includes(k) ? prev.filter(x => x !== k) : [...prev, k]));
  };

  const stopCam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setLiveCamOpen(false);
  };

  async function startLiveCam() {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("Use Take Photo or Upload Gallery on this device.", "!", "warn");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      streamRef.current = stream;
      setLiveCamOpen(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 60);
    } catch {
      showToast("Camera permission denied. Allow access or upload a photo.", "!", "warn");
    }
  }

  async function onFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressFile(file);
      setImgData(compressed);
      setManualPresets(null);
      setNotice("");
    } catch {
      showToast("Could not load that image. Try another photo.", "!", "warn");
    }
  }

  async function runAnalysis(overrideText?: string, overrideImg?: string) {
    const textToSend = (overrideText !== undefined ? overrideText : mealNote).trim();
    const imgToSend = overrideImg !== undefined ? overrideImg : imgData;

    if (!imgToSend && !textToSend) {
      showToast("Take a photo or describe your meal first.", "!", "warn");
      return;
    }
    if (!isPro && scansUsedToday >= FREE_SCANS_PER_DAY) {
      openUpgrade("ai");
      return;
    }

    setLoading(true);
    setNotice("");
    setManualPresets(null);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (authToken) headers.Authorization = "Bearer " + authToken;
      const r = await fetch("/api/analyze-food", {
        method: "POST",
        headers,
        body: JSON.stringify({
          imageBase64: imgToSend,
          mealText: textToSend,
          mealSlot,
          conditions: selectedConds,
          profile: {
            goal: profile.goal || "Stay fit",
            targetKcal,
            targetPro,
            consumedTodayKcal: totals.kcal,
            consumedTodayPro: Math.round(totals.pro)
          }
        })
      });
      const j = await r.json();

      if (!r.ok) {
        setNotice(j.error || "Please snap a clearer photo of food or type what is on your plate.");
        return;
      }

      if (j.needsManualPick && Array.isArray(j.presets)) {
        setManualPresets(j.presets);
        return;
      }

      if (!isPro) {
        const nextCount = scansUsedToday + 1;
        setScansUsedToday(nextCount);
        try {
          localStorage.setItem("fs_scan_usage", JSON.stringify({ date: todayStr, count: nextCount }));
        } catch {}
      }

      setResult(j);
    } catch {
      setNotice("Connection paused while analyzing. Type what's on your plate above for an instant breakdown.");
    } finally {
      setLoading(false);
    }
  }

  function snapLiveCam() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const scale = Math.min(1, 800 / v.videoWidth);
    const c = document.createElement("canvas");
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL("image/jpeg", 0.78);
    setImgData(dataUrl);
    stopCam();
    runAnalysis(undefined, dataUrl);
  }

  const vClass = result?.verdict === "great" ? "good" : result?.verdict === "caution" ? "bad" : "warn";

  return (
    <div className="wrap">
      <section style={{ padding: "28px 0 64px" }}>
        <div className="fs-scan-wrap fs-reveal">
          <div className="fs-scan-header">
            <span className="eyebrow">AI Vision Nutrition &amp; Clinical Guide</span>
            <h2>Snap Your Meal. Know Your Calories, Protein &amp; Safety.</h2>
            <p className="lead">
              Take a photo of your plate or describe your meal. FitSaathi estimates portions, compares daily macros, and flags high-GI, sodium, or junk-food risks safely.
            </p>
          </div>

          <div className="card fs-budget-bar">
            <div className="fs-budget-grid">
              <div>
                <small>TODAY&apos;S CALORIES</small>
                <div className={`fs-budget-num${overKcal ? " over" : ""}`}>
                  <b>{totals.kcal}</b> / {targetKcal} kcal
                </div>
                <div className="fs-water-bar-track">
                  <div className="fs-water-bar-fill" style={{ width: `${kcalPct}%`, background: overKcal ? "var(--bad)" : "var(--brand)" }} />
                </div>
                <small>{overKcal ? `${totals.kcal - targetKcal} kcal over daily target` : `${remKcal} kcal remaining today`}</small>
              </div>

              <div>
                <small>TODAY&apos;S PROTEIN</small>
                <div className="fs-budget-num">
                  <b>{Math.round(totals.pro)}g</b> / {targetPro}g
                </div>
                <div className="fs-water-bar-track">
                  <div className="fs-water-bar-fill" style={{ width: `${proPct}%`, background: "var(--good)" }} />
                </div>
                <small>{remPro > 0 ? `${remPro}g protein still needed today` : "Daily protein target met"}</small>
              </div>

              <div>
                <small>CARBS LOGGED TODAY</small>
                <div className="fs-budget-num">
                  <b>{Math.round(totals.carbs)}g</b>
                </div>
                <small>Supports Diabetes carbohydrate tracking</small>
              </div>
            </div>
          </div>

          <div className="card fs-scan-card">
            <div className="fs-scan-controls">
              <div>
                <label className="fs-scan-lbl">1. Select Meal Time</label>
                <div className="chips fs-slot-chips" style={{ marginTop: 6 }}>
                  {["Breakfast", "Lunch", "Snack", "Dinner"].map(s => (
                    <button key={s} type="button" className={`chip${mealSlot === s ? " active" : ""}`} onClick={() => setMealSlot(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="fs-scan-lbl">2. Health &amp; Disease Focus (for personalized alerts)</label>
                <div className="chips fs-cond-chips" style={{ marginTop: 6 }}>
                  {COND_OPTIONS.map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      className={`chip${selectedConds.includes(k) ? " active" : ""}`}
                      onClick={() => toggleCond(k)}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="fs-scan-lbl">3. Capture Food Photo or Describe Plate</label>
                <div className="fs-cam-actions">
                  <button type="button" className="btn fs-cam-btn" onClick={startLiveCam}>
                    <Video size={16} /> Live Camera
                  </button>
                  <label className="btn ghost fs-cam-btn">
                    <Camera size={16} /> Take Photo
                    <input type="file" accept="image/*" capture="environment" hidden onChange={onFilePicked} />
                  </label>
                  <label className="btn ghost fs-cam-btn">
                    <ImagePlus size={16} /> Upload Gallery
                    <input type="file" accept="image/*" hidden onChange={onFilePicked} />
                  </label>
                </div>

                {liveCamOpen && (
                  <div className="fs-webcam-box" style={{ marginTop: 12 }}>
                    <video ref={videoRef} playsInline muted autoPlay />
                    <div className="fs-webcam-btns">
                      <button type="button" className="btn" onClick={snapLiveCam}>
                        Capture &amp; Analyze
                      </button>
                      <button type="button" className="btn ghost" onClick={stopCam}>
                        Close Camera
                      </button>
                    </div>
                  </div>
                )}

                {imgData && (
                  <div className="fs-photo-preview" style={{ marginTop: 12 }}>
                    <img src={imgData} alt="Selected meal" />
                    <button type="button" className="fs-modal-close" aria-label="Remove photo" onClick={() => setImgData("")}>
                      <X size={16} />
                    </button>
                  </div>
                )}

                <form
                  className="fs-food-desc-row"
                  onSubmit={e => {
                    e.preventDefault();
                    runAnalysis();
                  }}
                >
                  <input
                    type="text"
                    className="search"
                    placeholder="Optional note or type food (e.g. 2 roti, 1 bowl dal, paneer)"
                    value={mealNote}
                    onChange={e => setMealNote(e.target.value)}
                  />
                  <button type="submit" className="btn" disabled={loading}>
                    {loading ? "Analyzing..." : "Analyze Meal"}
                  </button>
                </form>

                <div className="fs-quick-presets">
                  <small>Try instant examples:</small>
                  {QUICK_EXAMPLES.map(p => (
                    <button
                      key={p.label}
                      type="button"
                      className="chip fs-preset-meal"
                      onClick={() => {
                        setMealNote(p.text);
                        runAnalysis(p.text);
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="fs-scan-quota">
              <span className="tag">{isPro ? "Pro · Unlimited AI Food Scans" : `Free: ${scansLeft}/${FREE_SCANS_PER_DAY} AI scans left today`}</span>
            </div>

            {loading && (
              <div className="note" style={{ marginTop: 16 }}>
                Identifying portions, calories, protein, carbs &amp; disease safety...
              </div>
            )}

            {notice && (
              <div className="note" style={{ marginTop: 16 }}>
                {notice}
              </div>
            )}

            {manualPresets && (
              <div className="note" style={{ marginTop: 16 }}>
                <strong>Quick Plate Confirmation</strong>
                <p style={{ margin: "4px 0 8px", fontSize: "0.9rem" }}>
                  Tap the closest match below or type what is in your photo above for an instant calorie &amp; safety breakdown:
                </p>
                <div className="fs-fallback-presets">
                  {manualPresets.map(p => (
                    <button
                      key={p.label}
                      type="button"
                      className="btn ghost"
                      onClick={() => {
                        setMealNote(p.text);
                        runAnalysis(p.text, "");
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {result && !loading && (
              <div className="fs-scan-result-box">
                <div className={`fs-scan-verdict ${vClass}`}>
                  <div>
                    <small>{mealSlot.toUpperCase()} ANALYSIS</small>
                    <h4>
                      {result.mealTitle} — {result.verdictTitle}
                    </h4>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => logScannedMeal({ ...result, mealSlot })}
                  >
                    Log Meal
                  </button>
                </div>

                <div className="fs-food-macros" style={{ marginTop: 14 }}>
                  <div className="fs-macro-chip">
                    <b>{result.totals?.kcal || 0}</b>
                    <span>Calories</span>
                  </div>
                  <div className="fs-macro-chip pro">
                    <b>{result.totals?.protein_g || 0}g</b>
                    <span>Protein</span>
                  </div>
                  <div className="fs-macro-chip">
                    <b>{result.totals?.carbs_g || 0}g</b>
                    <span>Carbs</span>
                  </div>
                  <div className="fs-macro-chip">
                    <b>{result.totals?.fat_g || 0}g</b>
                    <span>Fats</span>
                  </div>
                </div>

                <div className="fs-scan-items-list">
                  {(result.items || []).map((it, idx) => (
                    <div key={idx} className="fs-scan-item">
                      <div>
                        <strong>{it.name}</strong>{" "}
                        {it.isJunk && <span className="fs-junk-tag">JUNK / FRIED</span>}
                        <small>
                          {it.portion} · GI: <b>{it.gi || "medium"}</b>
                        </small>
                      </div>
                      <div className="fs-scan-item-nums">
                        <b>{it.kcal} kcal</b>
                        <small>
                          {it.protein_g}g P · {it.carbs_g}g C · {it.fat_g}g F
                        </small>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="note" style={{ marginTop: 12 }}>
                  <strong>Goal &amp; Remaining Budget:</strong>
                  <br />
                  {result.goalFeedback}
                </div>

                {(result.diseaseAlerts || []).map((a, idx) => (
                  <div key={idx} className={`hcard ${a.level === "bad" ? "emergency" : a.level === "good" ? "consult" : ""}`} style={{ margin: "8px 0" }}>
                    <b>{a.condition}</b>
                    <p>{a.advice}</p>
                  </div>
                ))}

                {result.smartUpgrade && (
                  <div className="note" style={{ background: "color-mix(in srgb,var(--good) 12%,var(--card))" }}>
                    <strong>Smart Kitchen Swap:</strong> {result.smartUpgrade}
                  </div>
                )}

                <small style={{ display: "block", color: "var(--muted)", marginTop: 10 }}>
                  Disclaimer: Nutrition estimates are approximate. For Type 1 / Type 2 Diabetes, verify carb counts and follow your doctor&apos;s prescribed insulin dosing protocol.
                </small>
              </div>
            )}
          </div>

          {todayMeals.length > 0 && (
            <div className="card" style={{ marginTop: 24 }}>
              <h3>Today&apos;s Logged Meals ({todayMeals.length})</h3>
              {todayMeals.map((m, idx) => (
                <div key={idx} className="row">
                  <div>
                    <strong>
                      {m.mealSlot || "Meal"}: {m.mealTitle}
                    </strong>
                    <br />
                    <small style={{ color: "var(--muted)" }}>
                      {m.totals?.kcal || 0} kcal · {m.totals?.protein_g || 0}g protein · {m.totals?.carbs_g || 0}g carbs
                    </small>
                  </div>
                  <button type="button" className="camb" style={{ color: "var(--bad)", borderColor: "var(--line)" }} onClick={() => removeMealToday(idx)}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
