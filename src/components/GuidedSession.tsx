"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Pause, Play, PlayCircle, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { cuesFor, setsOf, timedSeconds } from "@/lib/exercise-cues";
import { estimateExerciseKcal } from "@/lib/fitness-engine";

type Phase = "ready" | "work" | "rest" | "done";

/**
 * Full-screen guided workout: walks through each exercise and set, runs timers for
 * timed moves and rest periods, speaks cues, keeps the screen awake, and marks
 * exercises done in the log as you finish them.
 */
export default function GuidedSession({
  title,
  exercises,
  onClose
}: {
  title: string;
  exercises: [string, string][];
  onClose: () => void;
}) {
  const { profile, hasExerciseToday, toggleExerciseDone, openDemoModal, openCoachModal, showToast } = useApp();
  const [phase, setPhase] = useState<Phase>("ready");
  const [exIdx, setExIdx] = useState(0);
  const [setIdx, setSetIdx] = useState(0);
  const [secs, setSecs] = useState(0);
  const [paused, setPaused] = useState(false);
  const [voice, setVoice] = useState(true);
  const [burned, setBurned] = useState(0);
  const [restKind, setRestKind] = useState<"set" | "next">("next");
  const wakeRef = useRef<any>(null);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  const restSec = profile.goal === "Build muscle" ? 75 : profile.goal === "Lose weight" ? 40 : 50;
  const [name, rx] = exercises[exIdx] || ["", ""];
  const timed = timedSeconds(rx);
  const sets = setsOf(rx);
  const cues = cuesFor(name)[0];

  const say = useCallback((text: string) => {
    if (!voiceRef.current || typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-IN";
    u.rate = 1;
    window.speechSynthesis.speak(u);
  }, []);

  // Keep the screen on during the session (supported on Android Chrome, iOS 16.4+).
  useEffect(() => {
    (async () => {
      try {
        wakeRef.current = await (navigator as any).wakeLock?.request("screen");
      } catch {}
    })();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      try {
        wakeRef.current?.release();
      } catch {}
      window.speechSynthesis?.cancel();
    };
  }, []);

  // Countdown for timed work and rest.
  useEffect(() => {
    if (paused || secs <= 0 || (phase !== "rest" && phase !== "work")) return;
    const t = setTimeout(() => setSecs(s => s - 1), 1000);
    if (secs === 4) say("3, 2, 1");
    return () => clearTimeout(t);
  }, [secs, paused, phase, say]);

  const finishExercise = useCallback(() => {
    if (!hasExerciseToday(name)) toggleExerciseDone(name, rx);
    setBurned(b => b + estimateExerciseKcal(name, rx, Number(profile.weight) || 70));
  }, [name, rx, hasExerciseToday, toggleExerciseDone, profile.weight]);

  const startExercise = useCallback(
    (i: number) => {
      const [n, r] = exercises[i];
      setExIdx(i);
      setSetIdx(0);
      setPhase("work");
      const t = timedSeconds(r);
      setSecs(t || 0);
      say(`${n}. ${r.replace(/x/i, "sets of").replace(/–/g, " to ")}`);
    },
    [exercises, say]
  );

  const advance = useCallback(() => {
    // Called when the user finishes a set (or a timed block ends).
    if (setIdx + 1 < sets) {
      setSetIdx(s => s + 1);
      setRestKind("set");
      setPhase("rest");
      setSecs(restSec);
      say(`Good. Rest ${restSec} seconds.`);
      return;
    }
    finishExercise();
    if (exIdx + 1 < exercises.length) {
      setRestKind("next");
      setPhase("rest");
      setSecs(Math.min(restSec, 45));
      const nextName = exercises[exIdx + 1][0];
      say(`Nice work. Next: ${nextName}.`);
    } else {
      setPhase("done");
      say("Workout complete. Well done!");
      showToast("Workout complete. Logged to your progress.", "✓", "good", 4000);
    }
  }, [setIdx, sets, restSec, exIdx, exercises, finishExercise, say, showToast]);

  // Auto-advance when a countdown hits zero.
  useEffect(() => {
    if (secs !== 0 || paused) return;
    if (phase === "rest") {
      if (restKind === "set") {
        setPhase("work");
        setSecs(timed || 0);
        say(`Set ${setIdx + 1}. Go.`);
      } else if (exIdx + 1 < exercises.length) {
        startExercise(exIdx + 1);
      }
    } else if (phase === "work" && timed) {
      advance();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secs]);

  const skipRest = () => setSecs(0);
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="session" role="dialog" aria-modal="true" aria-label="Guided workout">
      <div className="session-top">
        <div>
          <strong style={{ fontFamily: "var(--f-display)", fontSize: "1.1rem" }}>{title}</strong>
          <div style={{ opacity: 0.75, fontSize: "0.9rem" }}>
            {phase === "done" ? "Finished" : `Exercise ${exIdx + 1} of ${exercises.length}`}
          </div>
        </div>
        <div className="cluster" style={{ ["--gap" as any]: "4px" }}>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setVoice(v => !v)}
            aria-label={voice ? "Mute voice cues" : "Turn on voice cues"}
          >
            {voice ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="End workout">
            <X size={22} />
          </button>
        </div>
      </div>
      <div className="session-prog" aria-hidden="true">
        {exercises.map((_, i) => (
          <i key={i} className={i < exIdx || phase === "done" || (i === exIdx && hasExerciseToday(exercises[i][0])) ? "done" : ""} />
        ))}
      </div>

      <div className="session-main">
        {phase === "ready" && (
          <div className="stack" style={{ ["--gap" as any]: "16px", alignItems: "center" }}>
            <h2>Ready?</h2>
            <p style={{ opacity: 0.85, maxWidth: 420 }}>
              {exercises.length} exercises, about {Math.max(10, exercises.length * 4)} minutes. Rest timers start automatically. Stop
              if anything hurts.
            </p>
            <button type="button" className="btn btn-accent btn-lg" onClick={() => startExercise(0)}>
              <Play size={18} /> Start workout
            </button>
          </div>
        )}

        {phase === "work" && (
          <div className="stack" style={{ ["--gap" as any]: "14px", alignItems: "center" }}>
            <h2>{name}</h2>
            <div className="session-rx">{sets > 1 ? `Set ${setIdx + 1} of ${sets}` : rx}</div>
            {timed ? (
              <div className="session-timer" aria-live="polite">
                {mmss(secs)}
              </div>
            ) : (
              <div className="session-rx" style={{ color: "inherit", opacity: 0.9 }}>
                {rx.replace(/^\d+\s*[x×]\s*/i, "")} reps
              </div>
            )}
            <ul className="session-cues">
              {cues.map(c => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <div className="cluster" style={{ justifyContent: "center" }}>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => openDemoModal(name)}>
                <PlayCircle size={16} /> Demo
              </button>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => openCoachModal(name)}>
                <Camera size={16} /> Check form
              </button>
            </div>
          </div>
        )}

        {phase === "rest" && (
          <div className="stack" style={{ ["--gap" as any]: "10px", alignItems: "center" }}>
            <div style={{ opacity: 0.8, fontWeight: 600 }}>Rest</div>
            <div className="session-timer" aria-live="polite">
              {mmss(Math.max(0, secs))}
            </div>
            <div style={{ opacity: 0.85 }}>
              Up next:{" "}
              <strong>
                {restKind === "set" ? `${name}, set ${setIdx + 1}` : exercises[exIdx + 1]?.[0] || "Finish"}
              </strong>
            </div>
          </div>
        )}

        {phase === "done" && (
          <div className="stack" style={{ ["--gap" as any]: "14px", alignItems: "center" }}>
            <h2>Done. Shabaash!</h2>
            <div className="session-timer">{burned}</div>
            <div style={{ opacity: 0.85 }}>kcal burned (estimate). Drink a glass of water.</div>
            <button type="button" className="btn btn-accent btn-lg" onClick={onClose}>
              Finish
            </button>
          </div>
        )}
      </div>

      {(phase === "work" || phase === "rest") && (
        <div className="session-bottom">
          {phase === "work" ? (
            <>
              {timed ? (
                <button type="button" className="btn btn-quiet btn-lg" onClick={() => setPaused(p => !p)}>
                  {paused ? <Play size={18} /> : <Pause size={18} />} {paused ? "Resume" : "Pause"}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-quiet btn-lg"
                  onClick={() => (exIdx + 1 < exercises.length ? startExercise(exIdx + 1) : advance())}
                >
                  <SkipForward size={18} /> Skip
                </button>
              )}
              <button type="button" className="btn btn-accent btn-lg" onClick={advance}>
                {setIdx + 1 < sets ? "Set done" : "Exercise done"}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-quiet btn-lg" onClick={() => setSecs(s => s + 15)}>
                +15 s
              </button>
              <button type="button" className="btn btn-accent btn-lg" onClick={skipRest}>
                Skip rest
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
