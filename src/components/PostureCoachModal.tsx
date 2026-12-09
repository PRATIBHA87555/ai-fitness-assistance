"use client";

import React, { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Volume2, VolumeX, X } from "lucide-react";
import { useApp } from "@/context/AppContext";

const CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/";
const OK_MSG = "Good rep.";

const ang = (a: any, b: any, c: any) => {
  const d = Math.abs((Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x)) * 180 / Math.PI);
  return d > 180 ? 360 - d : d;
};
const lean = (s: any, h: any) => Math.atan2(Math.abs(s.x - h.x), Math.abs(h.y - s.y)) * 180 / Math.PI;

const HI_MAP: Record<string, string> = {
  "Go lower.": "और नीचे जाइए।",
  "Go a little lower.": "थोड़ा और नीचे।",
  "Chest up, back straighter.": "सीना ऊपर, पीठ सीधी रखिए।",
  "Chest up.": "सीना ऊपर।",
  "Go lower, front knee near 90 degrees.": "और नीचे, आगे का घुटना नब्बे डिग्री पर।",
  "Keep your torso upright.": "ऊपर का शरीर सीधा रखिए।",
  "Lower your chest more.": "सीना और नीचे लाइए।",
  "Keep hips in line with shoulders and heels.": "कूल्हे, कंधे और एड़ी एक सीध में रखिए।",
  "Squeeze your glutes and lift hips a bit higher.": "कूल्हे कसिए और थोड़ा और ऊपर उठाइए।",
  "Push hips back more, keep back flat.": "कूल्हे पीछे ले जाइए, पीठ सीधी रखिए।",
  "Bend your knee a bit more.": "घुटना थोड़ा और मोड़िए।",
  "Bend your elbow more for a full rep.": "पूरे रेप के लिए कोहनी और मोड़िए।",
  "Raise your arms higher.": "हाथ और ऊपर उठाइए।",
  "Lift your hips": "कूल्हे ऊपर उठाइए",
  "Lower your hips": "कूल्हे नीचे कीजिए",
  "Camera is on. Get ready.": "कैमरा चालू है। तैयार हो जाइए।",
  [OK_MSG]: "बहुत बढ़िया रेप।"
};

/** Speak "Rep 3. Go lower." in the chosen language. */
function localise(text: string, hi: boolean) {
  if (!hi) return text;
  const m = text.match(/^Rep (\d+)\. (.*)$/);
  if (m) return `रेप ${m[1]}. ${HI_MAP[m[2]] || m[2]}`;
  const s = text.match(/^(\d+) seconds$/);
  if (s) return `${s[1]} सेकंड`;
  return HI_MAP[text] || text;
}

