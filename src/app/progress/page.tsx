"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Droplets, Flame, Scale } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Meter, Ring, Sparkline } from "@/components/ui";
import { dayKcal, dayKey, mealTotals, streakDays, weekDates } from "@/lib/stats";

const DOW = ["M", "T", "W", "T", "F", "S", "S"];

export default function ProgressPage() {
  const { dailyLogs, savedPlan, mealLogs, waterLogs, weightLogs, logWeight, todayWaterMl, waterTargetMl, addWater, profile, showToast } = useApp();
  const [w, setW] = useState("");

  const now = new Date();
  const todayKey = dayKey(now);
  const wk = weekDates(now);
  const kc = wk.map(k => dayKcal(dailyLogs, k));
  const doneDays = kc.filter(x => x > 0).length;
  const goalDays = savedPlan?.wk?.length || 3;
  const streak = streakDays(dailyLogs, now);
  const maxBar = Math.max(...kc, 1);
  const weekBurn = kc.reduce((a, b) => a + b, 0);
  const camReps = wk.reduce((acc: number, k) => acc + Object.values(dailyLogs[k]?.r || {}).reduce((a: number, b: number) => a + Number(b || 0), 0), 0);

  // 5-week heatmap ending this week (Mon-first).
  const heat = useMemo(() => {
    const mon = new Date(now);
    mon.setDate(now.getDate() - ((now.getDay() + 6) % 7) - 28);
    return [...Array(35)].map((_, i) => {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      const key = dayKey(d);
      const n = Object.keys(dailyLogs[key]?.x || {}).length;
      return { key, n, future: key > todayKey, today: key === todayKey, label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dailyLogs, todayKey]);
  const activeDays35 = heat.filter(h => h.n > 0).length;

  const weights = useMemo(
    () =>
      Object.entries(weightLogs)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .slice(-12)
        .map(([k, v]) => [new Date(k + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }), v] as [string, number]),
    [weightLogs]
  );
  const firstW = weights[0]?.[1];
  const lastW = weights[weights.length - 1]?.[1];
  const delta = weights.length > 1 ? +(lastW - firstW).toFixed(1) : null;
  const goalW = savedPlan?.ws ? (Number(profile.weight) > savedPlan.ws.hi ? savedPlan.ws.hi : Number(profile.weight) < savedPlan.ws.lo ? savedPlan.ws.lo : undefined) : undefined;

  const waterWeek = wk.map(k => waterLogs[k] || 0);
  const waterDaysHit = waterWeek.filter(v => v >= waterTargetMl).length;

  const mealWeek = wk.map(k => mealTotals(mealLogs[k] || []));
  const mealDays = mealWeek.filter(m => m.kcal > 0);
  const avgKcal = mealDays.length ? Math.round(mealDays.reduce((a, m) => a + m.kcal, 0) / mealDays.length) : 0;
  const avgPro = mealDays.length ? Math.round(mealDays.reduce((a, m) => a + m.pro, 0) / mealDays.length) : 0;

  const hasAny = Object.keys(dailyLogs).length > 0 || weights.length > 0 || Object.keys(mealLogs).length > 0;

  return (
    <div className="shell page">
      <div className="ph-row">
        <div className="ph">
          <h1>Progress</h1>
          <p className="lead">Workouts, food, water and weight in one place. Small, steady weeks add up.</p>
        </div>
        {streak > 0 && (
          <span className="pill pill-genda" style={{ fontSize: "0.95rem", padding: "6px 14px" }}>
            <Flame size={16} /> {streak}-day streak
          </span>
        )}
      </div>

      {!hasAny && (
        <div className="empty" style={{ marginBottom: 20 }}>
          <b>Nothing tracked yet.</b>
          <span>Tick off an exercise, log a meal or add a glass of water and your charts start filling in.</span>
          <div>
            <Link href={savedPlan ? "/today" : "/plan"} className="btn">
              {savedPlan ? "Go to today" : "Build my plan"}
            </Link>
          </div>
        </div>
      )}

      <div className="prog-grid">
        <section className="panel span-5" aria-labelledby="wk-goal">
          <div className="panel-head">
            <div>
              <h3 id="wk-goal">This week</h3>
              <p>
                {doneDays >= goalDays ? "Weekly goal met. Well done." : `${goalDays - doneDays} more workout day${goalDays - doneDays === 1 ? "" : "s"} to hit your goal.`}
              </p>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 22, alignItems: "center" }}>
            <Ring value={doneDays / goalDays} size={128} stroke={12} color="var(--neel)" label={`${doneDays} of ${goalDays} workout days`}>
              <div>
                <b className="num" style={{ fontSize: "1.8rem" }}>
                  {doneDays}/{goalDays}
                </b>
                <div className="xs muted">days</div>
              </div>
            </Ring>
            <dl className="kv">
              <dt>Burned</dt>
              <dd className="tnum">{weekBurn} kcal</dd>
              <dt>Streak</dt>
              <dd className="tnum">
                {streak} day{streak === 1 ? "" : "s"}
              </dd>
              <dt>Camera reps</dt>
              <dd className="tnum">{camReps}</dd>
            </dl>
          </div>
        </section>

        <section className="panel span-7" aria-labelledby="burn-h">
          <div className="panel-head">
            <div>
              <h3 id="burn-h">Calories burned</h3>
              <p>Estimated from the exercises you ticked off.</p>
            </div>
          </div>
          <div className="bars" role="img" aria-label={`Calories burned Monday to Sunday: ${kc.join(", ")}`}>
            {wk.map((k, i) => (
              <div key={k} className={`bar${k === todayKey ? " today" : kc[i] ? " on" : ""}`} title={`${kc[i]} kcal`}>
                {kc[i] > 0 && <span className="tnum" style={{ fontSize: "0.75rem" }}>{kc[i]}</span>}
                <i style={{ height: `${Math.max(3, (kc[i] / maxBar) * 82)}%` }} />
                <span>{DOW[i]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel span-5" aria-labelledby="heat-h">
          <div className="panel-head">
            <div>
              <h3 id="heat-h">Last 5 weeks</h3>
              <p>
                Active on {activeDays35} of {heat.filter(h => !h.future).length} days
              </p>
            </div>
          </div>
          <div className="heat-labels" aria-hidden="true">
            {DOW.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="heat" role="img" aria-label={`Workout calendar: active on ${activeDays35} days in the last five weeks`}>
            {heat.map(h => (
              <i
                key={h.key}
                title={h.future ? "" : `${h.label}: ${h.n ? `${h.n} exercise${h.n > 1 ? "s" : ""}` : "rest"}`}
                className={[h.future ? "future" : h.n >= 5 ? "l3" : h.n >= 3 ? "l2" : h.n >= 1 ? "l1" : "", h.today ? "today" : ""].join(" ")}
              />
            ))}
          </div>
        </section>

        <section className="panel span-7" aria-labelledby="wt-h">
          <div className="panel-head">
            <div>
              <h3 id="wt-h">Weight</h3>
              <p>
                {weights.length > 1
                  ? `${delta! > 0 ? "Up" : delta! < 0 ? "Down" : "No change"}${delta ? ` ${Math.abs(delta)} kg` : ""} since ${weights[0][0]}${goalW ? `. Healthy range starts at ${goalW} kg.` : ""}`
                  : savedPlan
                    ? `Healthy range for you: ${savedPlan.ws.lo} to ${savedPlan.ws.hi} kg`
                    : "Weigh in once a week, same time of day."}
              </p>
            </div>
            <Scale size={20} className="faint" />
          </div>
          {weights.length > 1 ? (
            <Sparkline points={weights} goal={goalW != null && lastW != null && Math.abs(goalW - lastW) <= 4 ? goalW : undefined} unit="kg" />
          ) : (
            <p className="small muted" style={{ margin: "8px 0 16px" }}>
              Log two weigh-ins to see your trend line.
            </p>
          )}
          <form
            className="input-group"
            style={{ marginTop: 14 }}
            onSubmit={e => {
              e.preventDefault();
              const v = Number(w);
              if (!(v >= 20 && v <= 300)) {
                showToast("Enter a weight between 20 and 300 kg.", "!", "warn");
                return;
              }
              logWeight(v);
              setW("");
            }}
          >
            <div className="with-unit" style={{ flex: 1 }}>
              <input className="input" type="number" inputMode="decimal" step="0.1" placeholder={lastW ? String(lastW) : "Today's weight"} value={w} onChange={e => setW(e.target.value)} aria-label="Today's weight in kg" />
              <span className="u">kg</span>
            </div>
            <button type="submit" className="btn">
              Log weight
            </button>
          </form>
        </section>

        <section className="panel span-6" aria-labelledby="water-h">
          <div className="panel-head">
            <div>
              <h3 id="water-h">Water</h3>
              <p>
                Target reached on {waterDaysHit} of 7 days this week
              </p>
            </div>
            <Droplets size={20} className="faint" />
          </div>
          <div className="stack" style={{ ["--gap" as any]: "10px" }}>
            <div className="spread small">
              <span>Today</span>
              <span className="tnum">
                {(todayWaterMl / 1000).toFixed(2)} / {(waterTargetMl / 1000).toFixed(1)} L
              </span>
            </div>
            <Meter value={todayWaterMl / waterTargetMl} tone="leaf" label="Water today" />
            <div className="bars" style={{ height: 80, marginTop: 6 }} role="img" aria-label="Water this week">
              {wk.map((k, i) => (
                <div key={k} className={`bar${k === todayKey ? " today" : waterWeek[i] ? " on" : ""}`} title={`${waterWeek[i]} ml`}>
                  <i style={{ height: `${Math.max(4, Math.min(100, (waterWeek[i] / waterTargetMl) * 80))}%`, background: waterWeek[i] >= waterTargetMl ? "var(--leaf)" : undefined }} />
                  <span>{DOW[i]}</span>
                </div>
              ))}
            </div>
            <div className="cluster">
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => addWater(250)}>
                + Glass
              </button>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => addWater(500)}>
                + Bottle
              </button>
            </div>
          </div>
        </section>

        <section className="panel span-6" aria-labelledby="food-h">
          <div className="panel-head">
            <div>
              <h3 id="food-h">Food this week</h3>
              <p>{mealDays.length ? `Averages over ${mealDays.length} logged day${mealDays.length > 1 ? "s" : ""}` : "Scan or type meals to see averages"}</p>
            </div>
            <Link href="/scanner" className="link small">
              Log a meal
            </Link>
          </div>
          <div className="metric-row" style={{ border: 0, padding: 0 }}>
            <div className="metric">
              <span className="num">{avgKcal || "–"}</span>
              <span className="cap">kcal a day{savedPlan ? ` (target ${savedPlan.kcal})` : ""}</span>
            </div>
            <div className="metric">
              <span className="num">
                {avgPro || "–"}
                {avgPro ? <span className="unit">g</span> : null}
              </span>
              <span className="cap">protein a day{savedPlan ? ` (target ${savedPlan.pro} g)` : ""}</span>
            </div>
          </div>
          {savedPlan && avgPro > 0 && avgPro < savedPlan.pro * 0.8 && (
            <p className="small" style={{ marginTop: 12 }}>
              Protein is running low. Add a katori of dal, curd, paneer, eggs or a handful of roasted chana.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
