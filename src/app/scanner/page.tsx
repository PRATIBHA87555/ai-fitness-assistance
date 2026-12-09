"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, ImagePlus, Lightbulb, MessageCircle, Minus, Plus, RotateCcw, Trash2, Video, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { MealAnalysisResult } from "@/lib/food-estimator";
import { Meter, Ring } from "@/components/ui";
import { dayKey, mealTotals } from "@/lib/stats";

const SLOTS = ["Breakfast", "Lunch", "Snack", "Dinner"];

const COND_OPTIONS: [string, string][] = [
  ["type1_diabetes", "Type 1 diabetes"],
  ["type2_diabetes", "Type 2 diabetes"],
  ["bp", "High BP"],
  ["thyroid", "Thyroid"],
  ["fat_loss", "Losing weight"],
  ["muscle_gain", "Building muscle"]
];

const QUICK_EXAMPLES = [
  { label: "2 roti, dal, rice", text: "2 whole wheat chapati, 1 katori yellow dal tadka, 1 bowl steamed white rice, cucumber salad" },
  { label: "Paneer bhurji, 2 roti", text: "100g paneer bhurji with 2 multigrain roti and 1 cup curd" },
  { label: "Poha and chai", text: "1 plate poha with peanuts and 1 cup milk tea with 1 tsp sugar" },
  { label: "2 samosa, sweet chai", text: "2 fried samosa with sweet imli chutney and 1 cup sweet milk masala chai" }
];

const FREE_SCANS_PER_DAY = 2;

function slotForNow() {
  const h = new Date().getHours();
  return h < 11 ? "Breakfast" : h < 16 ? "Lunch" : h < 19 ? "Snack" : "Dinner";
}

function compressImage(src: CanvasImageSource, w0: number, h0: number, maxW = 900) {
  const scale = Math.min(1, maxW / w0);
  const c = document.createElement("canvas");
  c.width = Math.round(w0 * scale);
  c.height = Math.round(h0 * scale);
  c.getContext("2d")?.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("not-image"));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve(compressImage(img, img.naturalWidth, img.naturalHeight));
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("bad-image"));
    };
    img.src = url;
  });
}

const scaleMeal = (r: MealAnalysisResult, k: number): MealAnalysisResult => {
  if (k === 1) return r;
  const n = (v: number, d = 1) => +(Number(v || 0) * k).toFixed(d);
  return {
    ...r,
    items: r.items.map(it => ({ ...it, kcal: Math.round(it.kcal * k), protein_g: n(it.protein_g), carbs_g: n(it.carbs_g), fat_g: n(it.fat_g), portion: `${it.portion} ×${k}` })),
    totals: { kcal: Math.round(r.totals.kcal * k), protein_g: n(r.totals.protein_g), carbs_g: n(r.totals.carbs_g), fat_g: n(r.totals.fat_g), fiber_g: n(r.totals.fiber_g) }
  };
};

