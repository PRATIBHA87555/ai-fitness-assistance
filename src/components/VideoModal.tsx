"use client";

import React, { useEffect, useRef } from "react";
import { useApp } from "@/context/AppContext";
import { exerciseSlug, exerciseTk, extractYoutubeId, YOUTUBE_LINKS } from "@/lib/fitness-engine";

const DEMO_CUES: Record<string, [string[], string]> = {
  sq: [["Feet shoulder-width apart", "Push hips back, then bend your knees", "Chest up, heels flat, push the floor away to stand"], "knees caving in, heels lifting, rounded back."],
  lu: [["Stand tall, step with control", "Lower until the front knee is near 90 degrees", "Knee over ankle, torso upright, push through the front heel"], "front knee drifting inward, leaning forward."],
  br: [["Lie on your back, knees bent", "Press through your heels and lift your hips", "Squeeze at the top for 2 seconds"], "arching the lower back, pushing through toes."],
  pl: [["Elbows under shoulders", "Body in one straight line", "Breathe steadily, do not hold your breath"], "hips sagging or piking, holding your breath."],
  pu: [["Hands under shoulders, body in a straight line", "Lower your chest, elbows about 45 degrees from the body", "Press back up without sagging your hips"], "hips sagging, elbows flaring wide."],
  an: [["Back and head against the wall", "Slide arms up and down slowly", "Keep your lower back touching the wall"], "lower back lifting off the wall, shrugging shoulders."],
  hi: [["Soft knees, feet hip-width apart", "Push hips back with a flat back", "Squeeze glutes to stand tall"], "rounding the back, squatting instead of hinging."],
  ro: [["Hinge forward with a flat back", "Pull the elbow toward your hip", "Squeeze the shoulder blade, lower slowly"], "rounding the back, jerking the weight."],
  rf: [["Hinge forward, soft elbows", "Open your arms out to the sides", "Squeeze the shoulder blades together"], "shrugging, using too much weight."],
  pr: [["Weights at chest level", "Press forward until arms are straight", "Lower slowly, do not lock your elbows"], "flared elbows, arching the back."],
  oh: [["Weights at shoulder height", "Press straight overhead, ribs down", "Lower slowly with control"], "arching the lower back, shrugging."],
  lt: [["Slight bend in the elbows", "Raise arms out to shoulder height", "Lower slowly, do not swing"], "swinging the body, shrugging."],
  la: [["Sit tall, grip slightly wider than shoulders", "Pull the bar to your upper chest", "Squeeze shoulder blades, return slowly"], "leaning far back, pulling behind the neck."],
  di: [["Hands on the chair edge, hips close to it", "Bend elbows to about 90 degrees", "Press up, keep shoulders down"], "hunched shoulders, hips drifting far from the chair."],
  de: [["Lie on your back, arms up, knees at 90 degrees", "Lower the opposite arm and leg slowly", "Keep your lower back pressed to the floor"], "arching the lower back, moving too fast."],
  bd: [["Hands under shoulders, knees under hips", "Extend the opposite arm and leg", "Hold 2 seconds, keep hips level"], "twisting the hips, arching the back."],
  su: [["Lie face down, arms forward", "Lift arms, chest and legs slightly", "Hold 2 seconds, keep your neck neutral"], "lifting too high, straining the neck."],
  mc: [["Start in a strong plank", "Drive knees toward your chest, one at a time", "Keep hips low and keep breathing"], "hips piking up, bouncing."],
  lp: [["Feet shoulder-width on the platform", "Lower until knees are about 90 degrees", "Press up without locking your knees"], "lifting hips off the seat, locking knees."],
  hc: [["Lie face down, legs straight", "Curl your heels toward your hips", "Lower slowly, keep hips down"], "lifting hips, rushing the rep."],
  ma: [["Stand tall, shoulders relaxed", "Lift your knees and swing your arms", "Keep a steady, comfortable pace"], "hunching, going too fast."],
  st: [["Stand tall and breathe slowly", "Reach or stretch gently, no bouncing", "Hold 20 to 30 seconds, breathe out as you ease deeper"], "bouncing, holding your breath."]
};

export default function VideoModal() {
  const { demoModalExercise, openDemoModal, openCoachModal } = useApp();
  const dlgRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dlgRef.current;
    if (!dlg) return;
    if (demoModalExercise && !dlg.open) dlg.showModal();
    else if (!demoModalExercise && dlg.open) dlg.close();
  }, [demoModalExercise]);

  if (!demoModalExercise) {
    return <dialog ref={dlgRef} id="demoDlg" />;
  }

  const tk = exerciseTk(demoModalExercise);
  const cues = DEMO_CUES[tk] || DEMO_CUES.st;
  const ytUrl = YOUTUBE_LINKS[demoModalExercise] || "";
  const ytId = extractYoutubeId(ytUrl);
  const isVertical = /shorts\//.test(ytUrl);

  return (
    <dialog
      ref={dlgRef}
      id="demoDlg"
      onClose={() => openDemoModal(null)}
      onClick={e => {
        if (e.target === dlgRef.current) openDemoModal(null);
      }}
    >
      <div className="aiH">
        <strong>{demoModalExercise}</strong>
        <button id="xX" type="button" aria-label="Close" onClick={() => openDemoModal(null)}>
          ×
        </button>
      </div>

      <div className={`vid${isVertical ? " vert" : ""}`} id="xV">
        {ytId ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&playsinline=1`}
            title={demoModalExercise}
            allow="accelerometer;autoplay;encrypted-media;picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        ) : (
          <video
            src={`/videos/${exerciseSlug(demoModalExercise)}.mp4`}
            autoPlay
            loop
            muted
            controls
            playsInline
          />
        )}
      </div>

      <p className="xm">Common mistakes: {cues[1]}</p>
      <ol>
        {cues[0].map((c, i) => (
          <li key={i}>{c}</li>
        ))}
      </ol>

      <div className="exb">
        <a
          className="camb"
          href={`https://www.youtube.com/results?search_query=${encodeURIComponent(demoModalExercise.replace(/\(.*?\)/g, "") + " exercise proper form")}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Watch on YouTube
        </a>
        <button
          type="button"
          className="camb"
          onClick={() => {
            const exName = demoModalExercise;
            openDemoModal(null);
            openCoachModal(exName);
          }}
        >
          Check Posture with Camera
        </button>
      </div>
    </dialog>
  );
}