const MODES: Record<string, any> = {
  squat: { n: "Squat", lb: ["reps", "knee angle", "back lean", "avg score"], need: "hka", v: (P: any) => ang(P.h, P.k, P.a), a: (P: any) => lean(P.s, P.h), lo: 110, hi: 160, chk: (mn: number, _mx: number, ax: number) => mn > 120 ? ["Go lower.", 35] : mn > 100 ? ["Go a little lower.", 15] : ax > 60 ? ["Chest up, back straighter.", 40] : ax > 45 ? ["Chest up.", 25] : [OK_MSG, 0] },
  lunge: { n: "Lunge / step-up", lb: ["reps", "front knee", "torso lean", "avg score"], need: "hka", v: (P: any, Q: any) => Math.min(ang(P.h, P.k, P.a), Q ? ang(Q.h, Q.k, Q.a) : 999), a: (P: any) => lean(P.s, P.h), lo: 115, hi: 160, chk: (mn: number, _mx: number, ax: number) => mn > 115 ? ["Go lower, front knee near 90 degrees.", 25] : ax > 30 ? ["Keep your torso upright.", 25] : [OK_MSG, 0] },
  pushup: { n: "Push-up", lb: ["reps", "elbow angle", "hip sag/pike", "avg score"], need: "sewha", v: (P: any) => ang(P.s, P.e, P.w), a: (P: any) => Math.abs(180 - ang(P.s, P.h, P.a)), lo: 110, hi: 150, chk: (mn: number, _mx: number, ax: number) => mn > 100 ? ["Lower your chest more.", 30] : ax > 25 ? ["Keep hips in line with shoulders and heels.", 30] : [OK_MSG, 0] },
  bridge: { n: "Glute bridge", lb: ["reps", "hip angle", "", "avg score"], need: "shk", v: (P: any) => ang(P.s, P.h, P.k), a: () => 0, lo: 145, hi: 165, chk: (_mn: number, mx: number) => mx < 172 ? ["Squeeze your glutes and lift hips a bit higher.", 15] : [OK_MSG, 0] },
  plank: { n: "Plank", lb: ["hold (sec)", "body line", "", ""], need: "sha", hold: 1 },
  posture: { n: "Posture check", lb: ["view", "head forward", "shoulder tilt", "score"], need: "", stat: 1 },
  hinge: { n: "Hip hinge", lb: ["reps", "hip angle", "", "avg score"], need: "shk", v: (P: any) => ang(P.s, P.h, P.k), a: () => 0, lo: 140, hi: 165, chk: (mn: number) => mn > 125 ? ["Push hips back more, keep back flat.", 20] : [OK_MSG, 0] },
  knee: { n: "Leg exercise", lb: ["reps", "knee angle", "", "avg score"], need: "hka", v: (P: any) => ang(P.h, P.k, P.a), a: () => 0, lo: 130, hi: 160, chk: (mn: number) => mn > 110 ? ["Bend your knee a bit more.", 15] : [OK_MSG, 0] },
  elbow: { n: "Pull / dip", lb: ["reps", "elbow angle", "", "avg score"], need: "sew", v: (P: any) => ang(P.s, P.e, P.w), a: () => 0, lo: 120, hi: 155, chk: (mn: number) => mn > 105 ? ["Bend your elbow more for a full rep.", 20] : [OK_MSG, 0] },
  raise: { n: "Arm raise / press", lb: ["reps", "arm lift", "", "avg score"], need: "seh", v: (P: any) => 180 - ang(P.e, P.s, P.h), a: () => 0, lo: 110, hi: 150, chk: (mn: number) => mn > 95 ? ["Raise your arms higher.", 20] : [OK_MSG, 0] },
  free: { n: "Exercise", lb: ["mode", "", "", ""], need: "", free: 1 }
};

function kindOf(n: string) {
  return /mountain|dead bug|bird dog|superman|chest press|rear-delt|fly/i.test(n) ? "free"
    : /squat/i.test(n) ? "squat"
    : /lunge|step-up/i.test(n) ? "lunge"
    : /push-up/i.test(n) ? "pushup"
    : /bridge/i.test(n) ? "bridge"
    : /plank/i.test(n) ? "plank"
    : /wall angel|posture|chin/i.test(n) ? "posture"
    : /deadlift|hinge/i.test(n) ? "hinge"
    : /leg press|hamstring/i.test(n) ? "knee"
    : /row|pulldown|dip/i.test(n) ? "elbow"
    : /lateral|shoulder press|overhead/i.test(n) ? "raise"
    : "free";
}

function loadPoseScript() {
  return new Promise<void>((resolve, reject) => {
    if ((window as any).Pose) return resolve();
    const s = document.createElement("script");
    s.src = CDN + "pose.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load the pose model. Check your internet."));
    document.head.appendChild(s);
  });
}