export default function ScannerPage() {
  const { profile, savedPlan, mealLogs, todayStr, logScannedMeal, removeMealToday, isPro, authToken, openUpgrade, showToast, askCoach } = useApp();

  const [mealSlot, setMealSlot] = useState(slotForNow);
  const [selectedConds, setSelectedConds] = useState<string[]>([]);
  const [imgData, setImgData] = useState("");
  const [mealNote, setMealNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [drag, setDrag] = useState(false);
  const [result, setResult] = useState<MealAnalysisResult | null>(null);
  const [portion, setPortion] = useState(1);
  const [logged, setLogged] = useState(false);
  const [manualPresets, setManualPresets] = useState<{ label: string; text: string }[] | null>(null);
  const [notice, setNotice] = useState("");
  const [scansUsedToday, setScansUsedToday] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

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
  }, [profile.cond, profile.goal]);

  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem("fs_scan_usage") || "{}");
      setScansUsedToday(u.date === todayStr ? Number(u.count || 0) : 0);
    } catch {}
  }, [todayStr]);

  const stopCam = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setCamOn(false);
  }, []);

  useEffect(() => stopCam, [stopCam]);

  useEffect(() => {
    if (camOn && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current;
  }, [camOn]);

  const targetKcal = Number(savedPlan?.kcal || 2000);
  const targetPro = Number(savedPlan?.pro || 80);
  const todayMeals = mealLogs[todayStr] || [];
  const totals = mealTotals(todayMeals);
  const scansLeft = Math.max(0, FREE_SCANS_PER_DAY - scansUsedToday);

  const week = useMemo(() => {
    const out: { key: string; label: string; kcal: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = dayKey(d);
      out.push({ key, label: d.toLocaleDateString("en-IN", { weekday: "narrow" }), kcal: mealTotals(mealLogs[key] || []).kcal });
    }
    return out;
  }, [mealLogs]);
  const weekMax = Math.max(targetKcal, ...week.map(w => w.kcal));
  const daysLogged = week.filter(w => w.kcal > 0).length;

  const shown = result ? scaleMeal(result, portion) : null;

  async function startCam() {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("This browser can't open the camera. Upload a photo instead.", "!", "warn");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false
      });
      streamRef.current = stream;
      setImgData("");
      setCamOn(true);
    } catch {
      showToast("Camera access was blocked. Allow it in your browser settings, or upload a photo.", "!", "warn");
    }
  }

  async function takeFile(file?: File | null) {
    if (!file) return;
    try {
      const data = await fileToDataUrl(file);
      stopCam();
      setImgData(data);
      setManualPresets(null);
      setNotice("");
      setResult(null);
    } catch {
      showToast("That file isn't a photo we can read. Try a JPG or PNG.", "!", "warn");
    }
  }

  function snap() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const data = compressImage(v, v.videoWidth, v.videoHeight);
    stopCam();
    setImgData(data);
    runAnalysis(undefined, data);
  }

  async function runAnalysis(overrideText?: string, overrideImg?: string) {
    const textToSend = (overrideText !== undefined ? overrideText : mealNote).trim();
    const imgToSend = overrideImg !== undefined ? overrideImg : imgData;
    if (!imgToSend && !textToSend) {
      showToast("Add a photo or describe your meal first.", "!", "warn");
      return;
    }
    if (!isPro && scansUsedToday >= FREE_SCANS_PER_DAY) {
      openUpgrade("ai");
      return;
    }

    setLoading(true);
    setNotice("");
    setManualPresets(null);
    setResult(null);
    setPortion(1);
    setLogged(false);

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
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setNotice(j.error || "We couldn't read that. Try a clearer, closer photo, or type what's on the plate.");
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
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch {
      setNotice("You seem to be offline. Type what's on the plate and try again when you're connected.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setImgData("");
    setMealNote("");
    setResult(null);
    setPortion(1);
    setLogged(false);
    setNotice("");
    setManualPresets(null);
  }

  const vClass = shown?.verdict === "great" ? "good" : shown?.verdict === "caution" ? "bad" : "warn";
  const vLabel = shown?.verdict === "great" ? "Good choice" : shown?.verdict === "caution" ? "Go easy" : "Fine in moderation";

  return (
    <div className="shell page">
      <div className="ph-row">
        <div className="ph">
          <h1>Food scan</h1>
          <p className="lead">Photograph your plate or type what you ate. You&apos;ll get calories, protein and carbs, plus a note on what to watch for your health.</p>
        </div>
        <span className={`pill ${isPro ? "pill-leaf" : scansLeft ? "" : "pill-sindoor"}`}>
          {isPro ? "Unlimited scans" : `${scansLeft} of ${FREE_SCANS_PER_DAY} free scans left today`}
        </span>
      </div>

      <div className="scan-layout">
        <div className="stack" style={{ ["--gap" as any]: "20px" }}>
          <div className="panel">
            <div className="stack" style={{ ["--gap" as any]: "18px" }}>
              <div>
                <div className="lbl" id="slot-l">
                  Meal
                </div>
                <div className="seg" role="group" aria-labelledby="slot-l">
                  {SLOTS.map(s => (
                    <button key={s} type="button" aria-pressed={mealSlot === s} onClick={() => setMealSlot(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {camOn ? (
                <div className="photo-frame">
                  <video ref={videoRef} playsInline muted autoPlay aria-label="Camera preview" />
                  <div className="pf-acts">
                    <button type="button" onClick={stopCam}>
                      <X size={16} /> Close
                    </button>
                  </div>
                  <button type="button" className="cam-shutter" aria-label="Take photo and analyse" onClick={snap} />
                </div>
              ) : imgData ? (
                <div className={`photo-frame${loading ? " scanning" : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imgData} alt="Your meal" />
                  {!loading && (
                    <div className="pf-acts">
                      <button type="button" onClick={startCam}>
                        <RotateCcw size={15} /> Retake
                      </button>
                      <button type="button" onClick={reset} aria-label="Remove photo">
                        <X size={16} />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className={`dropzone${drag ? " drag" : ""}`}
                  onDragOver={e => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={e => {
                    e.preventDefault();
                    setDrag(false);
                    takeFile(e.dataTransfer.files?.[0]);
                  }}
                >
                  <div className="stack" style={{ ["--gap" as any]: "12px", alignItems: "center" }}>
                    <span className="dz-ico">
                      <Camera size={28} />
                    </span>
                    <div>
                      <b>Take a photo from above, plate filling the frame</b>
                      <p className="small muted">Or drop an image here</p>
                    </div>
                    <div className="cluster" style={{ justifyContent: "center" }}>
                      <button type="button" className="btn" onClick={startCam}>
                        <Video size={17} /> Open camera
                      </button>
                      <label className="btn btn-quiet">
                        <ImagePlus size={17} /> Upload
                        <input type="file" accept="image/*" hidden onChange={e => takeFile(e.target.files?.[0])} />
                      </label>
                    </div>
                  </div>
                </div>
              )}

              <form
                onSubmit={e => {
                  e.preventDefault();
                  runAnalysis();
                }}
              >
                <label className="lbl" htmlFor="meal-note">
                  {imgData ? "Add a note (optional)" : "Or describe the meal"}
                </label>
                <div className="input-group">
                  <input
                    id="meal-note"
                    className="input"
                    type="text"
                    placeholder="e.g. 2 roti, 1 katori rajma, salad"
                    value={mealNote}
                    onChange={e => setMealNote(e.target.value)}
                  />
                  <button type="submit" className="btn btn-accent" disabled={loading || (!imgData && !mealNote.trim())}>
                    {loading ? <span className="spin" aria-hidden="true" /> : null}
                    {loading ? "Checking" : "Analyse"}
                  </button>
                </div>
              </form>

              {!imgData && !result && (
                <div className="cluster">
                  <span className="small muted">Try:</span>
                  {QUICK_EXAMPLES.map(p => (
                    <button
                      key={p.label}
                      type="button"
                      className="opt opt-sm"
                      onClick={() => {
                        setMealNote(p.text);
                        runAnalysis(p.text, "");
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}

              <details>
                <summary className="small" style={{ cursor: "pointer", fontWeight: 600 }}>
                  Health checks ({selectedConds.length ? selectedConds.length + " on" : "none"})
                </summary>
                <div className="opts" style={{ marginTop: 10 }}>
                  {COND_OPTIONS.map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      className="opt opt-sm"
                      aria-pressed={selectedConds.includes(k)}
                      onClick={() => setSelectedConds(prev => (prev.includes(k) ? prev.filter(x => x !== k) : [...prev, k]))}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </details>
            </div>
          </div>

          {notice && (
            <div className="callout callout-warn" role="alert">
              <AlertTriangle size={20} />
              <div>{notice}</div>
            </div>
          )}

          {manualPresets && (
            <div className="panel">
              <h3>Which is closest to your plate?</h3>
              <p className="small muted" style={{ margin: "4px 0 12px" }}>
                The photo reader is busy right now. Pick a match, or type what you ate above.
              </p>
              <div className="opts">
                {manualPresets.map(p => (
                  <button
                    key={p.label}
                    type="button"
                    className="opt"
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

          {shown && !loading && (
            <div ref={resultRef} className="panel stack" style={{ ["--gap" as any]: "18px", scrollMarginTop: 90 }}>
              <div className={`verdict ${vClass}`}>
                <span className="v-label">{vLabel}</span>
                <h2 style={{ fontSize: "1.4rem" }}>{shown.mealTitle}</h2>
                <p className="small">{shown.verdictTitle}</p>
              </div>

              <div className="macro-strip">
                <div className="macro k">
                  <b className="num">{shown.totals.kcal}</b>
                  <span>kcal</span>
                </div>
                <div className="macro">
                  <b className="num">{shown.totals.protein_g}g</b>
                  <span>protein</span>
                </div>
                <div className="macro">
                  <b className="num">{shown.totals.carbs_g}g</b>
                  <span>carbs</span>
                </div>
                <div className="macro">
                  <b className="num">{shown.totals.fat_g}g</b>
                  <span>fat</span>
                </div>
              </div>

              <div className="list">
                {shown.items.map((it, idx) => (
                  <div key={idx} className="li">
                    <div className="li-main">
                      <div className="li-title">
                        {it.name} {it.isJunk && <span className="pill pill-sindoor">Fried or processed</span>}
                      </div>
                      <div className="li-sub">
                        {it.portion}. {it.gi === "high" ? "Raises blood sugar fast." : it.gi === "low" ? "Slow on blood sugar." : ""}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <b className="tnum">{it.kcal} kcal</b>
                      <div className="xs muted tnum">
                        {it.protein_g}g protein, {it.carbs_g}g carbs
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {shown.goalFeedback && <p>{shown.goalFeedback}</p>}

              {(shown.diseaseAlerts || []).map((a, idx) => (
                <div key={idx} className={`callout ${a.level === "bad" ? "callout-stop" : a.level === "good" ? "callout-good" : "callout-warn"}`}>
                  {a.level === "good" ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
                  <div>
                    <strong>{a.condition}.</strong> {a.advice}
                  </div>
                </div>
              ))}

              {shown.smartUpgrade && (
                <div className="callout callout-info">
                  <Lightbulb size={20} />
                  <div>
                    <strong>Easy swap.</strong> {shown.smartUpgrade}
                  </div>
                </div>
              )}

              <div className="spread" style={{ flexWrap: "wrap", gap: 14 }}>
                <div className="portion" aria-label="Portion size">
                  <span className="small muted">Portion</span>
                  <button type="button" aria-label="Smaller portion" disabled={portion <= 0.5} onClick={() => setPortion(p => Math.max(0.5, +(p - 0.25).toFixed(2)))}>
                    <Minus size={16} />
                  </button>
                  <output aria-live="polite">×{portion}</output>
                  <button type="button" aria-label="Bigger portion" disabled={portion >= 3} onClick={() => setPortion(p => Math.min(3, +(p + 0.25).toFixed(2)))}>
                    <Plus size={16} />
                  </button>
                </div>
                <div className="cluster">
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() =>
                      askCoach(
                        `I just had ${shown.mealTitle} for ${mealSlot.toLowerCase()} (${shown.totals.kcal} kcal, ${shown.totals.protein_g} g protein). How does it fit my goal, and what should my next meal be?`
                      )
                    }
                  >
                    <MessageCircle size={17} /> Ask coach
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={logged}
                    onClick={() => {
                      logScannedMeal({ ...shown, mealSlot });
                      setLogged(true);
                    }}
                  >
                    {logged ? (
                      <>
                        <CheckCircle2 size={17} /> Logged
                      </>
                    ) : (
                      `Log as ${mealSlot.toLowerCase()}`
                    )}
                  </button>
                </div>
              </div>

              <p className="xs faint">
                Estimates are approximate{shown.source ? ` (${shown.source === "AI vision" ? "AI photo reading" : "food database"})` : ""}. With diabetes, check your
                sugar and follow your doctor&apos;s insulin or carb plan. FitSaathi never suggests insulin doses.
              </p>
            </div>
          )}
        </div>

        <aside className="stack" style={{ ["--gap" as any]: "20px" }}>
          <div className="panel">
            <div className="panel-head">
              <h3>Today</h3>
              <span className="small muted tnum">Target {targetKcal} kcal</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 18, alignItems: "center" }}>
              <Ring value={totals.kcal / targetKcal} size={104} stroke={10} color={totals.kcal > targetKcal ? "var(--sindoor)" : "var(--neel)"} label={`${totals.kcal} of ${targetKcal} kcal`}>
                <div>
                  <b className="num" style={{ fontSize: "1.35rem" }}>
                    {totals.kcal}
                  </b>
                  <div className="xs muted">kcal</div>
                </div>
              </Ring>
              <div className="stack" style={{ ["--gap" as any]: "10px" }}>
                <div>
                  <div className="spread small">
                    <span>Protein</span>
                    <span className="tnum">
                      {Math.round(totals.pro)} / {targetPro} g
                    </span>
                  </div>
                  <Meter value={totals.pro / targetPro} tone="leaf" label="Protein" />
                </div>
                <div>
                  <div className="spread small">
                    <span>Carbs</span>
                    <span className="tnum">{Math.round(totals.carbs)} g</span>
                  </div>
                  <div className="spread small">
                    <span>Fat</span>
                    <span className="tnum">{Math.round(totals.fat)} g</span>
                  </div>
                </div>
              </div>
            </div>
            <p className="small" style={{ marginTop: 14 }}>
              {totals.kcal > targetKcal
                ? `${totals.kcal - targetKcal} kcal over today. A walk after dinner helps.`
                : totals.kcal
                  ? `${targetKcal - totals.kcal} kcal and ${Math.max(0, targetPro - Math.round(totals.pro))} g protein left for today.`
                  : "Nothing logged yet today."}
            </p>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h3>Logged today</h3>
              <span className="small muted">{todayMeals.length} {todayMeals.length === 1 ? "meal" : "meals"}</span>
            </div>
            {todayMeals.length ? (
              <div className="list">
                {todayMeals.map((m, idx) => (
                  <div key={(m.loggedAt || 0) + "-" + idx} className="li">
                    <div className="li-main">
                      <div className="li-title">{m.mealTitle}</div>
                      <div className="li-sub tnum">
                        {m.mealSlot || "Meal"}, {m.totals?.kcal || 0} kcal, {m.totals?.protein_g || 0} g protein
                      </div>
                    </div>
                    <button type="button" className="icon-btn" aria-label={`Remove ${m.mealTitle}`} onClick={() => removeMealToday(idx)}>
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="small muted">Meals you log show up here and on your Today page.</p>
            )}
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Last 7 days</h3>
                <p>{daysLogged ? `${daysLogged} of 7 days logged` : "Log meals to see your week"}</p>
              </div>
            </div>
            <div className="bars" style={{ height: 120 }} role="img" aria-label={`Calories eaten over the last 7 days: ${week.map(w => `${w.kcal}`).join(", ")}`}>
              {week.map((w, i) => (
                <div key={w.key} className={`bar${i === 6 ? " today" : w.kcal ? " on" : ""}`} title={`${w.kcal} kcal`}>
                  <i style={{ height: `${Math.max(3, (w.kcal / weekMax) * 100)}%`, background: w.kcal > targetKcal ? "var(--sindoor)" : undefined }} />
                  <span>{w.label}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
