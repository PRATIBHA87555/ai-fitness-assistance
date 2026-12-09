"use client";

import React, { useState } from "react";
import { Play } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { EXERCISE_NAMES, extractYoutubeId, YOUTUBE_LINKS } from "@/lib/fitness-engine";

const CATEGORIES: [string, RegExp | null][] = [
  ["All", null],
  ["Legs and glutes", /squat|lunge|bridge|step-up|leg press|hamstring|deadlift/i],
  ["Upper body", /push-up|dips|chest|raise|press|row|pulldown|fly|superman/i],
  ["Core", /plank|dead bug|bird dog|mountain/i],
  ["Posture", /wall angel|chin/i],
  ["Warm-up and cardio", /warm|cool|brisk/i]
];

export default function DemosPage() {
  const { canAccessExercise, openDemoModal, openUpgrade } = useApp();
  const [query, setQuery] = useState("");
  const [catIdx, setCatIdx] = useState(0);

  const filtered = EXERCISE_NAMES.filter(n => {
    const rule = CATEGORIES[catIdx]?.[1];
    const matchCat = !rule || rule.test(n);
    const matchQ = !query.trim() || n.toLowerCase().includes(query.trim().toLowerCase());
    return matchCat && matchQ;
  });

  return (
    <div className="wrap">
      <section className="pagehead fs-reveal">
        <span className="eyebrow">Video library</span>
        <h2>See it done right before you try it.</h2>
        <p className="lead">
          Every exercise has a demo, form cues, common mistakes, and a live camera posture check where available.
        </p>

        <input
          className="search"
          type="search"
          placeholder="Search an exercise, e.g. squat"
          aria-label="Search exercises"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />

        <div className="chips" role="group" aria-label="Category">
          {CATEGORIES.map(([label], i) => (
            <button key={label} type="button" className="chip" aria-pressed={i === catIdx} onClick={() => setCatIdx(i)}>
              {label}
            </button>
          ))}
        </div>

        <p className="lead" style={{ marginTop: 12, fontSize: "0.95rem" }}>
          {filtered.length ? `${filtered.length} exercise${filtered.length > 1 ? "s" : ""}` : "No exercise found. Try another keyword."}
        </p>
      </section>

      <div className="demos grid4 fs-reveal" id="demos" style={{ marginBottom: 48 }}>
        {filtered.map(n => {
          const ytId = extractYoutubeId(YOUTUBE_LINKS[n]);
          const thumb = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : undefined;
          const locked = !canAccessExercise(n);

          return (
            <button
              key={n}
              type="button"
              className={`card demo${locked ? " is-locked" : ""}`}
              onClick={() => {
                if (locked) openUpgrade("video", () => openDemoModal(n));
                else openDemoModal(n);
              }}
            >
              <div className="poster">
                {thumb && <img src={thumb} alt={n} loading="lazy" className="demo-thumb" />}
                {locked && <span className="fs-pro-lock-badge">PRO</span>}
                <span className="play">
                  <Play size={20} fill="currentColor" />
                </span>
              </div>
              <div className="meta">
                <h3>{n}</h3>
                <p>{locked ? "Pro Demo · Tap to preview" : "Video + camera"}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
