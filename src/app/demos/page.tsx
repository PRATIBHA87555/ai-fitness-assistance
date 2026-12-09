"use client";

import React, { useState } from "react";
import { Lock, Play, Search } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { EXERCISE_NAMES, extractYoutubeId, YOUTUBE_LINKS } from "@/lib/fitness-engine";
import { todaysWorkout } from "@/lib/stats";

const CATEGORIES: [string, RegExp | null][] = [
  ["All", null],
  ["Legs and glutes", /squat|lunge|bridge|step-up|leg press|hamstring|deadlift|calf/i],
  ["Upper body", /push-up|dips|chest|raise|press|row|pulldown|fly|superman|curl/i],
  ["Core", /plank|dead bug|bird dog|mountain|crunch/i],
  ["Posture", /wall angel|chin|cat|stretch/i],
  ["Warm-up and cardio", /warm|cool|brisk|jack|march/i]
];

export default function DemosPage() {
  const { canAccessExercise, openDemoModal, openUpgrade, savedPlan } = useApp();
  const [query, setQuery] = useState("");
  const [catIdx, setCatIdx] = useState(0);
  const [mine, setMine] = useState(false);

  const planNames = new Set((savedPlan?.wk || []).flatMap(d => d.x.map(([n]) => n)));
  const todayNames = new Set(todaysWorkout(savedPlan)?.day?.x.map(([n]) => n) || []);

  const filtered = EXERCISE_NAMES.filter(n => {
    const rule = CATEGORIES[catIdx]?.[1];
    if (rule && !rule.test(n)) return false;
    if (mine && !planNames.has(n)) return false;
    const q = query.trim().toLowerCase();
    return !q || n.toLowerCase().includes(q);
  });

  return (
    <div className="shell page">
      <div className="ph">
        <h1>Exercise videos</h1>
        <p className="lead">Watch it done right, read the form cues, then check yourself with the camera.</p>
      </div>

      <div className="stack" style={{ ["--gap" as any]: "14px", marginBottom: 24 }}>
        <div className="with-unit" style={{ maxWidth: 420 }}>
          <input className="input" type="search" placeholder="Search, e.g. squat" aria-label="Search exercises" value={query} onChange={e => setQuery(e.target.value)} />
          <span className="u">
            <Search size={17} />
          </span>
        </div>
        <div className="cat-scroller" role="group" aria-label="Category">
          {savedPlan && (
            <button type="button" className="opt opt-sm" aria-pressed={mine} onClick={() => setMine(m => !m)}>
              In my plan
            </button>
          )}
          {CATEGORIES.map(([label], i) => (
            <button key={label} type="button" className="opt opt-sm" aria-pressed={i === catIdx} onClick={() => setCatIdx(i)}>
              {label}
            </button>
          ))}
        </div>
        <p className="small muted" aria-live="polite">
          {filtered.length ? `${filtered.length} exercise${filtered.length > 1 ? "s" : ""}` : "No exercise matches. Try another word."}
        </p>
      </div>

      <div className="vgrid">
        {filtered.map(n => {
          const ytId = extractYoutubeId(YOUTUBE_LINKS[n]);
          const thumb = ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : undefined;
          const locked = !canAccessExercise(n);
          return (
            <button
              key={n}
              type="button"
              className="vcard"
              onClick={() => (locked ? openUpgrade("video", () => openDemoModal(n)) : openDemoModal(n))}
              aria-label={`${n}${locked ? ", Pro" : ""}. Play demo`}
            >
              <div className="vthumb">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {thumb && <img src={thumb} alt="" loading="lazy" />}
                {locked && (
                  <span className="vlock pill pill-solid">
                    <Lock size={12} /> Pro
                  </span>
                )}
                <span className="vplay" aria-hidden="true">
                  <Play size={18} fill="currentColor" />
                </span>
              </div>
              <div>
                <div className="vtitle">{n}</div>
                <div className="vsub">{todayNames.has(n) ? "In today's workout" : planNames.has(n) ? "In your plan" : locked ? "Pro demo" : "Free demo"}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
