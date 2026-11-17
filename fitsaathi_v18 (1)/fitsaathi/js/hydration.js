/* FitSaathi Hydration Tracker: evidence-based daily water management */
(()=>{
  const K = "fs_water";
  const day = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");

  function getTarget() {
    try {
      const p = JSON.parse(localStorage.getItem("fs") || "{}");
      const w = +p.weight;
      if (w >= 35 && w <= 200) {
        // Clinical guideline: ~35-40ml per kg of bodyweight, especially in active Indian climates
        return Math.min(4500, Math.max(2200, Math.round((w * 38) / 100) * 100));
      }
    } catch(e) {}
    return 2750; // default active adult baseline in ml
  }

  function getLogs() {
    try { return JSON.parse(localStorage.getItem(K) || "{}"); }
    catch(e) { return {}; }
  }

  function saveLogs(o) {
    try { localStorage.setItem(K, JSON.stringify(o)); }
    catch(e) {}
  }

  function getToday() {
    const l = getLogs();
    const d = day();
    return l[d] || 0;
  }

  function addWater(amount) {
    const l = getLogs();
    const d = day();
    const cur = l[d] || 0;
    const nxt = Math.max(0, cur + amount);
    l[d] = nxt;
    saveLogs(l);
    document.dispatchEvent(new CustomEvent("fs-water-updated", { detail: { current: nxt, target: getTarget() } }));
    if (window.FSToast && amount > 0) {
      const glasses = Math.round(nxt / 250);
      FSToast.show(`💧 +${amount} ml logged (${nxt} / ${getTarget()} ml · ~${glasses} glasses)`, "💧", "good", 2800);
    }
    updateAllCards();
    return nxt;
  }

  function resetToday() {
    const l = getLogs();
    delete l[day()];
    saveLogs(l);
    document.dispatchEvent(new CustomEvent("fs-water-updated", { detail: { current: 0, target: getTarget() } }));
    updateAllCards();
  }

  function getStatus(cur, target) {
    const pct = Math.round((cur / target) * 100);
    if (pct >= 100) return { msg: "🎉 Optimal hydration achieved! Great for recovery.", cls: "good" };
    if (pct >= 60) return { msg: "👍 Great pace. Keep sipping through the afternoon.", cls: "good" };
    if (pct >= 30) return { msg: "⏳ Building up! Grab a glass after every session.", cls: "warn" };
    return { msg: "💧 Start sipping early to maintain muscular power.", cls: "warn" };
  }

  function renderCard(selector) {
    const el = typeof selector === "string" ? document.querySelector(selector) : selector;
    if (!el) return;
    const cur = getToday();
    const target = getTarget();
    const pct = Math.min(100, Math.round((cur / target) * 100));
    const status = getStatus(cur, target);
    const C = 2 * Math.PI * 46;
    const offset = C * (1 - (pct / 100));

    el.innerHTML = `
      <div class="card fs-water-card">
        <div class="fs-water-head">
          <div>
            <span class="eyebrow" style="margin-bottom:6px">Hydration Health</span>
            <h3 style="margin-top:2px">Daily Water Intake</h3>
          </div>
          <span class="fs-water-pct-badge ${pct >= 100 ? 'done' : ''}">${pct}%</span>
        </div>
        <div class="fs-water-body">
          <div class="fs-water-dial">
            <svg class="ring" viewBox="0 0 110 110" style="width:96px;height:96px;margin:0">
              <circle cx="55" cy="55" r="46" stroke="var(--mint)" stroke-width="12" fill="none"/>
              <circle cx="55" cy="55" r="46" stroke="var(--brand)" stroke-width="12" stroke-linecap="round" fill="none"
                stroke-dasharray="${C}" stroke-dashoffset="${offset}" transform="rotate(-90 55 55)" style="transition:stroke-dashoffset .4s ease"/>
            </svg>
            <div class="fs-water-dial-center">
              <b>${(cur / 1000).toFixed(1)}</b>
              <span>/ ${(target / 1000).toFixed(1)} L</span>
            </div>
          </div>
          <div class="fs-water-details">
            <p class="fs-water-msg">${status.msg}</p>
            <div class="fs-water-bar-track">
              <div class="fs-water-bar-fill" style="width:${pct}%"></div>
            </div>
            <div class="fs-water-quick-btns">
              <button type="button" class="chip fs-w-btn" data-add="250">+250 ml <small>(Glass)</small></button>
              <button type="button" class="chip fs-w-btn" data-add="500">+500 ml <small>(Bottle)</small></button>
              <button type="button" class="chip fs-w-btn ghost" data-add="-250" title="Undo 250ml">-250</button>
            </div>
          </div>
        </div>
      </div>
    `;

    el.querySelectorAll(".fs-w-btn").forEach(btn => {
      btn.onclick = () => {
        const val = parseInt(btn.dataset.add, 10);
        addWater(val);
      };
    });
  }

  function updateAllCards() {
    document.querySelectorAll(".fs-water-card-container, #waterMount").forEach(el => renderCard(el));
  }

  window.FSHydration = {
    getToday,
    getTarget,
    addWater,
    resetToday,
    renderCard,
    updateAllCards
  };

  document.addEventListener("DOMContentLoaded", () => {
    updateAllCards();
  });
})();