export default function PostureCoachModal() {
  const { coachModalExercise, openCoachModal, recordCamUse, camRemaining, openUpgrade, logCameraSession } = useApp();
  const [loading, setLoading] = useState(true);
  const dlgRef = useRef<HTMLDialogElement>(null);
  const vidRef = useRef<HTMLVideoElement>(null);
  const canRef = useRef<HTMLCanvasElement>(null);

  const [voiceOn, setVoiceOn] = useState(true);
  const [vLang, setVLang] = useState<"en" | "hi">("en");
  const [fitScreen, setFitScreen] = useState(false);
  const [stats, setStats] = useState<[string | number, string | number, string | number, string | number]>(["-", "-", "-", "-"]);
  const [tip, setTip] = useState("Place your phone or laptop 2 metres away so your whole body is visible.");
  const [tipTone, setTipTone] = useState<"" | "good" | "warn" | "bad">("");

  const stateRef = useRef<any>({ reps: 0, ph: "ext", mn: 0, mx: 0, ax: 0, sc: [], sec: 0, t: 0, said: 0, done: false });
  const voiceRef = useRef({ voiceOn: true, vLang: "en", last: 0 });
  voiceRef.current.voiceOn = voiceOn;
  voiceRef.current.vLang = vLang;

  useEffect(() => {
    const dlg = dlgRef.current;
    if (!dlg) return;

    if (!coachModalExercise) {
      if (dlg.open) dlg.close();
      return;
    }

    // Check the quota now, but only count a use once the camera really starts.
    if (camRemaining <= 0) {
      openCoachModal(null);
      openUpgrade("camera");
      return;
    }
    setLoading(true);

    const k = kindOf(coachModalExercise);
    const cfg = MODES[k];
    stateRef.current = { reps: 0, ph: "ext", mn: 0, mx: 0, ax: 0, sc: [], sec: 0, t: 0, said: 0, done: false };
    setStats(["-", "-", "-", "-"]);
    setTip(
      cfg.stat
        ? "Face the camera for shoulders, or stand side-on for head position."
        : "Place your phone or laptop 2 metres away. Stand or lie side-on so your whole body is visible."
    );
    setTipTone("");
    if (!dlg.open) dlg.showModal();

    let active = true;
    let stream: MediaStream | null = null;
    let pose: any = null;

    const say = (text: string, force = false) => {
      if (!voiceRef.current.voiceOn || typeof window === "undefined" || !window.speechSynthesis) return;
      if (!force && Date.now() - voiceRef.current.last < 3000) return;
      voiceRef.current.last = Date.now();
      window.speechSynthesis.cancel();
      const isHi = voiceRef.current.vLang === "hi";
      const u = new SpeechSynthesisUtterance(localise(text, isHi));
      u.lang = isHi ? "hi-IN" : "en-IN";
      window.speechSynthesis.speak(u);
    };

    const stopStream = () => {
      active = false;
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
        stream = null;
      }
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      // Free the WASM pose graph; without this every open leaked a model instance.
      try {
        pose?.close?.();
      } catch {}
      pose = null;
      const st = stateRef.current;
      if (!st.done && !cfg.stat && !cfg.free) {
        st.done = true;
        const n = cfg.hold ? Math.round(st.sec) : st.reps;
        if (n >= 1 && coachModalExercise) {
          logCameraSession(coachModalExercise, `1 x ${n}${cfg.hold ? " sec" : ""}`, cfg.hold ? 0 : n);
        }
      }
    };

    async function startCamera() {
      try {
        await loadPoseScript();
        if (!active) return;
        const PoseCtor = (window as any).Pose;
        pose = new PoseCtor({ locateFile: (f: string) => CDN + f });
        pose.setOptions({ modelComplexity: 1, smoothLandmarks: true, minDetectionConfidence: 0.6, minTrackingConfidence: 0.6 });
        pose.onResults((res: any) => {
          const v = vidRef.current;
          const c = canRef.current;
          if (!v || !c || !v.videoWidth) return;
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          const ctx = c.getContext("2d");
          if (!ctx) return;
          ctx.clearRect(0, 0, c.width, c.height);

          const L = res.poseLandmarks;
          if (!L) {
            setTip("Step back so your whole body is visible.");
            setTipTone("warn");
            return;
          }

          const vi = (i: number) => L[i].visibility;
          const rt = vi(24) + vi(26) + vi(28) > vi(23) + vi(25) + vi(27);
          const M: any = { s: rt ? 12 : 11, e: rt ? 14 : 13, w: rt ? 16 : 15, h: rt ? 24 : 23, k: rt ? 26 : 25, a: rt ? 28 : 27 };
          const O: any = { s: rt ? 11 : 12, h: rt ? 23 : 24, k: rt ? 25 : 26, a: rt ? 27 : 28 };
          const P: any = {};
          const Q: any = {};
          for (const key in M) P[key] = L[M[key]];
          for (const key in O) Q[key] = L[O[key]];

          if (!cfg.stat && [...cfg.need].some((key: string) => vi(M[key]) < 0.5)) {
            setTip("Stand side-on, a bit further away so all joints are visible.");
            setTipTone("warn");
            return;
          }

          let pts = [P.s, P.h, P.k, P.a];
          let isBad = false;
          const st = stateRef.current;

          if (cfg.stat) {
            const wide = Math.abs(L[11].x - L[12].x) > 0.12;
            let sc = 100;
            let msg = "";
            if (wide) {
              const t = Math.abs(Math.atan2(L[11].y - L[12].y, L[11].x - L[12].x) * 180 / Math.PI);
              const d = t > 90 ? 180 - t : t;
              sc -= d > 4 ? Math.min(40, d * 4) : 0;
              msg = d > 4 ? "One shoulder is higher. Relax and level them." : "Shoulders look level.";
              setStats(["front", "-", `${d.toFixed(1)}°`, Math.round(sc)]);
            } else {
              const ear = L[rt ? 8 : 7];
              const fh = Math.abs(ear.x - P.s.x) / Math.max(0.01, Math.abs(P.s.y - P.h.y));
              const ln = lean(P.s, P.h);
              sc -= (fh > 0.25 ? Math.min(40, (fh - 0.25) * 150) : 0) + (ln > 8 ? 15 : 0);
              msg = fh > 0.25 ? "Head is forward. Tuck your chin and stand tall." : ln > 8 ? "You are leaning. Stand tall." : "Nice neutral posture.";
              setStats(["side", `${Math.round(fh * 100)}%`, "-", Math.round(sc)]);
            }
            const tone = sc >= 85 ? "good" : sc >= 65 ? "warn" : "bad";
            isBad = tone === "bad";
            setTip(msg);
            setTipTone(tone);
            pts = [L[rt ? 8 : 7], P.s, P.h, P.a];
          } else if (cfg.free) {
            setTip("Camera is on. Perform the movement with controlled form.");
            setTipTone("good");
            setStats(["live", "", "", ""]);
          } else if (cfg.hold) {
            const l = ang(P.s, P.h, P.a);
            const ok = l >= 165;
            const now = performance.now();
            if (ok && st.t) st.sec += (now - st.t) / 1000;
            st.t = ok ? now : 0;
            const w = Math.floor(st.sec);
            if (ok && w && w % 10 === 0 && w !== st.said) {
              st.said = w;
              say(`${w} seconds`, true);
            }
            if (ok) {
              setTip("Perfect straight line. Keep breathing.");
              setTipTone("good");
            } else {
              const t = (P.h.x - P.s.x) / (P.a.x - P.s.x || 0.01);
              const sag = P.h.y > P.s.y + t * (P.a.y - P.s.y);
              isBad = true;
              setTip(sag ? "Hips sagging. Squeeze core and glutes." : "Hips too high. Lower in line.");
              setTipTone("bad");
              say(sag ? "Lift your hips" : "Lower your hips");
            }
            setStats([st.sec.toFixed(0), `${Math.round(l)}°`, "", ""]);
          } else {
            const v1 = cfg.v(P, Q);
            const a1 = cfg.a(P);
            if (st.ph === "ext") {
              if (v1 < cfg.lo) {
                st.ph = "flex";
                st.mn = st.mx = v1;
                st.ax = a1;
              }
            } else {
              st.mn = Math.min(st.mn, v1);
              st.mx = Math.max(st.mx, v1);
              st.ax = Math.max(st.ax, a1);
              if (v1 > cfg.hi) {
                st.ph = "ext";
                st.reps++;
                const [m, p] = cfg.chk(st.mn, st.mx, st.ax);
                const sc = 100 - p;
                st.sc.push(sc);
                const tone = sc >= 85 ? "good" : sc >= 65 ? "warn" : "bad";
                isBad = tone === "bad";
                setTip(`Rep ${st.reps}: ${m} Score ${sc}`);
                setTipTone(tone);
                say(`Rep ${st.reps}. ${m}`, true);
              }
            }
            const avg = st.sc.length ? Math.round(st.sc.reduce((a: number, b: number) => a + b, 0) / st.sc.length) : "-";
            setStats([st.reps, `${Math.round(v1)}°`, cfg.lb[2] ? `${Math.round(a1)}°` : "", avg]);
          }

          ctx.lineWidth = 6;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.strokeStyle = isBad ? "#ff6b76" : "#3ccb8a";
          ctx.beginPath();
          pts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x * c.width, pt.y * c.height);
            else ctx.lineTo(pt.x * c.width, pt.y * c.height);
          });
          ctx.stroke();
        });

        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        if (!active || !vidRef.current) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        vidRef.current.srcObject = stream;
        await vidRef.current.play();
        recordCamUse();
        setLoading(false);
        say("Camera is on. Get ready.", true);

        const loop = async () => {
          if (!active) return;
          const v = vidRef.current;
          if (v && v.readyState > 1 && v.videoWidth > 0 && pose) {
            try {
              await pose.send({ image: v });
            } catch {}
          }
          requestAnimationFrame(loop);
        };
        loop();
      } catch (e: any) {
        setTip(
          e?.name === "NotAllowedError"
            ? "Camera permission denied. Allow access in your browser and try again."
            : e?.message || "Camera could not start."
        );
        setTipTone("bad");
        setLoading(false);
      }
    }

    startCamera();
    return stopStream;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coachModalExercise]);

  const k = coachModalExercise ? kindOf(coachModalExercise) : "free";
  const cfg = MODES[k];
  const close = () => openCoachModal(null);
  const showRep = coachModalExercise && !cfg.stat && !cfg.free;

  return (
    <dialog
      ref={dlgRef}
      className="dlg dlg-wide"
      aria-labelledby="cam-h"
      onClose={close}
      onClick={e => {
        if (e.target === dlgRef.current) close();
      }}
    >
      {coachModalExercise && (
        <>
          <div className="dlg-head">
            <div>
              <h2 id="cam-h">{coachModalExercise}</h2>
              <p>{cfg.stat ? "Posture check" : cfg.free ? "Camera on for self-check" : cfg.hold ? "Hold timer with body-line check" : "Rep counter with form feedback"}</p>
            </div>
            <button type="button" className="icon-btn" aria-label="Close camera" onClick={close}>
              <X size={20} />
            </button>
          </div>
          <div className="dlg-body">
            <div className={`cam-stage${fitScreen ? " fit" : ""}`}>
              <video ref={vidRef} playsInline muted aria-label="Your camera" />
              <canvas ref={canRef} aria-hidden="true" />
              {loading && (
                <div className="cam-loading">
                  <div className="stack" style={{ ["--gap" as any]: "10px", alignItems: "center" }}>
                    <span className="spin" aria-hidden="true" />
                    <span>Starting camera and pose model…</span>
                  </div>
                </div>
              )}
              {showRep && !loading && (
                <div className="cam-rep" aria-live="polite">
                  {stats[0]}
                  <small>{cfg.hold ? "seconds" : "reps"}</small>
                </div>
              )}
              <div className={`cam-hud ${tipTone}`} role="status" aria-live="polite">
                <span className="hud-dot" />
                <span>{tip}</span>
              </div>
            </div>

            <div className="cam-stats">
              {[1, 2, 3, 0].map(idx =>
                cfg.lb[idx] && !(showRep && idx === 0) ? (
                  <div key={idx}>
                    <b>{stats[idx]}</b>
                    <span>{cfg.lb[idx]}</span>
                  </div>
                ) : null
              )}
            </div>

            <div className="spread" style={{ marginTop: 14, flexWrap: "wrap", gap: 10 }}>
              <div className="cluster">
                <button type="button" className="btn btn-quiet btn-sm" aria-pressed={voiceOn} onClick={() => setVoiceOn(v => !v)}>
                  {voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />} Voice {voiceOn ? "on" : "off"}
                </button>
                <div className="seg" role="group" aria-label="Voice language">
                  <button type="button" aria-pressed={vLang === "en"} onClick={() => setVLang("en")}>
                    English
                  </button>
                  <button type="button" aria-pressed={vLang === "hi"} onClick={() => setVLang("hi")}>
                    हिंदी
                  </button>
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFitScreen(v => !v)}>
                {fitScreen ? <Maximize2 size={16} /> : <Minimize2 size={16} />} {fitScreen ? "Fill frame" : "Show whole frame"}
              </button>
            </div>
            <p className="xs faint" style={{ marginTop: 10 }}>
              Video stays on your device. Stop if anything hurts.
            </p>
          </div>
        </>
      )}
    </dialog>
  );
}
