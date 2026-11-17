/* FitSaathi Workout Rest Timer: evidence-based rest interval coach with Web Audio synthesis */
(()=>{
  let totalSec = 60;
  let remainingSec = 60;
  let timerId = null;
  let isRunning = false;
  let audioCtx = null;

  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playAlertChime() {
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const notes = [659.25, 880, 1046.5]; // E5, A5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.14;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.25, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.38);
      });
    } catch(e) {}
    if (navigator.vibrate) {
      try { navigator.vibrate([120, 80, 200]); } catch(e) {}
    }
  }

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec < 10 ? "0" : ""}${sec}`;
  }

  function updateDisplay() {
    const numEl = document.getElementById("fsTimerNum");
    const ringEl = document.getElementById("fsTimerRingBar");
    const playBtn = document.getElementById("fsTimerToggle");
    if (!numEl) return;
    numEl.textContent = formatTime(remainingSec);
    if (ringEl) {
      const pct = totalSec > 0 ? (remainingSec / totalSec) : 0;
      const offset = 188.5 * (1 - pct);
      ringEl.style.strokeDashoffset = offset;
    }
    if (playBtn) {
      playBtn.innerHTML = isRunning ? "❚❚ Pause" : "▶ Start";
      playBtn.setAttribute("aria-label", isRunning ? "Pause rest timer" : "Start rest timer");
    }
  }

  function tick() {
    if (remainingSec > 0) {
      remainingSec--;
      updateDisplay();
      if (remainingSec === 0) {
        stopTimer();
        playAlertChime();
        if (window.FSToast) {
          FSToast.show("⏱️ Rest period complete! Ready for your next set.", "⚡", "good", 4500);
        }
      }
    } else {
      stopTimer();
    }
  }

  function startTimer() {
    getAudioCtx();
    if (remainingSec <= 0) remainingSec = totalSec;
    if (!isRunning) {
      isRunning = true;
      timerId = setInterval(tick, 1000);
      updateDisplay();
    }
  }

  function stopTimer() {
    if (timerId) clearInterval(timerId);
    timerId = null;
    isRunning = false;
    updateDisplay();
  }

  function resetTimer(newSec) {
    stopTimer();
    if (newSec != null) totalSec = newSec;
    remainingSec = totalSec;
    updateDisplay();
  }

  function adjustTimer(delta) {
    remainingSec = Math.max(5, remainingSec + delta);
    totalSec = Math.max(remainingSec, totalSec);
    updateDisplay();
  }

  function renderTimerUI() {
    if (document.getElementById("fsRestTimerWidget")) return;
    const widget = document.createElement("div");
    widget.id = "fsRestTimerWidget";
    widget.className = "fs-rest-timer collapsed";
    widget.innerHTML = `
      <div class="fs-timer-pill" id="fsTimerPill" title="Click to open Rest Interval Timer">
        <svg class="fs-timer-mini-ring" viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="16" class="fs-timer-bg-ring"/>
          <circle cx="20" cy="20" r="16" class="fs-timer-fg-ring" id="fsTimerRingBar" style="stroke-dasharray: 100.5; stroke-dashoffset: 0;"/>
        </svg>
        <div class="fs-timer-info">
          <span class="fs-timer-label">REST TIMER</span>
          <span class="fs-timer-time" id="fsTimerNum">1:00</span>
        </div>
        <button type="button" class="fs-timer-quick-btn" id="fsTimerToggle" aria-label="Start rest timer">▶</button>
        <button type="button" class="fs-timer-expand-btn" id="fsTimerExpand" aria-label="Expand timer controls">⚙</button>
      </div>
      <div class="fs-timer-panel" id="fsTimerPanel">
        <div class="fs-timer-panel-header">
          <strong>Rest Interval Coach</strong>
          <span class="fs-timer-science-note">Hypertrophy (60-90s) · Strength (120s)</span>
        </div>
        <div class="fs-timer-presets">
          <button type="button" class="fs-preset-chip" data-sec="30">30s <small>HIIT</small></button>
          <button type="button" class="fs-preset-chip active" data-sec="60">60s <small>Tone</small></button>
          <button type="button" class="fs-preset-chip" data-sec="90">90s <small>Build</small></button>
          <button type="button" class="fs-preset-chip" data-sec="120">120s <small>Heavy</small></button>
        </div>
        <div class="fs-timer-controls">
          <button type="button" class="fs-timer-adj" id="fsTimerSub15" title="Minus 15 seconds">-15s</button>
          <button type="button" class="fs-timer-reset" id="fsTimerReset">Reset</button>
          <button type="button" class="fs-timer-adj" id="fsTimerAdd15" title="Plus 15 seconds">+15s</button>
        </div>
      </div>
    `;
    document.body.appendChild(widget);

    const pill = document.getElementById("fsTimerPill");
    const expand = document.getElementById("fsTimerExpand");
    const toggle = document.getElementById("fsTimerToggle");
    const presets = widget.querySelectorAll(".fs-preset-chip");

    expand.onclick = (e) => {
      e.stopPropagation();
      widget.classList.toggle("collapsed");
    };

    pill.onclick = (e) => {
      if (e.target.closest("button")) return;
      widget.classList.toggle("collapsed");
    };

    toggle.onclick = (e) => {
      e.stopPropagation();
      if (isRunning) stopTimer();
      else startTimer();
    };

    presets.forEach(btn => {
      btn.onclick = () => {
        presets.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const s = parseInt(btn.dataset.sec, 10);
        resetTimer(s);
        startTimer();
      };
    });

    document.getElementById("fsTimerSub15").onclick = () => adjustTimer(-15);
    document.getElementById("fsTimerAdd15").onclick = () => adjustTimer(15);
    document.getElementById("fsTimerReset").onclick = () => resetTimer();
    updateDisplay();
  }

  window.FSRestTimer = {
    start: (sec) => {
      if (sec) resetTimer(sec);
      startTimer();
      const w = document.getElementById("fsRestTimerWidget");
      if (w) w.classList.remove("collapsed");
    },
    stop: stopTimer,
    promptRest: (sec = 60, exName = "exercise") => {
      resetTimer(sec);
      startTimer();
      if (window.FSToast) {
        FSToast.show(`🔥 Set logged! ${sec}s rest timer started. Breathe & recover.`, "⏱️", "good", 3500);
      }
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    // Only auto-render rest timer on plan and demo pages where exercise workouts take place
    if (location.pathname.includes("plan.html") || location.pathname.includes("demos.html")) {
      renderTimerUI();
    }
  });
})();

