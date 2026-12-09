"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Maximize2, Minimize2, Mic, Pause, Play, RotateCcw, Send, Square, Stethoscope, Volume2, VolumeX, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { DOC_LABELS, EXPERTS_CATALOG, suggestProfileCare, TriageResult, TRIAGE_COPY, triageSymptom } from "@/lib/experts-data";
import { EXERCISE_NAMES } from "@/lib/fitness-engine";

interface ChatItem {
  id: number;
  who: "u" | "b";
  text?: string;
  voiceAudio?: string;
  voiceDurationSec?: number;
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

function formatSec(s: number) {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export default function AssistantWidget() {
  const {
    user,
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

  const storageKey = `fs_chat_v2_${user?.id || "guest"}`;

  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [input, setInput] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const [autoVoice, setAutoVoice] = useState(true);
  const [voiceLang, setVoiceLang] = useState<"auto" | "hi" | "en">("auto");
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<number | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<number | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const msgIdRef = useRef(1);
  const histRef = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const voicePlayerRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<any>(null);
  const recStartedRef = useRef<number>(0);
  const liveSpeechRef = useRef<any>(null);
  const liveTranscriptRef = useRef<string>("");

  // Restore language preference & stored chat + voice notes
  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("fs_ai_lang");
      if (savedLang === "hi" || savedLang === "en" || savedLang === "auto") setVoiceLang(savedLang);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          const maxId = Math.max(...parsed.map((x: any) => Number(x.id || 0)), 1);
          msgIdRef.current = maxId + 1;
          histRef.current = parsed
            .filter((x: any) => (x.who === "u" || x.who === "b") && x.text && x.text !== "...")
            .slice(-10)
            .map((x: any) => ({ role: x.who === "u" ? "user" : "assistant", content: x.text }));
          return;
        }
      }
      setMessages([]);
      histRef.current = [];
    } catch {}
  }, [storageKey]);

  // Persist messages including voice notes (keeping payload compact)
  useEffect(() => {
    if (!messages.length) return;
    try {
      const compact = messages.slice(-30).map((m, idx, arr) => {
        if (m.voiceAudio && idx < arr.length - 8) {
          const { voiceAudio: _drop, ...rest } = m;
          return rest;
        }
        return m;
      });
      localStorage.setItem(storageKey, JSON.stringify(compact));
    } catch {
      // If quota tight, retry without older audio blobs
      try {
        const textOnly = messages.slice(-24).map(({ voiceAudio: _drop, ...rest }) => rest);
        localStorage.setItem(storageKey, JSON.stringify(textOnly));
      } catch {}
    }
  }, [messages, storageKey]);

  useEffect(() => {
    if (aiOpen && messages.length === 0) {
      setMessages([
        {
          id: msgIdRef.current++,
          who: "b",
          text: `Hi ${profile.name || "there"}! Ask me about your workout, nutrition, posture, or tap the mic to send a Hindi/English voice note.`
        }
      ]);
    }
  }, [aiOpen, messages.length, profile.name]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, transcribing]);

  useEffect(() => {
    return () => {
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, []);

  const stopSpeech = () => {
    setSpeakingMsgId(null);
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

  const speak = (text: string, msgId?: number) => {
    stopSpeech();
    const clean = String(text || "")
      .replace(/[*_`#•\[\]]/g, "")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
      .replace(/—/g, ",")
      .replace(/\s+/g, " ")
      .trim();
    if (!clean) return;
    if (msgId) setSpeakingMsgId(msgId);

    const tl = voiceLang === "hi" ? "hi" : voiceLang === "en" ? "en" : /[\u0900-\u097F]/.test(clean) || hiRe.test(clean) ? "hi" : "en";
    const chunks = splitChunks(clean);
    let idx = 0;
    const cancelled = false;
    let preloaded: HTMLAudioElement | null = null;

    const makeAudio = (i: number) => {
      const a = new Audio(`/api/tts?tl=${tl}&q=${encodeURIComponent(chunks[i])}`);
      a.playbackRate = 1.18;
      return a;
    };

    const nextChunk = () => {
      if (cancelled || idx >= chunks.length) {
        audioRef.current = null;
        setSpeakingMsgId(null);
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
          u.onend = () => setSpeakingMsgId(null);
          window.speechSynthesis.speak(u);
        } else {
          setSpeakingMsgId(null);
        }
      };
      a.play().catch(() => a.onerror?.(new Event("err")));
    };
    nextChunk();
  };

  const togglePlayVoiceNote = (id: number, dataUrl: string) => {
    if (playingVoiceId === id) {
      try {
        voicePlayerRef.current?.pause();
      } catch {}
      setPlayingVoiceId(null);
      return;
    }
    try {
      voicePlayerRef.current?.pause();
    } catch {}
    const a = new Audio(dataUrl);
    voicePlayerRef.current = a;
    setPlayingVoiceId(id);
    a.onended = () => setPlayingVoiceId(null);
    a.onerror = () => setPlayingVoiceId(null);
    a.play().catch(() => setPlayingVoiceId(null));
  };

  const matchEx = (q: string) =>
    EXERCISE_NAMES.find(n => new RegExp(n.replace(/\(.*?\)/g, "").trim().split(" ")[0], "i").test(q));

  async function ask(
    qRaw: string,
    fromVoice = false,
    voiceData?: { audioDataUrl: string; durationSec: number }
  ) {
    const cleanQ = qRaw.trim();
    if (!cleanQ) return;
    stopSpeech();

    const userMsg: ChatItem = {
      id: msgIdRef.current++,
      who: "u",
      text: cleanQ,
      voiceAudio: voiceData?.audioDataUrl,
      voiceDurationSec: voiceData?.durationSec
    };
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
            name: profile.name,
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
      if (r.ok && j.reply) replyText = String(j.reply).replace(/—/g, ",");
    } catch {}

    if (!replyText) {
      replyText = "I can help with workouts, Indian nutrition, posture form checks, and recovery. Could you ask with a little more detail?";
    }

    histRef.current.push({ role: "user", content: cleanQ }, { role: "assistant", content: replyText });
    const exFound = matchEx(cleanQ);
    setMessages(prev =>
      prev.map(m => (m.id === botId ? { ...m, text: replyText, matchedExercise: exFound, query: cleanQ } : m))
    );

    if (fromVoice || autoVoice) speak(replyText, botId);
  }

  function cleanupRecorder(cancelOnly = false) {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    setRecording(false);
    setRecSec(0);
    if (liveSpeechRef.current) {
      try {
        liveSpeechRef.current.stop();
      } catch {}
      liveSpeechRef.current = null;
    }
    if (cancelOnly && mediaRecRef.current) {
      mediaRecRef.current.onstop = null;
      try {
        if (mediaRecRef.current.state !== "inactive") mediaRecRef.current.stop();
      } catch {}
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  }

  async function startVoiceNoteRecording() {
    stopSpeech();
    liveTranscriptRef.current = "";

    // Check MediaRecorder support for true audio recording + Gemini STT
    if (typeof MediaRecorder !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        // Run browser Web Speech Recognition silently in parallel as instant local backup transcript
        const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SR) {
          try {
            const sr = new SR();
            liveSpeechRef.current = sr;
            sr.lang = voiceLang === "hi" ? "hi-IN" : "en-IN";
            sr.continuous = true;
            sr.interimResults = true;
            sr.onresult = (ev: any) => {
              let full = "";
              for (let k = 0; k < ev.results.length; k++) {
                full += (ev.results[k][0]?.transcript || "") + " ";
              }
              liveTranscriptRef.current = full.trim();
            };
            sr.onerror = () => {};
            sr.start();
          } catch {}
        }

        const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : MediaRecorder.isTypeSupported("audio/webm")
            ? "audio/webm"
            : MediaRecorder.isTypeSupported("audio/mp4")
              ? "audio/mp4"
              : "";

        const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        mediaRecRef.current = recorder;
        chunksRef.current = [];
        recStartedRef.current = Date.now();

        recorder.ondataavailable = e => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
        };

        recorder.onstop = async () => {
          const elapsed = Math.max(1, Math.round((Date.now() - recStartedRef.current) / 1000));
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
          const backupTranscript = liveTranscriptRef.current.trim();
          cleanupRecorder(false);
          if (blob.size < 250) return;

          const reader = new FileReader();
          reader.onloadend = async () => {
            const dataUrl = String(reader.result || "");
            if (!dataUrl) return;
            setTranscribing(true);
            try {
              const r = await fetch("/api/stt", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  audioBase64: dataUrl,
                  mimeType: (recorder.mimeType || "audio/webm").split(";")[0],
                  language: voiceLang
                })
              });
              const j = await r.json();
              const finalTranscript = (r.ok && j.transcript) ? j.transcript : backupTranscript;
              if (finalTranscript) {
                await ask(finalTranscript, true, { audioDataUrl: dataUrl, durationSec: elapsed });
              } else {
                setMessages(prev => [
                  ...prev,
                  {
                    id: msgIdRef.current++,
                    who: "b",
                    text: j.error || "Could not transcribe that voice note cleanly. Please try speaking closer to the mic or type below."
                  }
                ]);
              }
            } catch {
              if (backupTranscript) {
                await ask(backupTranscript, true, { audioDataUrl: dataUrl, durationSec: elapsed });
              } else {
                setMessages(prev => [
                  ...prev,
                  { id: msgIdRef.current++, who: "b", text: "Voice upload paused. Please check your connection and try again." }
                ]);
              }
            } finally {
              setTranscribing(false);
            }
          };
          reader.readAsDataURL(blob);
        };

        recorder.start(250);
        setRecording(true);
        setRecSec(0);
        recTimerRef.current = setInterval(() => {
          const secs = Math.floor((Date.now() - recStartedRef.current) / 1000);
          setRecSec(secs);
          if (secs >= 45 && mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
            mediaRecRef.current.stop();
          }
        }, 250);
        return;
      } catch {
        // Fallback below if MediaRecorder permission denied or unavailable
      }
    }

    // Fallback: browser Web Speech API
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setMessages(prev => [
        ...prev,
        { id: msgIdRef.current++, who: "b", text: "Microphone permission is blocked or unsupported in this browser." }
      ]);
      return;
    }
    const r = new SR();
    r.lang = voiceLang === "hi" ? "hi-IN" : "en-IN";
    r.interimResults = false;
    setRecording(true);
    r.onresult = (e: any) => {
      const txt = e.results?.[0]?.[0]?.transcript || "";
      setRecording(false);
      if (txt.trim()) ask(txt.trim(), true);
    };
    r.onerror = () => setRecording(false);
    r.onend = () => setRecording(false);
    r.start();
  }

  function stopAndSendVoiceNote() {
    if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
      mediaRecRef.current.stop();
    } else {
      cleanupRecorder(true);
    }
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
        <div id="aiP" className={`aiP fs-chat-modern${fullscreen ? " fullscreen" : ""}`} role="dialog" aria-label="FitSaathi assistant">
          <div className="aiH">
            <div className="aiH-title">
              <span className="ai-status-dot" />
              <div>
                <strong>FitSaathi Coach</strong>
                <span className="ai-subtitle">{isPro ? "Pro · Unlimited Voice AI" : `Free: ${aiRemaining}/3 chats left today`}</span>
              </div>
            </div>
            <div className="aiH-actions">
              <button
                type="button"
                className={`ai-ico-btn${autoVoice ? " is-active-spk" : " is-muted-spk"}`}
                title={autoVoice ? "Auto Voice Reply: ON (click to mute)" : "Auto Voice Reply: OFF (click to enable)"}
                aria-label="Toggle Speaker Voice"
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
                title="Clear chat"
                onClick={() => {
                  stopSpeech();
                  histRef.current = [];
                  setMessages([]);
                  try {
                    localStorage.removeItem(storageKey);
                  } catch {}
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
                <X size={17} />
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

              const isThisSpeaking = speakingMsgId === m.id;
              const isPlayingNote = playingVoiceId === m.id;

              return (
                <div key={m.id} className={`aiMsg ${m.who}`}>
                  {m.voiceAudio && (
                    <div className="fs-voicenote-chip">
                      <button
                        type="button"
                        className="fs-vn-play"
                        onClick={() => togglePlayVoiceNote(m.id, m.voiceAudio!)}
                        aria-label={isPlayingNote ? "Pause voice note" : "Play voice note"}
                      >
                        {isPlayingNote ? <Pause size={13} /> : <Play size={13} />}
                      </button>
                      <span>Voice Note · {formatSec(m.voiceDurationSec || 1)}</span>
                    </div>
                  )}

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
                    <button
                      type="button"
                      className={`ai-bubble-speak${isThisSpeaking ? " is-speaking" : ""}`}
                      title={isThisSpeaking ? "Stop reading" : "Listen aloud"}
                      aria-label={isThisSpeaking ? "Stop reading" : "Listen aloud"}
                      onClick={() => (isThisSpeaking ? stopSpeech() : speak(m.text!, m.id))}
                    >
                      {isThisSpeaking ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    </button>
                  )}
                </div>
              );
            })}

            {transcribing && (
              <div className="aiMsg u" style={{ opacity: 0.78 }}>
                Transcribing voice note...
              </div>
            )}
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

          {recording ? (
            <div id="aiF" className="fs-rec-bar">
              <div className="fs-rec-status">
                <span className="fs-rec-dot" />
                <span>Recording voice note · {formatSec(recSec)}</span>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="btn ghost"
                  style={{ padding: "8px 12px" }}
                  onClick={() => cleanupRecorder(true)}
                  aria-label="Cancel voice recording"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "8px 14px", background: "var(--bad)" }}
                  onClick={stopAndSendVoiceNote}
                  aria-label="Stop and send voice note"
                >
                  <Square size={14} fill="currentColor" style={{ marginRight: 5 }} /> Send Voice
                </button>
              </div>
            </div>
          ) : (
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
                placeholder="Ask in English, Hindi or Hinglish..."
                autoComplete="off"
                value={input}
                onChange={e => setInput(e.target.value)}
              />
              <button
                type="button"
                id="aiMic"
                className="mic"
                title="Record & send voice note"
                aria-label="Record voice note"
                disabled={transcribing}
                onClick={startVoiceNoteRecording}
              >
                <Mic size={17} />
              </button>
              <button className="btn" type="submit" aria-label="Send message">
                <Send size={15} />
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
