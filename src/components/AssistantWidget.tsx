"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Loader2, Maximize2, Mic, Minimize2, Pause, Phone, Play, RotateCcw, Send, Settings2, Sparkles, Square, Video, Volume2, VolumeX, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { TriageResult, TRIAGE_COPY, triageSymptom } from "@/lib/experts-data";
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
  failed?: string;
}

type Lang = "auto" | "hi" | "en";
type VoiceKind = "female" | "male";

const hiRe =
  /[ऀ-ॿ]|\b(kya|kaise|kaisa|kaisi|mujhe|mera|meri|mere|hai|hain|ho|hoga|karu|karo|karein|karna|karni|dard|khana|khane|peene|kitna|kitni|kitne|vajan|wazan|patla|mota|moti|chahiye|batao|bataiye|bataye|samjhao|pet|charbi|subah|shaam|raat|aaj|kal|din|sehat|ghutne|kamar|gardan|kasrat|paani|pani|namaste|bhai|yaar|theek|accha|achha|zyada|kam|bahut|nahi|nhi|haan|han|kahan|kaun|kyu|kyon)\b/i;

// Tiny silent WAV, played inside a tap so later async playback isn't blocked on iOS.
const SILENT_WAV = "data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA";

function splitChunks(clean: string, maxLen: number) {
  const sentences = clean.split(/(?<=[।.!?])\s+/).filter(Boolean);
  const chunks: string[] = [];
  let cur = "";
  const push = (s: string) => {
    if (s) chunks.push(s);
  };
  for (const s of sentences) {
    if ((cur + " " + s).trim().length <= maxLen) {
      cur = (cur + " " + s).trim();
      continue;
    }
    push(cur);
    if (s.length <= maxLen) {
      cur = s;
      continue;
    }
    cur = "";
    for (const w of s.split(" ")) {
      if ((cur + " " + w).trim().length <= maxLen) cur = (cur + " " + w).trim();
      else {
        push(cur);
        cur = w.slice(0, maxLen);
      }
    }
  }
  push(cur);
  return chunks;
}

const formatSec = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const STOP_WORDS = new Set(["with", "hands", "on", "a", "the", "table", "and", "your", "from", "for", "light", "slow", "arm", "hip"]);
/** Best exercise mentioned in the question, scored by how many of its key words appear. */
function matchExercise(q: string): string | undefined {
  const text = q.toLowerCase();
  let best: { n: string; score: number } | null = null;
  for (const n of EXERCISE_NAMES) {
    const words = n
      .toLowerCase()
      .replace(/\(.*?\)/g, "")
      .split(/[^a-z-]+/)
      .filter(w => w.length >= 4 && !STOP_WORDS.has(w));
    if (!words.length) continue;
    const score = words.reduce((a, w) => a + (new RegExp(`\\b${escapeRe(w.replace(/s$/, ""))}`, "i").test(text) ? 1 : 0), 0);
    if (score > 0 && (!best || score > best.score || (score === best.score && n.length < best.n.length))) best = { n, score };
  }
  return best?.n;
}

