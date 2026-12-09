"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Maximize2, Minimize2, Mic, RotateCcw, Stethoscope, Volume2, VolumeX } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { DOC_LABELS, EXPERTS_CATALOG, suggestProfileCare, TriageResult, TRIAGE_COPY, triageSymptom } from "@/lib/experts-data";
import { EXERCISE_NAMES } from "@/lib/fitness-engine";

interface ChatItem {
  id: number;
  who: "u" | "b";
  text?: string;
  matchedExercise?: string;
  query?: string;
  triage?: { res: TriageResult; hi: boolean };
  quotaExceeded?: boolean;
}

const hiRe =
  /[\u0900-\u097F]|\b(kya|kaise|kaisa|kaisi|mujhe|mera|meri|mere|hai|hain|ho|hoga|karu|karo|karein|karna|karni|dard|khana|khane|peene|kitna|kitni|kitne|vajan|wazan|patla|mota|moti|chahiye|batao|bataiye|bataye|samjhao|pet|charbi|subah|shaam|raat|aaj|kal|din|sehat|ghutne|kamar|gardan|kasrat|paani|pani|namaste|bhai|yaar|theek|accha|achha|zyada|kam|bahut|nahi|nhi|haan|han|kahan|kaun|kyu|kyon)\b/i;

function splitChunks(clean: string, maxLen = 170) {
  const sentences = clean.split(/(?<=[।.!?])\s+/).filter(Boolean);
  const chunks: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if ((cur + " " + s).trim().length <= maxLen) cur = (cur + " " + s).trim();
    else {
      if (cur) chunks.push(cur);
      if (s.length > maxLen) {
        const words = s.split(" ");
        cur = "";
        for (const w of words) {
          if ((cur + " " + w).trim().length <= maxLen) cur = (cur + " " + w).trim();
          else {
            if (cur) chunks.push(cur);
            cur = w;
          }
        }
      } else cur = s;
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

export default function AssistantWidget() {
  const {
    aiOpen,
    setAiOpen,
    profile,
    savedPlan,
    dailyLogs,
    authToken,
    isPro,
    aiRemaining,
    recordAiUse,
    openUpgrade,
    openDemoModal,
    openCoachModal
  } = useApp();

  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [input, setInput] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const [autoVoice, setAutoVoice] = useState(true);
  const [voiceLang, setVoiceLang] = useState<"auto" | "hi" | "en">("auto");
  const [recording, setRecording] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const msgIdRef = useRef(1);
  const histRef = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recRef = useRef<any>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("fs_ai_lang");
      if (saved === "hi" || saved === "en" || saved === "auto") setVoiceLang(saved);
    } catch {}
  }, []);

  useEffect(() => {
    if (aiOpen && messages.length === 0) {
      setMessages([
        {
          id: msgIdRef.current++,
          who: "b",
          text: `Hi ${profile.name || "there"}! I can help with your workout, food and posture, and suggest an online doctor or trainer when you need one. Write in English or Hinglish, or tap the mic to speak.`
        }
      ]);
    }
  }, [aiOpen, messages.length, profile.name]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  const stopSpeech = () => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
      } catch {}
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  const speak = (text: string) => {
    stopSpeech();
    const clean = String(text || "")
      .replace(/[*_`#•\[\]]/g, "")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!clean) return;

    const tl = voiceLang === "hi" ? "hi" : voiceLang === "en" ? "en" : /[\u0900-\u097F]/.test(clean) || hiRe.test(clean) ? "hi" : "en";
    const chunks = splitChunks(clean);
    let idx = 0;
    let cancelled = false;
    let preloaded: HTMLAudioElement | null = null;

    const makeAudio = (i: number) => {
      const a = new Audio(`/api/tts?tl=${tl}&q=${encodeURIComponent(chunks[i])}`);
      a.playbackRate = 1.18;
      return a;
    };

    const nextChunk = () => {
      if (cancelled || idx >= chunks.length) {
        audioRef.current = null;
        return;
      }
      const a = preloaded || makeAudio(idx);
      a.playbackRate = 1.18;
      preloaded = idx + 1 < chunks.length ? makeAudio(idx + 1) : null;
      if (preloaded) preloaded.preload = "auto";
      idx++;
      audioRef.current = a;
      a.onended = nextChunk;
      a.onerror = () => {
        audioRef.current = null;
        if (typeof window !== "undefined" && window.speechSynthesis) {
          const u = new SpeechSynthesisUtterance(clean);
          u.lang = tl === "hi" ? "hi-IN" : "en-IN";
          u.rate = 1.05;
          window.speechSynthesis.speak(u);
        }
      };
      a.play().catch(() => a.onerror?.(new Event("err")));
    };
    nextChunk();
  };

  const matchEx = (q: string) =>
    EXERCISE_NAMES.find(n => new RegExp(n.replace(/\(.*?\)/g, "").trim().split(" ")[0], "i").test(q));

  async function ask(qRaw: string, fromMic = false) {
    const cleanQ = qRaw.trim();
    if (!cleanQ) return;
    stopSpeech();

    const userMsg: ChatItem = { id: msgIdRef.current++, who: "u", text: cleanQ };
    setMessages(prev => [...prev, userMsg]);

    const tri = triageSymptom(cleanQ);
    if (tri) {
      setMessages(prev => [...prev, { id: msgIdRef.current++, who: "b", triage: { res: tri, hi: hiRe.test(cleanQ) } }]);
      if (tri.now || tri.mind) return;
    } else if (/doctor|trainer|physio|video call|consult/i.test(cleanQ)) {
      const pCare = suggestProfileCare(profile.cond, savedPlan?.ws?.cat, profile.age) || {
        lv: "consult",
        doc: /trainer/i.test(cleanQ) ? ["physio"] : ["gp"]
      };
      setMessages(prev => [...prev, { id: msgIdRef.current++, who: "b", triage: { res: pCare, hi: hiRe.test(cleanQ) } }]);
      return;
    }

    if (!recordAiUse()) {
      setMessages(prev => [...prev, { id: msgIdRef.current++, who: "b", quotaExceeded: true }]);
      return;
    }

    const botId = msgIdRef.current++;
    setMessages(prev => [...prev, { id: botId, who: "b", text: "..." }]);

    let replyText = "";
    try {
      const hdr: Record<string, string> = { "Content-Type": "application/json" };
      if (authToken) hdr.Authorization = "Bearer " + authToken;
      const r = await fetch("/api/coach", {
        method: "POST",
        headers: hdr,
        body: JSON.stringify({
          message: cleanQ,
          history: histRef.current.slice(-8),
          profile: {
            goal: profile.goal,
            level: profile.level,
            age: profile.age,
            gender: profile.gender,
            height: profile.height,
            weight: profile.weight,
            daysPerWeek: profile.days,
            place: profile.place,
            activity: profile.activity,
            conditions: profile.cond || [],
            diet: profile.diet,
            plan: savedPlan ? { kcal: savedPlan.kcal, protein: savedPlan.pro, week: savedPlan.wk } : null,
            recentWorkouts: Object.keys(dailyLogs)
              .sort()
              .slice(-7)
              .map(k => ({
                date: k,
                done: Object.keys(dailyLogs[k]?.x || {}),
                kcal: Object.values(dailyLogs[k]?.x || {}).reduce((a, b) => a + b, 0)
              }))
          },
          voiceLang
        })
      });
      const j = await r.json();
      if (r.ok && j.reply) replyText = j.reply;
    } catch {}

    if (!replyText) {
      replyText = "I can help with workouts, Indian nutrition, posture form checks, and recovery. Could you ask with a little more detail?";
    }

    histRef.current.push({ role: "user", content: cleanQ }, { role: "assistant", content: replyText });
    const exFound = matchEx(cleanQ);
    setMessages(prev =>
      prev.map(m => (m.id === botId ? { ...m, text: replyText, matchedExercise: exFound, query: cleanQ } : m))
    );

    if (fromMic || autoVoice) speak(replyText);
  }

  function handleMic() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setMessages(prev => [...prev, { id: msgIdRef.current++, who: "b", text: "Voice input is not supported in this browser. Please type your question." }]);
      return;
    }
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {}
      recRef.current = null;
      setRecording(false);
      return;
    }
    const r = new SR();
    recRef.current = r;
    r.lang = voiceLang === "hi" ? "hi-IN" : "en-IN";
    r.interimResults = false;
    r.maxAlternatives = 1;
    setRecording(true);
    r.onresult = (e: any) => {
      const txt = e.results?.[0]?.[0]?.transcript || "";
      setRecording(false);
      recRef.current = null;
      if (txt.trim()) ask(txt.trim(), true);
    };
    r.onerror = () => {
      setRecording(false);
      recRef.current = null;
    };
    r.onend = () => {
      setRecording(false);
      recRef.current = null;
    };
    r.start();
  }

  const cycleLang = () => {
    const next = voiceLang === "auto" ? "hi" : voiceLang === "hi" ? "en" : "auto";
    setVoiceLang(next);
    try {
      localStorage.setItem("fs_ai_lang", next);
    } catch {}
  };

  const langLabel = voiceLang === "hi" ? "Language: हिंदी" : voiceLang === "en" ? "Language: English" : "Language: Auto";

  return (
    <>
      <button id="aiB" className="aiB" type="button" aria-label="Open FitSaathi assistant" onClick={() => setAiOpen(true)}>
        Ask AI
      </button>

      {aiOpen && (
        <div id="aiP" className={`aiP${fullscreen ? " fullscreen" : ""}`} role="dialog" aria-label="FitSaathi assistant">
          <div className="aiH">
            <div className="aiH-title">
              <span className="ai-status-dot" />
              <div>
                <strong>FitSaathi AI</strong>
                <span className="ai-subtitle">{isPro ? "Pro · Unlimited Voice AI" : `Free: ${aiRemaining}/3 chats left today`}</span>
              </div>
            </div>
            <div className="aiH-actions">
              <button
                type="button"
                className="ai-ico-btn"
                title={autoVoice ? "Voice Responses: ON" : "Voice Responses: OFF"}
                onClick={() => {
                  const nv = !autoVoice;
                  setAutoVoice(nv);
                  if (!nv) stopSpeech();
                }}
              >
                {autoVoice ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
              <button type="button" className="ai-ico-btn" title="Toggle Fullscreen" onClick={() => setFullscreen(v => !v)}>
                {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              <button
                type="button"
                className="ai-ico-btn"
                title="Doctors & Trainers"
                onClick={() => {
                  const t = suggestProfileCare(profile.cond, savedPlan?.ws?.cat, profile.age) || { lv: "consult", doc: ["gp"] };
                  setMessages(prev => [...prev, { id: msgIdRef.current++, who: "b", triage: { res: t, hi: false } }]);
                }}
              >
                <Stethoscope size={16} />
              </button>
              <button
                type="button"
                className="ai-ico-btn"
                title="New chat"
                onClick={() => {
                  stopSpeech();
                  histRef.current = [];
                  setMessages([]);
                }}
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                className="ai-ico-btn close"
                aria-label="Close"
                onClick={() => {
                  stopSpeech();
                  setAiOpen(false);
                }}
              >
                ×
              </button>
            </div>
          </div>

          <div ref={listRef} id="aiM" className="aiM" aria-live="polite">
            {messages.map(m => {
              if (m.quotaExceeded) {
                return (
                  <div key={m.id} className="aiMsg b hwrap">
                    <div className="hcard consult">
                      <b>Daily free AI limit reached (3/3)</b>
                      <p>Upgrade to FitSaathi Pro for unlimited Hinglish &amp; English Voice AI coaching, all 27 demos, and Posture AI.</p>
                      <div className="hbs">
                        <button type="button" className="btn" style={{ padding: "8px 16px", fontSize: "0.85rem" }} onClick={() => openUpgrade("ai")}>
                          Unlock Pro · ₹149/mo
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }
              if (m.triage) {
                const { res, hi } = m.triage;
                const copyKey = res.mind ? "mind" : res.now ? "now" : res.lv;
                const copy = TRIAGE_COPY[hi ? "hi" : "en"][copyKey];
                const docs = EXPERTS_CATALOG.doctors.filter(d => d.sp.some(s => res.doc.includes(s))).slice(0, 2);
                return (
                  <div key={m.id} className="aiMsg b hwrap">
                    <div className={`hcard ${res.lv}`}>
                      <b>{copy[0]}</b>
                      <p>{copy[1]}</p>
                      {copy[2] && <p>{copy[2]}</p>}
                      <div className="hbs">
                        {docs.map((d, idx) => (
                          <span key={idx} className="hb off">
                            {d.n} ({d.sp.map(s => DOC_LABELS[s]).filter(Boolean).slice(0, 1).join("")})
                          </span>
                        ))}
                        <a className="hb" href="https://esanjeevani.mohfw.gov.in" target="_blank" rel="noopener noreferrer">
                          Free govt online doctor (eSanjeevani)
                        </a>
                        <Link className="hb" href="/experts" onClick={() => setAiOpen(false)}>
                          See nearby doctors &amp; trainers
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div key={m.id} className={`aiMsg ${m.who}`}>
                  <div className="aiMsg-body" style={{ whiteSpace: "pre-wrap" }}>{m.text}</div>
                  {m.matchedExercise && (
                    <div className="ai-media-card">
                      <div className="ai-media-info">
                        <strong>Exercise Video Tutorial</strong>
                        <span>{m.matchedExercise}</span>
                      </div>
                      <div className="ai-media-actions">
                        <button type="button" className="camb" onClick={() => openDemoModal(m.matchedExercise!)}>
                          Play Video
                        </button>
                        <button type="button" className="camb" onClick={() => openCoachModal(m.matchedExercise!)}>
                          Form Check
                        </button>
                      </div>
                    </div>
                  )}
                  {m.query && (
                    <div className="ai-search-link">
                      <a href={`https://www.google.com/search?q=${encodeURIComponent(m.query + " fitness")}`} target="_blank" rel="noopener noreferrer">
                        Search Google &rarr;
                      </a>
                      <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(m.query + " exercise form")}`} target="_blank" rel="noopener noreferrer" style={{ marginLeft: 6 }}>
                        Search YouTube &rarr;
                      </a>
                    </div>
                  )}
                  {m.who === "b" && m.text && m.text !== "..." && (
                    <button type="button" className="ai-bubble-speak" title="Read aloud" aria-label="Read aloud" onClick={() => speak(m.text!)}>
                      🔊
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="aiQ" id="aiQ">
            <button type="button" className="chip ai-lang-chip" onClick={cycleLang}>
              {langLabel}
            </button>
            {["Today's workout", "My calories", "Knee pain kya karu?", "आज का वर्कआउट बताओ", "Find online doctor"].map(q => (
              <button key={q} type="button" className="chip" onClick={() => ask(q)}>
                {q}
              </button>
            ))}
          </div>

          <form
            id="aiF"
            onSubmit={e => {
              e.preventDefault();
              const val = input;
              setInput("");
              ask(val);
            }}
          >
            <input
              id="aiI"
              type="text"
              placeholder="Ask in English or Hinglish"
              autoComplete="off"
              value={input}
              onChange={e => setInput(e.target.value)}
            />
            <button
              type="button"
              id="aiMic"
              className={`mic${recording ? " recording" : ""}`}
              aria-label="Speak your question"
              onClick={handleMic}
            >
              <Mic size={16} />
            </button>
            <button className="btn" type="submit">
              Send
            </button>
          </form>
        </div>
      )}
    </>
  );
}
