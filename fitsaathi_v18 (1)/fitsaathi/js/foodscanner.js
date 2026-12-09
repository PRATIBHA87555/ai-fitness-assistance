/* FitSaathi AI Food Photo Calorie, Protein & Disease-Safe Scanner */
(()=>{
  const MEAL_LOG_KEY = "fs_meal_log";
  const SCAN_USAGE_KEY = "fs_scan_usage";
  const FREE_SCANS_PER_DAY = 2;

  const today = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const ld = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const esc = s => String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function getTodayMeals() {
    const all = ld(MEAL_LOG_KEY, {});
    return all[today()] || [];
  }

  function getTodayTotals() {
    const list = getTodayMeals();
    return list.reduce((acc, m) => {
      acc.kcal += Number(m.totals?.kcal || 0);
      acc.pro += Number(m.totals?.protein_g || 0);
      acc.carbs += Number(m.totals?.carbs_g || 0);
      return acc;
    }, { kcal: 0, pro: 0, carbs: 0 });
  }

  function getScanUsage() {
    const d = today();
    const u = ld(SCAN_USAGE_KEY, {});
    if (u.date !== d) return { date: d, count: 0 };
    return u;
  }

  function canScan() {
    if (window.FSPro && FSPro.isPro()) return true;
    return getScanUsage().count < FREE_SCANS_PER_DAY;
  }

  function recordScan() {
    if (window.FSPro && FSPro.isPro()) return;
    const u = getScanUsage();
    u.count += 1;
    sv(SCAN_USAGE_KEY, u);
  }

  function compressImage(file, maxW = 800) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image"));
        img.onload = () => {
          const scale = Math.min(1, maxW / img.width);
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const c = document.createElement("canvas");
          c.width = w; c.height = h;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL("image/jpeg", 0.78));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderScanner(selector) {
    const mount = document.querySelector(selector);
    if (!mount) return;

    const prof = ld("fs", {});
    const plan = ld("fs_plan", null);
    const targetKcal = Number(plan?.kcal || 2000);
    const targetPro = Number(plan?.pro || 80);

    const condOptions = [
      ["type1_diabetes", "Type 1 Diabetes"],
      ["type2_diabetes", "Type 2 Diabetes"],
      ["bp", "High BP"],
      ["thyroid", "Thyroid"],
      ["fat_loss", "Fat Loss (Excess Cal Check)"],
      ["muscle_gain", "Muscle Gain (Protein Check)"]
    ];

    const selectedConds = new Set();
    if (Array.isArray(prof.cond)) {
      if (prof.cond.includes("diabetes")) selectedConds.add("type2_diabetes");
      if (prof.cond.includes("bp")) selectedConds.add("bp");
      if (prof.cond.includes("thyroid")) selectedConds.add("thyroid");
    }
    if (prof.goal === "Lose weight") selectedConds.add("fat_loss");
    if (prof.goal === "Build muscle") selectedConds.add("muscle_gain");

    let currentImgData = "";
    let lastResult = null;
    let mealSlot = "Lunch";

    mount.innerHTML = `
      <div class="fs-scan-wrap">
        <div class="fs-scan-header">
          <span class="eyebrow">AI Vision Nutrition &amp; Clinical Guide</span>
          <h2>Snap Your Meal. Know Your Calories, Protein &amp; Safety.</h2>
          <p class="lead">Take a photo of your thali, bowl, or snack. AI identifies standard Indian portions (chapati, katori dal, rice), checks your daily goal, and flags risks for Diabetes, BP, or junk food.</p>
        </div>

        <div class="card fs-budget-bar" id="fsBudgetBar"></div>

        <div class="card fs-scan-card">
          <div class="fs-scan-controls">
            <div>
              <label class="fs-scan-lbl">1. Select Meal Time</label>
              <div class="chips fs-slot-chips" style="margin-top:6px">
                <button type="button" class="chip" data-slot="Breakfast">🌅 Breakfast</button>
                <button type="button" class="chip active" data-slot="Lunch">🍛 Lunch</button>
                <button type="button" class="chip" data-slot="Snack">☕ Snack</button>
                <button type="button" class="chip" data-slot="Dinner">🌙 Dinner</button>
              </div>
            </div>

            <div>
              <label class="fs-scan-lbl">2. Health &amp; Disease Focus (for personalized alerts)</label>
              <div class="chips fs-cond-chips" style="margin-top:6px">
                ${condOptions.map(([k, l]) => `<button type="button" class="chip ${selectedConds.has(k) ? "active" : ""}" data-c="${k}">${l}</button>`).join("")}
              </div>
            </div>

            <div>
              <label class="fs-scan-lbl">3. Capture Food Photo or Describe Plate</label>
              <div class="fs-cam-actions">
                <button type="button" class="btn fs-cam-btn" id="fsOpenLiveCam">🎥 Live Camera</button>
                <label class="btn ghost fs-cam-btn">
                  📸 Take Photo
                  <input type="file" id="fsFoodCamInput" accept="image/*" capture="environment" hidden>
                </label>
                <label class="btn ghost fs-cam-btn">
                  🖼️ Upload Gallery
                  <input type="file" id="fsFoodFileInput" accept="image/*" hidden>
                </label>
              </div>
              <div id="fsLiveCamWrap" class="fs-webcam-box" hidden>
                <video id="fsLiveCamVideo" playsinline muted autoplay></video>
                <div class="fs-webcam-btns">
                  <button type="button" class="btn" id="fsSnapLiveCam">📸 Capture &amp; Analyze</button>
                  <button type="button" class="btn ghost" id="fsStopLiveCam">Close Camera</button>
                </div>
              </div>
              <div id="fsPhotoPreviewWrap" class="fs-photo-preview" hidden>
                <img id="fsPhotoPreview" alt="Selected meal">
                <button type="button" class="fs-modal-close" id="fsClearPhoto" aria-label="Remove photo">×</button>
              </div>
              <form id="fsFoodForm" class="fs-food-desc-row">
                <input type="text" id="fsFoodNote" class="search" placeholder="Optional note or type food (e.g. 2 roti, 1 bowl dal, paneer)">
                <button type="submit" class="btn" id="fsAnalyzeBtn">✨ Analyze Meal</button>
              </form>
              <div class="fs-quick-presets">
                <small>Try instant Indian examples:</small>
                <button type="button" class="chip fs-preset-meal" data-txt="2 whole wheat chapati, 1 katori yellow dal tadka, 1 bowl steamed white rice, cucumber salad">🍛 2 Roti + Dal + Rice</button>
                <button type="button" class="chip fs-preset-meal" data-txt="100g paneer bhurji with 2 multigrain roti and 1 cup curd">🧀 Paneer Bhurji + 2 Roti</button>
                <button type="button" class="chip fs-preset-meal" data-txt="2 fried samosa with sweet imli chutney and 1 cup sweet milk masala chai">🥟 2 Samosa + Sweet Chai</button>
              </div>
            </div>
          </div>

          <div id="fsScanQuotaNote" class="fs-scan-quota"></div>
          <div id="fsScanResult"></div>
        </div>

        <div id="fsTodayMealsMount" style="margin-top:24px"></div>
      </div>
    `;

    const budgetEl = mount.querySelector("#fsBudgetBar");
    const quotaEl = mount.querySelector("#fsScanQuotaNote");
    const resEl = mount.querySelector("#fsScanResult");
    const mealsMount = mount.querySelector("#fsTodayMealsMount");
    const previewWrap = mount.querySelector("#fsPhotoPreviewWrap");
    const previewImg = mount.querySelector("#fsPhotoPreview");
    const noteInput = mount.querySelector("#fsFoodNote");

    function updateBudgetAndLogs() {
      const tot = getTodayTotals();
      const remKcal = Math.max(0, targetKcal - tot.kcal);
      const remPro = Math.max(0, targetPro - Math.round(tot.pro));
      const kcalPct = Math.min(100, Math.round((tot.kcal / targetKcal) * 100));
      const proPct = Math.min(100, Math.round((tot.pro / targetPro) * 100));
      const overKcal = tot.kcal > targetKcal;

      budgetEl.innerHTML = `
        <div class="fs-budget-grid">
          <div>
            <small>TODAY'S CALORIES</small>
            <div class="fs-budget-num ${overKcal ? "over" : ""}"><b>${tot.kcal}</b> / ${targetKcal} kcal</div>
            <div class="fs-water-bar-track"><div class="fs-water-bar-fill" style="width:${kcalPct}%;background:${overKcal ? "var(--bad)" : "var(--brand)"}"></div></div>
            <small>${overKcal ? `⚠️ ${tot.kcal - targetKcal} kcal over daily target` : `${remKcal} kcal remaining today`}</small>
          </div>
          <div>
            <small>TODAY'S PROTEIN</small>
            <div class="fs-budget-num"><b>${Math.round(tot.pro)}g</b> / ${targetPro}g</div>
            <div class="fs-water-bar-track"><div class="fs-water-bar-fill" style="width:${proPct}%;background:var(--good)"></div></div>
            <small>${remPro > 0 ? `${remPro}g protein still needed today` : `✓ Daily protein target met!`}</small>
          </div>
          <div>
            <small>CARBS LOGGED TODAY</small>
            <div class="fs-budget-num"><b>${Math.round(tot.carbs)}g</b></div>
            <small>Helpful for Diabetes carb tracking</small>
          </div>
        </div>
      `;

      const isPro = window.FSPro && FSPro.isPro();
      const left = Math.max(0, FREE_SCANS_PER_DAY - getScanUsage().count);
      quotaEl.innerHTML = isPro
        ? `<span class="tag">Pro ✦ Unlimited AI Food Scans</span>`
        : `<span class="tag">Free: ${left}/${FREE_SCANS_PER_DAY} AI photo scans left today</span>`;

      const meals = getTodayMeals();
      if (!meals.length) {
        mealsMount.innerHTML = "";
      } else {
        mealsMount.innerHTML = `
          <div class="card">
            <h3>Today's Logged Meals (${meals.length})</h3>
            ${meals.map((m, idx) => `
              <div class="row">
                <div>
                  <strong>${esc(m.mealSlot)}: ${esc(m.mealTitle)}</strong><br>
                  <small style="color:var(--muted)">${m.totals?.kcal || 0} kcal · ${m.totals?.protein_g || 0}g protein · ${m.totals?.carbs_g || 0}g carbs</small>
                </div>
                <button type="button" class="camb fs-del-meal" data-idx="${idx}" style="color:var(--bad);border-color:var(--line)">Remove</button>
              </div>
            `).join("")}
          </div>
        `;
        mealsMount.querySelectorAll(".fs-del-meal").forEach(btn => {
          btn.onclick = () => {
            const all = ld(MEAL_LOG_KEY, {});
            const d = today();
            if (Array.isArray(all[d])) {
              all[d].splice(parseInt(btn.dataset.idx, 10), 1);
              sv(MEAL_LOG_KEY, all);
              updateBudgetAndLogs();
            }
          };
        });
      }
    }

    async function handleFileSelect(file) {
      if (!file) return;
      try {
        currentImgData = await compressImage(file);
        previewImg.src = currentImgData;
        previewWrap.hidden = false;
      } catch {
        if (window.FSToast) FSToast.show("Could not load that image. Try another photo.", "⚠️", "warn");
      }
    }

    mount.querySelector("#fsFoodCamInput").onchange = e => handleFileSelect(e.target.files[0]);
    mount.querySelector("#fsFoodFileInput").onchange = e => handleFileSelect(e.target.files[0]);
    mount.querySelector("#fsClearPhoto").onclick = () => {
      currentImgData = "";
      previewImg.src = "";
      previewWrap.hidden = true;
    };

    let liveStream = null;
    const liveWrap = mount.querySelector("#fsLiveCamWrap");
    const liveVid = mount.querySelector("#fsLiveCamVideo");
    const stopCam = () => {
      if (liveStream) { liveStream.getTracks().forEach(t => t.stop()); liveStream = null; }
      liveWrap.hidden = true;
    };
    mount.querySelector("#fsOpenLiveCam").onclick = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (window.FSToast) FSToast.show("Use 'Take Photo' or 'Upload Gallery' on this device.", "📸", "warn");
        return;
      }
      try {
        liveStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        liveVid.srcObject = liveStream;
        liveWrap.hidden = false;
      } catch {
        if (window.FSToast) FSToast.show("Camera permission denied. Allow camera or upload a photo.", "⚠️", "warn");
      }
    };
    mount.querySelector("#fsStopLiveCam").onclick = stopCam;
    mount.querySelector("#fsSnapLiveCam").onclick = () => {
      if (!liveVid.videoWidth) return;
      const scale = Math.min(1, 800 / liveVid.videoWidth);
      const c = document.createElement("canvas");
      c.width = Math.round(liveVid.videoWidth * scale);
      c.height = Math.round(liveVid.videoHeight * scale);
      c.getContext("2d").drawImage(liveVid, 0, 0, c.width, c.height);
      currentImgData = c.toDataURL("image/jpeg", 0.78);
      previewImg.src = currentImgData;
      previewWrap.hidden = false;
      stopCam();
      runAnalysis();
    };

    mount.querySelectorAll(".fs-slot-chips .chip").forEach(c => {
      c.onclick = () => {
        mount.querySelectorAll(".fs-slot-chips .chip").forEach(x => x.classList.remove("active"));
        c.classList.add("active");
        mealSlot = c.dataset.slot;
      };
    });

    mount.querySelectorAll(".fs-cond-chips .chip").forEach(c => {
      c.onclick = () => {
        const k = c.dataset.c;
        if (selectedConds.has(k)) { selectedConds.delete(k); c.classList.remove("active"); }
        else { selectedConds.add(k); c.classList.add("active"); }
      };
    });

    mount.querySelectorAll(".fs-preset-meal").forEach(btn => {
      btn.onclick = () => {
        noteInput.value = btn.dataset.txt;
        runAnalysis();
      };
    });

    async function runAnalysis() {
      const mealText = noteInput.value.trim();
      if (!currentImgData && !mealText) {
        if (window.FSToast) FSToast.show("Take a photo or enter a food description first!", "📸", "warn");
        return;
      }
      if (!canScan()) {
        if (window.FSPro) FSPro.openUpgrade("ai");
        return;
      }

      const btn = mount.querySelector("#fsAnalyzeBtn");
      btn.disabled = true;
      btn.textContent = "Analyzing...";
      resEl.innerHTML = `<div class="note" style="margin-top:16px">🔍 FitSaathi Vision AI is identifying portions, calories, protein, carbs &amp; disease safety...</div>`;

      const tot = getTodayTotals();
      const headers = { "Content-Type": "application/json" };
      const tok = window.FSSync && FSSync.getToken();
      if (tok) headers.Authorization = "Bearer " + tok;

      try {
        const r = await fetch("/api/analyze-food", {
          method: "POST",
          headers,
          body: JSON.stringify({
            imageBase64: currentImgData,
            mealText,
            mealSlot,
            conditions: [...selectedConds],
            profile: {
              goal: prof.goal || "Stay fit",
              targetKcal,
              targetPro,
              consumedTodayKcal: tot.kcal,
              consumedTodayPro: Math.round(tot.pro)
            }
          })
        });
        const j = await r.json();
        btn.disabled = false;
        btn.textContent = "✨ Analyze Meal";

        if (!r.ok) {
          resEl.innerHTML = `<div class="note stop" style="margin-top:16px">${esc(j.error || "Could not analyze this photo.")}</div>`;
          return;
        }

        recordScan();
        lastResult = { ...j, mealSlot };
        updateBudgetAndLogs();
        renderAnalysisResult(j);
      } catch {
        btn.disabled = false;
        btn.textContent = "✨ Analyze Meal";
        resEl.innerHTML = `<div class="note stop" style="margin-top:16px">Network error while analyzing meal. Please try again.</div>`;
      }
    }

    function renderAnalysisResult(d) {
      const vClass = d.verdict === "great" ? "good" : d.verdict === "caution" ? "bad" : "warn";
      const t = d.totals || {};
      const itemsHtml = (d.items || []).map(it => `
        <div class="fs-scan-item">
          <div>
            <strong>${esc(it.name)}</strong> ${it.isJunk ? '<span class="fs-junk-tag">JUNK / FRIED</span>' : ""}
            <small>${esc(it.portion)} · GI: <b>${esc(it.gi || "medium")}</b></small>
          </div>
          <div class="fs-scan-item-nums">
            <b>${it.kcal} kcal</b>
            <small>${it.protein_g}g P · ${it.carbs_g}g C · ${it.fat_g}g F</small>
          </div>
        </div>
      `).join("");

      const alertsHtml = (d.diseaseAlerts || []).map(a => `
        <div class="hcard ${a.level === "bad" ? "emergency" : a.level === "warn" ? "" : "consult"}" style="margin:8px 0">
          <b>${a.level === "bad" ? "⚠️" : a.level === "warn" ? "🩺" : "✓"} ${esc(a.condition)}</b>
          <p>${esc(a.advice)}</p>
        </div>
      `).join("");

      resEl.innerHTML = `
        <div class="fs-scan-result-box">
          <div class="fs-scan-verdict ${vClass}">
            <div>
              <small>${esc(mealSlot.toUpperCase())} ANALYSIS</small>
              <h4>${esc(d.mealTitle)} — ${esc(d.verdictTitle)}</h4>
            </div>
            <button type="button" class="btn" id="fsLogScannedMeal">✓ Log Meal</button>
          </div>

          <div class="fs-food-macros" style="margin-top:14px">
            <div class="fs-macro-chip"><b>${t.kcal || 0}</b><span>Calories</span></div>
            <div class="fs-macro-chip pro"><b>${t.protein_g || 0}g</b><span>Protein</span></div>
            <div class="fs-macro-chip"><b>${t.carbs_g || 0}g</b><span>Carbs</span></div>
            <div class="fs-macro-chip"><b>${t.fat_g || 0}g</b><span>Fats</span></div>
          </div>

          <div class="fs-scan-items-list">${itemsHtml}</div>

          <div class="note" style="margin-top:12px">
            <strong>🎯 Goal &amp; Remaining Budget:</strong><br>${esc(d.goalFeedback)}
          </div>

          ${alertsHtml}

          ${d.smartUpgrade ? `<div class="note" style="background:color-mix(in srgb,var(--good) 12%,var(--card))"><strong>💡 Smart Indian Swap:</strong> ${esc(d.smartUpgrade)}</div>` : ""}

          <small style="display:block;color:var(--muted);margin-top:10px">
            Disclaimer: Nutrition estimates are approximate. For Type 1 / Type 2 Diabetes, verify carb counts and follow your doctor's prescribed insulin dosing protocol.
          </small>
        </div>
      `;

      mount.querySelector("#fsLogScannedMeal").onclick = async () => {
        if (!lastResult) return;
        const all = ld(MEAL_LOG_KEY, {});
        const dKey = today();
        all[dKey] = all[dKey] || [];
        all[dKey].unshift(lastResult);
        sv(MEAL_LOG_KEY, all);
        updateBudgetAndLogs();
        if (window.FSToast) FSToast.show(`✓ Logged ${lastResult.mealTitle} (${lastResult.totals?.kcal || 0} kcal)!`, "🍽️", "good");

        try {
          const hdr = { "Content-Type": "application/json" };
          const tok = window.FSSync && FSSync.getToken();
          if (tok) hdr.Authorization = "Bearer " + tok;
          await fetch("/api/analyze-food", {
            method: "POST",
            headers: hdr,
            body: JSON.stringify({ action: "log", meal: lastResult })
          });
        } catch {}
      };
    }

    mount.querySelector("#fsFoodForm").onsubmit = e => {
      e.preventDefault();
      runAnalysis();
    };

    updateBudgetAndLogs();
    document.addEventListener("fs-pro-updated", updateBudgetAndLogs);
  }

  window.FSFoodScanner = { render: renderScanner };
})();