const cleanForSpeech = (text: string) =>
  String(text || "")
    .replace(/[*_`#•\[\]]/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/—/g, ", ")
    .replace(/\s+/g, " ")
    .trim();

export default function AssistantWidget() {
  const {
    user,
    aiOpen,
    setAiOpen,
    profile,
    savedPlan,
    dailyLogs,
    mealLogs,
    todayStr,
    authToken,
    isPro,
    aiRemaining,
    recordAiUse,
    openUpgrade,
    openDemoModal,
    openCoachModal,
    pendingPrompt,
    clearPendingPrompt
  } = useApp();

  const storageKey = `fs_chat_v2_${user?.id || "guest"}`;

  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [input, setInput] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [autoVoice, setAutoVoice] = useState(true);
  const [voiceLang, setVoiceLang] = useState<Lang>("auto");
  const [voiceKind, setVoiceKind] = useState<VoiceKind>("female");
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(28).fill(0.08));
  const [transcribing, setTranscribing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<number | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<number | null>(null);
  const [voiceLoading, setVoiceLoading] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const msgIdRef = useRef(1);
  const histRef = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const voicePlayerRef = useRef<HTMLAudioElement | null>(null);
  const speakGen = useRef(0);
  const synthUnlocked = useRef(false);
  const speakAbort = useRef<AbortController | null>(null);
  const neuralDownUntil = useRef(0);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<any>(null);
  const recStartedRef = useRef(0);
  const liveSpeechRef = useRef<any>(null);
  const liveTranscriptRef = useRef("");
  const srOnlyRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);

  /* ---------------- preferences & history ---------------- */

  useEffect(() => {
    try {
      const l = localStorage.getItem("fs_coach_lang") || localStorage.getItem("fs_ai_lang");
      if (l === "hi" || l === "en" || l === "auto") setVoiceLang(l);
      const v = localStorage.getItem("fs_coach_voice");
      if (v === "male" || v === "female") setVoiceKind(v);
      const a = localStorage.getItem("fs_coach_autovoice");
      if (a === "0") setAutoVoice(false);
    } catch {}
  }, []);

  const savePref = (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed) && parsed.length) {
        setMessages(parsed);
        msgIdRef.current = Math.max(...parsed.map((x: any) => Number(x.id || 0)), 1) + 1;
        histRef.current = parsed
          .filter((x: any) => x.text && x.text !== "...")
          .slice(-10)
          .map((x: any) => ({ role: x.who === "u" ? "user" : "assistant", content: x.text }));
        return;
      }
    } catch {}
    setMessages([]);
    histRef.current = [];
  }, [storageKey]);

  useEffect(() => {
    if (!messages.length) return;
    const settled = messages.filter(m => m.text !== "...");
    try {
      const compact = settled.slice(-30).map((m, idx, arr) => {
        if (m.voiceAudio && idx < arr.length - 6) {
          const { voiceAudio: _d, ...rest } = m;
          return rest;
        }
        return m;
      });
      localStorage.setItem(storageKey, JSON.stringify(compact));
    } catch {
      try {
        localStorage.setItem(storageKey, JSON.stringify(settled.slice(-24).map(({ voiceAudio: _d, ...rest }) => rest)));
      } catch {}
    }
  }, [messages, storageKey]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, transcribing]);

  useEffect(() => {
    if (!aiOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !recording) close();
    };
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiOpen, recording]);

  /* ---------------- speech output ---------------- */

  const unlockAudio = () => {
    if (!playerRef.current) playerRef.current = new Audio();
    const p = playerRef.current;
    try {
      p.src = SILENT_WAV;
      p.play().catch(() => {});
    } catch {}
    // iOS also needs the device voice started inside a tap before it can speak later.
    try {
      const synth = window.speechSynthesis;
      if (synth && !synthUnlocked.current) {
        const u = new SpeechSynthesisUtterance(" ");
        u.volume = 0;
        synth.speak(u);
        synthUnlocked.current = true;
      }
    } catch {}
  };

  const stopSpeech = useCallback(() => {
    speakGen.current++;
    speakAbort.current?.abort();
    speakAbort.current = null;
    setSpeakingMsgId(null);
    setVoiceLoading(false);
    const p = playerRef.current;
    if (p) {
      p.onended = null;
      p.onerror = null;
      try {
        p.pause();
      } catch {}
    }
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  }, []);

  const browserSpeak = (text: string, tl: "hi" | "en", gen: number) => {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
    if (!synth) {
      setSpeakingMsgId(null);
      return;
    }
    const want = tl === "hi" ? "hi" : "en";
    const voices = synth.getVoices().filter(v => v.lang.toLowerCase().startsWith(want));
    const voice =
      voices.find(v => /-IN/i.test(v.lang) && (voiceKind === "male" ? /male|rishi|hemant|prabhat/i.test(v.name) && !/female/i.test(v.name) : /female|swara|lekha|heera|veena|neerja/i.test(v.name))) ||
      voices.find(v => /-IN/i.test(v.lang)) ||
      voices[0];
    setVoiceLoading(false);
    synth.cancel();
    // Long utterances get cut off in Chrome, so queue sentence by sentence.
    const parts = splitChunks(text, 180);
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = tl === "hi" ? "hi-IN" : "en-IN";
      if (voice) u.voice = voice;
      u.rate = 1;
      if (i === parts.length - 1) u.onend = () => gen === speakGen.current && setSpeakingMsgId(null);
      synth.speak(u);
    });
  };

  const fetchClip = async (q: string, tl: string, engine: "neural" | "basic", signal: AbortSignal) => {
    const r = await fetch(`/api/tts?tl=${tl}&engine=${engine}&voice=${voiceKind}&q=${encodeURIComponent(q)}`, { signal });
    if (!r.ok) throw new Error("tts " + r.status);
    const eng = r.headers.get("X-TTS-Engine") || (engine === "neural" ? "gemini" : "basic");
    const blob = await r.blob();
    if (blob.size < 200) throw new Error("tts empty");
    return { url: URL.createObjectURL(blob), engine: eng };
  };

  const playUrl = (url: string, gen: number) =>
    new Promise<boolean>(resolve => {
      if (gen !== speakGen.current) return resolve(false);
      if (!playerRef.current) playerRef.current = new Audio();
      const p = playerRef.current;
      p.onended = () => resolve(true);
      p.onerror = () => resolve(false);
      p.playbackRate = 1;
      p.src = url;
      p.play().catch(() => resolve(false));
    });

  const speak = async (text: string, msgId?: number) => {
    stopSpeech();
    const clean = cleanForSpeech(text);
    if (!clean) return;
    const gen = ++speakGen.current;
    const ac = new AbortController();
    speakAbort.current = ac;
    if (msgId) setSpeakingMsgId(msgId);
    setVoiceLoading(true);

    const tl: "hi" | "en" = voiceLang === "hi" ? "hi" : voiceLang === "en" ? "en" : hiRe.test(clean) ? "hi" : "en";
    const tryNeural = Date.now() > neuralDownUntil.current;
    // A short first clip starts speaking in ~2 s; the rest is prepared while it plays.
    let chunks = splitChunks(clean, tryNeural ? 400 : 190);
    if (tryNeural) {
      const firstSplit = splitChunks(clean, 80);
      const first = firstSplit[0];
      const rest = clean.slice(clean.indexOf(first) + first.length).trim();
      chunks = [first, ...(rest ? splitChunks(rest, 400) : [])];
    }

    const load = async (c: string): Promise<string[]> => {
      if (Date.now() > neuralDownUntil.current) {
        try {
          const r = await fetchClip(c, tl, "neural", ac.signal);
          if (r.engine === "gemini") return [r.url];
          URL.revokeObjectURL(r.url);
        } catch (e: any) {
          if (e?.name === "AbortError") throw e;
        }
        neuralDownUntil.current = Date.now() + 60_000;
      }
      const parts = splitChunks(c, 190);
      const clips = await Promise.all(parts.map(p => fetchClip(p, tl, "basic", ac.signal)));
      return clips.map(c2 => c2.url);
    };

    // If the first clip is slow, speak with the device voice instead of leaving the user waiting.
    let next: Promise<string[]> = Promise.race([
      load(chunks[0]),
      new Promise<string[]>((_, rej) => setTimeout(() => rej(new Error("slow")), 4500))
    ]);
    next.catch(() => {});
    for (let i = 0; i < chunks.length; i++) {
      let urls: string[];
      try {
        urls = await next;
      } catch {
        ac.abort();
        if (gen === speakGen.current) browserSpeak(chunks.slice(i).join(" "), tl, gen);
        return;
      }
      if (gen !== speakGen.current) {
        urls.forEach(u => URL.revokeObjectURL(u));
        return;
      }
      setVoiceLoading(false);
      if (i + 1 < chunks.length) {
        next = load(chunks[i + 1]);
        next.catch(() => {});
      }
      for (let k = 0; k < urls.length; k++) {
        const ok = await playUrl(urls[k], gen);
        URL.revokeObjectURL(urls[k]);
        if (!ok) {
          urls.slice(k + 1).forEach(u => URL.revokeObjectURL(u));
          // Resume from this chunk with the device voice instead of restarting the whole reply.
          if (gen === speakGen.current) browserSpeak(chunks.slice(i).join(" "), tl, gen);
          return;
        }
      }
    }
    if (gen === speakGen.current) setSpeakingMsgId(null);
  };

  const togglePlayVoiceNote = (id: number, dataUrl: string) => {
    try {
      voicePlayerRef.current?.pause();
    } catch {}
    if (playingVoiceId === id) {
      setPlayingVoiceId(null);
      return;
    }
    const a = new Audio(dataUrl);
    voicePlayerRef.current = a;
    setPlayingVoiceId(id);
    a.onended = a.onerror = () => setPlayingVoiceId(null);
    a.play().catch(() => setPlayingVoiceId(null));
  };

  /* ---------------- asking ---------------- */

  const push = (m: Omit<ChatItem, "id">) => {
    const id = msgIdRef.current++;
    setMessages(prev => [...prev, { ...m, id } as ChatItem]);
    return id;
  };

  async function ask(qRaw: string, fromVoice = false, voiceData?: { audioDataUrl: string; durationSec: number }, retryOf?: number) {
    const cleanQ = qRaw.trim();
    if (!cleanQ || busy) return;
    stopSpeech();

    if (retryOf) setMessages(prev => prev.filter(m => m.id !== retryOf));
    else push({ who: "u", text: cleanQ, voiceAudio: voiceData?.audioDataUrl, voiceDurationSec: voiceData?.durationSec });

    const tri = triageSymptom(cleanQ);
    if (tri) {
      push({ who: "b", triage: { res: tri, hi: hiRe.test(cleanQ) } });
      if (tri.now || tri.mind) return;
    }

    if (!recordAiUse()) {
      push({ who: "b", quotaExceeded: true });
      return;
    }

    const botId = push({ who: "b", text: "..." });
    setBusy(true);
    let replyText = "";
    let failure = "";
    try {
      const hdr: Record<string, string> = { "Content-Type": "application/json" };
      if (authToken) hdr.Authorization = "Bearer " + authToken;
      const todayMeals = mealLogs[todayStr] || [];
      const r = await fetch("/api/coach", {
        method: "POST",
        headers: hdr,
        body: JSON.stringify({
          message: cleanQ,
          history: histRef.current.slice(-8),
          fromVoice,
          voiceLang,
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
            today: {
              date: todayStr,
              eatenKcal: todayMeals.reduce((a, m) => a + Number(m.totals?.kcal || 0), 0),
              eatenProtein: Math.round(todayMeals.reduce((a, m) => a + Number(m.totals?.protein_g || 0), 0)),
              meals: todayMeals.map(m => m.mealTitle).slice(0, 6)
            },
            recentWorkouts: Object.keys(dailyLogs)
              .sort()
              .slice(-7)
              .map(k => ({ date: k, done: Object.keys(dailyLogs[k]?.x || {}), kcal: Object.values(dailyLogs[k]?.x || {}).reduce((a, b) => a + b, 0) })),
            plan: savedPlan ? { kcal: savedPlan.kcal, protein: savedPlan.pro, week: savedPlan.wk } : null
          }
        })
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 429 || j.quotaExceeded) {
        setMessages(prev => prev.map(m => (m.id === botId ? { id: botId, who: "b", quotaExceeded: true } : m)));
        return;
      }
      if (r.ok && j.reply) replyText = String(j.reply).replace(/—/g, ", ");
      else failure = j.error || "The coach didn't answer. Try again in a moment.";
    } catch {
      failure = "You seem to be offline. Check your connection and try again.";
    } finally {
      setBusy(false);
    }

    if (!replyText) {
      setMessages(prev => prev.map(m => (m.id === botId ? { id: botId, who: "b", text: failure, failed: cleanQ } : m)));
      return;
    }

    histRef.current.push({ role: "user", content: cleanQ }, { role: "assistant", content: replyText });
    const exFound = matchExercise(cleanQ);
    setMessages(prev => prev.map(m => (m.id === botId ? { ...m, text: replyText, matchedExercise: exFound, query: cleanQ } : m)));
    if (fromVoice && autoVoice) speak(replyText, botId);
  }

  // Prompts sent from elsewhere in the app ("Ask coach about this meal").
  useEffect(() => {
    if (!aiOpen || !pendingPrompt) return;
    const p = pendingPrompt;
    clearPendingPrompt();
    ask(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiOpen, pendingPrompt]);

  /* ---------------- recording ---------------- */

  function stopMeter() {
    cancelAnimationFrame(rafRef.current);
    try {
      audioCtxRef.current?.close();
    } catch {}
    audioCtxRef.current = null;
    setLevels(Array(28).fill(0.08));
  }

  function cleanupRecorder(cancelOnly = false) {
    if (recTimerRef.current) clearInterval(recTimerRef.current);
    recTimerRef.current = null;
    setRecording(false);
    setRecSec(0);
    stopMeter();
    if (liveSpeechRef.current) {
      const sr = liveSpeechRef.current;
      liveSpeechRef.current = null;
      if (cancelOnly) {
        sr.onresult = null;
        sr.onend = null;
      }
      try {
        cancelOnly ? sr.abort() : sr.stop();
      } catch {}
    }
    if (cancelOnly && mediaRecRef.current) {
      mediaRecRef.current.onstop = null;
      try {
        if (mediaRecRef.current.state !== "inactive") mediaRecRef.current.stop();
      } catch {}
    }
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  }

  useEffect(() => () => cleanupRecorder(true), []); // eslint-disable-line react-hooks/exhaustive-deps

  function startMeter(stream: MediaStream) {
    try {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      const ctx: AudioContext = new Ctx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      src.connect(an);
      const buf = new Uint8Array(an.fftSize);
      const hist: number[] = Array(28).fill(0.08);
      let last = 0;
      const tick = (t: number) => {
        rafRef.current = requestAnimationFrame(tick);
        if (t - last < 70) return;
        last = t;
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.min(1, Math.sqrt(sum / buf.length) * 4);
        hist.shift();
        hist.push(Math.max(0.08, rms));
        setLevels([...hist]);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {}
  }

  async function startRecording() {
    stopSpeech();
    unlockAudio();
    liveTranscriptRef.current = "";
    srOnlyRef.current = false;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const srLang = voiceLang === "hi" ? "hi-IN" : "en-IN";

    if (typeof MediaRecorder !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        streamRef.current = stream;
        startMeter(stream);

        // Device speech recognition runs alongside as an instant backup transcript.
        if (SR) {
          try {
            const sr = new SR();
            liveSpeechRef.current = sr;
            sr.lang = srLang;
            sr.continuous = true;
            sr.interimResults = true;
            sr.onresult = (ev: any) => {
              let full = "";
              for (let k = 0; k < ev.results.length; k++) full += (ev.results[k][0]?.transcript || "") + " ";
              liveTranscriptRef.current = full.trim();
            };
            sr.onerror = () => {};
            sr.start();
          } catch {}
        }

        const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find(m => MediaRecorder.isTypeSupported(m)) || "";
        const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        mediaRecRef.current = recorder;
        chunksRef.current = [];
        recStartedRef.current = Date.now();
        recorder.ondataavailable = e => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const elapsed = Math.max(1, Math.round((Date.now() - recStartedRef.current) / 1000));
          const type = (recorder.mimeType || "audio/webm").split(";")[0];
          const blob = new Blob(chunksRef.current, { type });
          cleanupRecorder(false);
          // Give the backup recogniser a moment to deliver its last result.
          setTimeout(() => sendRecording(blob, type, elapsed), 250);
        };
        recorder.start(250);
        setRecording(true);
        setRecSec(0);
        recTimerRef.current = setInterval(() => {
          const secs = Math.floor((Date.now() - recStartedRef.current) / 1000);
          setRecSec(secs);
          if (secs >= 60 && mediaRecRef.current?.state === "recording") mediaRecRef.current.stop();
        }, 250);
        return;
      } catch (e: any) {
        streamRef.current?.getTracks().forEach(t => t.stop());
        streamRef.current = null;
        stopMeter();
        if (e?.name === "NotAllowedError") {
          push({ who: "b", text: "Microphone access is blocked. Allow it in your browser's site settings, or type your question." });
          return;
        }
      }
    }

    // No MediaRecorder: device speech recognition only, still stoppable.
    if (!SR) {
      push({ who: "b", text: "This browser can't record voice. Type your question instead." });
      return;
    }
    const sr = new SR();
    liveSpeechRef.current = sr;
    srOnlyRef.current = true;
    sr.lang = srLang;
    sr.continuous = true;
    sr.interimResults = true;
    sr.onresult = (ev: any) => {
      let full = "";
      for (let k = 0; k < ev.results.length; k++) full += (ev.results[k][0]?.transcript || "") + " ";
      liveTranscriptRef.current = full.trim();
    };
    sr.onerror = () => {};
    sr.onend = () => {
      const txt = liveTranscriptRef.current.trim();
      cleanupRecorder(false);
      if (txt) ask(txt, true);
    };
    recStartedRef.current = Date.now();
    setRecording(true);
    recTimerRef.current = setInterval(() => setRecSec(Math.floor((Date.now() - recStartedRef.current) / 1000)), 250);
    try {
      sr.start();
    } catch {
      cleanupRecorder(true);
    }
  }

  async function sendRecording(blob: Blob, type: string, elapsed: number) {
    const backup = liveTranscriptRef.current.trim();
    if (blob.size < 600 && !backup) return;
    const dataUrl: string = await new Promise(res => {
      const fr = new FileReader();
      fr.onloadend = () => res(String(fr.result || ""));
      fr.readAsDataURL(blob);
    });
    setTranscribing(true);
    let transcript = "";
    let err = "";
    try {
      const r = await fetch("/api/stt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64: dataUrl, mimeType: type, language: voiceLang })
      });
      const j = await r.json().catch(() => ({}));
      transcript = r.ok && j.transcript ? String(j.transcript) : "";
      if (!transcript) err = j.error || "";
    } catch {}
    setTranscribing(false);
    const finalText = transcript || backup;
    if (finalText) ask(finalText, true, { audioDataUrl: dataUrl, durationSec: elapsed });
    else push({ who: "b", text: err || "I couldn't hear that clearly. Hold the phone closer and try again, or type below." });
  }

  function stopAndSend() {
    if (srOnlyRef.current && liveSpeechRef.current) {
      try {
        liveSpeechRef.current.stop();
      } catch {}
      return;
    }
    if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") mediaRecRef.current.stop();
    else cleanupRecorder(true);
  }

  /* ---------------- ui helpers ---------------- */

  function close() {
    stopSpeech();
    if (recording) cleanupRecorder(true);
    setAiOpen(false);
    setShowSettings(false);
  }

  function setLang(l: Lang) {
    setVoiceLang(l);
    savePref("fs_coach_lang", l);
  }

  const hiUI = voiceLang === "hi";
  const suggestions = hiUI
    ? [savedPlan ? "आज का वर्कआउट?" : "फिट कैसे शुरू करूं?", "रात में क्या खाऊं?", "घुटने में दर्द"]
    : [
        savedPlan ? "Today's workout?" : "How do I start?",
        "What's for dinner?",
        "Protein today?"
      ];

  const welcome = hiUI
    ? `नमस्ते${profile.name ? " " + profile.name : ""}! क्या पूछना है?`
    : `Hi${profile.name ? " " + profile.name : ""}! What can I help with?`;

  return (
    <>
      {!aiOpen && (
        <button
          className="coach-fab"
          type="button"
          aria-label="Open the FitSaathi coach"
          onClick={() => {
            unlockAudio();
            setAiOpen(true);
          }}
        >
          <span className="fab-ico">
            <Sparkles size={20} />
          </span>
          Ask coach
        </button>
      )}

      {aiOpen && (
        <section className={`coach${fullscreen ? " full" : ""}`} role="dialog" aria-modal="false" aria-label="FitSaathi coach">
          <header className="coach-head">
            <div className="coach-id">
              <span className="coach-av">
                <Sparkles size={19} />
              </span>
              <div style={{ minWidth: 0 }}>
                <strong>FitSaathi Coach</strong>
                <span>{isPro ? "Pro, unlimited" : `${aiRemaining} of 3 free replies left today`}</span>
              </div>
            </div>
            <div className="lang-toggle" role="group" aria-label="Reply language">
              <button type="button" aria-pressed={voiceLang === "auto"} onClick={() => setLang("auto")} title="Reply in the language I use">
                Auto
              </button>
              <button type="button" aria-pressed={voiceLang === "hi"} onClick={() => setLang("hi")} lang="hi">
                हिं
              </button>
              <button type="button" aria-pressed={voiceLang === "en"} onClick={() => setLang("en")}>
                EN
              </button>
            </div>
            <button type="button" className="icon-btn" aria-label="Coach settings" aria-expanded={showSettings} onClick={() => setShowSettings(s => !s)}>
              <Settings2 size={18} />
            </button>
            <button type="button" className="icon-btn hide-sm" aria-label={fullscreen ? "Make coach smaller" : "Expand coach"} onClick={() => setFullscreen(v => !v)}>
              {fullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
            <button type="button" className="icon-btn" aria-label="Close coach" onClick={close}>
              <X size={20} />
            </button>
          </header>

          {showSettings && (
            <div className="panel-sunk" style={{ margin: "10px 12px 0", display: "grid", gap: 10, borderRadius: 16, padding: 12 }}>
              <div className="spread">
                <span className="small" style={{ fontWeight: 600 }}>
                  Speak replies to mic questions
                </span>
                <button
                  type="button"
                  className="btn btn-quiet btn-sm"
                  aria-pressed={autoVoice}
                  onClick={() => {
                    const nv = !autoVoice;
                    setAutoVoice(nv);
                    savePref("fs_coach_autovoice", nv ? "1" : "0");
                    if (!nv) stopSpeech();
                  }}
                >
                  {autoVoice ? <Volume2 size={15} /> : <VolumeX size={15} />} {autoVoice ? "On" : "Off"}
                </button>
              </div>
              <div className="spread">
                <span className="small" style={{ fontWeight: 600 }}>
                  Coach voice
                </span>
                <div className="lang-toggle" role="group" aria-label="Coach voice">
                  {(["female", "male"] as const).map(v => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={voiceKind === v}
                      onClick={() => {
                        setVoiceKind(v);
                        savePref("fs_coach_voice", v);
                      }}
                    >
                      {v === "female" ? "Female" : "Male"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="spread">
                <button
                  type="button"
                  className="link small"
                  onClick={() => {
                    unlockAudio();
                    speak(hiUI || voiceLang === "auto" ? "नमस्ते! मैं आपका फिटसाथी कोच हूँ। चलिए आज थोड़ा पसीना बहाते हैं।" : "Hi! I'm your FitSaathi coach. Let's get moving today.");
                  }}
                >
                  Test voice
                </button>
                <button
                  type="button"
                  className="link small"
                  onClick={() => {
                    stopSpeech();
                    histRef.current = [];
                    setMessages([]);
                    setShowSettings(false);
                    try {
                      localStorage.removeItem(storageKey);
                    } catch {}
                  }}
                >
                  <RotateCcw size={13} /> Clear chat
                </button>
              </div>
            </div>
          )}

          <div ref={listRef} className="coach-msgs" aria-live="polite">
            {!messages.length && (
              <div className="msg b">
                <div className="msg-bubble">{welcome}</div>
              </div>
            )}

            {messages.map(m => {
              if (m.quotaExceeded) {
                return (
                  <div key={m.id} className="msg b" style={{ maxWidth: "100%" }}>
                    <div className="care-msg consult">
                      <strong>That&apos;s today&apos;s 3 free replies.</strong>
                      <span className="small">Free replies reset at midnight. Pro gives you unlimited chat and voice in Hindi or English.</span>
                      <div className="care-links">
                        <button type="button" className="btn btn-accent btn-sm" onClick={() => openUpgrade("ai")}>
                          See Pro
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              if (m.triage) {
                const { res, hi } = m.triage;
                const key = res.mind ? "mind" : res.now ? "now" : res.lv;
                const copy = TRIAGE_COPY[hi ? "hi" : "en"][key];
                const physio = res.doc.includes("physio");
                return (
                  <div key={m.id} className="msg b" style={{ maxWidth: "100%" }}>
                    <div className={`care-msg ${res.lv}`} role="alert">
                      <strong>{copy[0]}</strong>
                      <span className="small">{copy[1]}</span>
                      <div className="care-links">
                        {res.now ? (
                          <a className="btn btn-danger btn-sm" href="tel:112">
                            <Phone size={14} /> Call 112
                          </a>
                        ) : null}
                        {res.mind ? (
                          <a className="btn btn-sm" href="tel:14416">
                            <Phone size={14} /> Tele-MANAS 14416
                          </a>
                        ) : null}
                        <Link className="btn btn-quiet btn-sm" href={`/experts?cat=${physio ? "physio" : "doctor"}`} onClick={close}>
                          {physio ? "Physios near me" : "Doctors near me"}
                        </Link>
                        <a className="btn btn-ghost btn-sm" href="https://esanjeevani.mohfw.gov.in/" target="_blank" rel="noopener noreferrer">
                          Free online doctor
                        </a>
                      </div>
                    </div>
                  </div>
                );
              }

              const speaking = speakingMsgId === m.id;
              const playingNote = playingVoiceId === m.id;
              const pending = m.text === "...";

              return (
                <div key={m.id} className={`msg ${m.who}`}>
                  {m.voiceAudio && (
                    <span className="vn-chip">
                      <button type="button" onClick={() => togglePlayVoiceNote(m.id, m.voiceAudio!)} aria-label={playingNote ? "Pause voice note" : "Play voice note"}>
                        {playingNote ? <Pause size={13} /> : <Play size={13} />}
                      </button>
                      Voice note, {formatSec(m.voiceDurationSec || 1)}
                    </span>
                  )}
                  {pending ? (
                    <div className="msg-bubble typing" aria-label="Coach is typing">
                      <i />
                      <i />
                      <i />
                    </div>
                  ) : (
                    <div className="msg-bubble">{m.text}</div>
                  )}

                  {m.who === "b" && !pending && (m.failed || m.matchedExercise || m.text) && (
                    <div className="msg-tools">
                      {m.failed ? (
                        <button type="button" className="txt" onClick={() => ask(m.failed!, false, undefined, m.id)}>
                          <RotateCcw size={13} /> Try again
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={speaking ? "txt" : "icon-btn"}
                          aria-label={speaking && voiceLoading ? "Preparing voice, tap to cancel" : speaking ? "Stop reading" : "Read aloud"}
                          title={speaking ? "Stop" : "Listen"}
                          onClick={() => {
                            unlockAudio();
                            speaking ? stopSpeech() : speak(m.text!, m.id);
                          }}
                        >
                          {speaking ? (
                            <>
                              {voiceLoading ? <Loader2 size={13} className="spin" aria-hidden="true" /> : <Square size={11} fill="currentColor" aria-hidden="true" />} Stop
                            </>
                          ) : (
                            <Volume2 size={15} aria-hidden="true" />
                          )}
                        </button>
                      )}
                      {m.matchedExercise && (
                        <>
                          <button type="button" className="txt" onClick={() => openDemoModal(m.matchedExercise!)}>
                            <Video size={13} /> {m.matchedExercise}
                          </button>
                          <button type="button" className="txt" onClick={() => openCoachModal(m.matchedExercise!)}>
                            <Camera size={13} /> Check form
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {transcribing && (
              <div className="msg u">
                <div className="msg-bubble typing" aria-label="Transcribing your voice note">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            )}
          </div>

          {!recording && messages.filter(m => m.who === "u").length < 2 && (
            <div className="coach-suggest">
              {suggestions.map(q => (
                <button key={q} type="button" onClick={() => ask(q)} disabled={busy}>
                  {q}
                </button>
              ))}
            </div>
          )}

          {recording ? (
            <div className="rec-bar">
              <button type="button" className="icon-btn" aria-label="Cancel recording" onClick={() => cleanupRecorder(true)}>
                <X size={20} />
              </button>
              <div className="rec-wave" aria-hidden="true">
                {levels.map((l, i) => (
                  <i key={i} style={{ height: `${Math.round(l * 100)}%` }} />
                ))}
              </div>
              <span className="rec-time" aria-live="off">
                {formatSec(recSec)}
              </span>
              <button type="button" className="send-btn" aria-label="Stop and send voice note" onClick={stopAndSend} style={{ background: "var(--sindoor)" }}>
                <Send size={18} />
              </button>
            </div>
          ) : (
            <form
              className="coach-input"
              onSubmit={e => {
                e.preventDefault();
                const v = input;
                setInput("");
                unlockAudio();
                ask(v);
              }}
            >
              <textarea
                ref={inputRef}
                rows={1}
                placeholder={hiUI ? "हिंदी, English या Hinglish में पूछिए" : "Ask in English, Hindi or Hinglish"}
                aria-label="Message the coach"
                value={input}
                onChange={e => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = Math.min(140, e.target.scrollHeight) + "px";
                }}
                onKeyDown={e => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    (e.currentTarget.form as HTMLFormElement)?.requestSubmit();
                  }
                }}
              />
              {input.trim() ? (
                <button className="send-btn" type="submit" aria-label="Send" disabled={busy}>
                  <Send size={18} />
                </button>
              ) : (
                <button type="button" className="mic-btn" aria-label="Record a voice question" disabled={transcribing || busy} onClick={startRecording}>
                  <Mic size={20} />
                </button>
              )}
            </form>
          )}
        </section>
      )}
    </>
  );
}
