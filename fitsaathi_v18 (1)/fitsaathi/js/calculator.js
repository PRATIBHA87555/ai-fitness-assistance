/* FitSaathi Instant Health & Fitness Calculators: TDEE, Macros, Heart Rate Zones, Asian BMI */
(()=>{
  function renderCalculator(targetSelector) {
    const el = document.querySelector(targetSelector);
    if (!el) return;

    let userState = {
      gender: "Male",
      age: 26,
      height: 172,
      weight: 68,
      activity: 1.375, // Light movement
      goal: "cut" // cut, maintain, bulk
    };

    try {
      const saved = JSON.parse(localStorage.getItem("fs") || "{}");
      if (saved.gender) userState.gender = saved.gender;
      if (saved.age) userState.age = +saved.age;
      if (saved.height) userState.height = +saved.height;
      if (saved.weight) userState.weight = +saved.weight;
    } catch(e) {}

    let currentTab = "tdee"; // tdee, hr, bmi

    function calcTDEE() {
      const w = userState.weight;
      const h = userState.height;
      const a = userState.age;
      const bmr = 10 * w + 6.25 * h - 5 * a + (userState.gender === "Male" ? 5 : userState.gender === "Female" ? -161 : -78);
      const tdee = Math.round(bmr * userState.activity);
      let targetKcal = tdee;
      if (userState.goal === "cut") targetKcal = Math.max(userState.gender === "Male" ? 1500 : 1200, tdee - 450);
      else if (userState.goal === "bulk") targetKcal = tdee + 300;

      const pro = Math.round(w * (userState.goal === "bulk" ? 1.8 : 1.6));
      const fat = Math.round((targetKcal * 0.25) / 9);
      const carb = Math.round((targetKcal - pro * 4 - fat * 9) / 4);

      return { bmr: Math.round(bmr), tdee, targetKcal, pro, fat, carb };
    }

    function calcHR() {
      // Tanaka formula: 208 - (0.7 * age)
      const maxHR = Math.round(208 - 0.7 * userState.age);
      const zones = [
        { z: "Zone 1", name: "Warm-up / Recovery", pct: "50–60%", lo: Math.round(maxHR * 0.50), hi: Math.round(maxHR * 0.60), desc: "Gentle brisk walk, dynamic mobility, active recovery." },
        { z: "Zone 2", name: "Fat Burning / Base", pct: "60–70%", lo: Math.round(maxHR * 0.60), hi: Math.round(maxHR * 0.70), desc: "Optimal fat oxidation, conversational pace, builds mitochondrial density." },
        { z: "Zone 3", name: "Aerobic Cardio", pct: "70–80%", lo: Math.round(maxHR * 0.70), hi: Math.round(maxHR * 0.80), desc: "Moderate tempo, increases cardiac output and lung capacity." },
        { z: "Zone 4", name: "Anaerobic / Threshold", pct: "80–90%", lo: Math.round(maxHR * 0.80), hi: Math.round(maxHR * 0.90), desc: "Hard intervals, improves lactate clearance, high calorie afterburn." },
        { z: "Zone 5", name: "Maximum Effort / VO2", pct: "90–100%", lo: Math.round(maxHR * 0.90), hi: maxHR, desc: "Sprints, maximum power output, sustainable for short bursts." }
      ];
      return { maxHR, zones };
    }

    function calcBMI() {
      const hM = userState.height / 100;
      const bmi = +(userState.weight / (hM * hM)).toFixed(1);
      // WHO Asian Classification:
      // < 18.5 Underweight, 18.5–22.9 Healthy, 23.0–24.9 Overweight, >= 25.0 Obese
      let cat = "Healthy weight", color = "var(--good)", advice = "Your weight is within the optimal Asian health range.";
      if (bmi < 18.5) {
        cat = "Underweight";
        color = "var(--warn)";
        advice = "Focus on nutrient-dense calorie surplus and progressive strength training.";
      } else if (bmi >= 25.0) {
        cat = "Obese range";
        color = "var(--bad)";
        advice = "Aim for a moderate 400 kcal deficit, daily steps, and low-impact strength work.";
      } else if (bmi >= 23.0) {
        cat = "Overweight range";
        color = "var(--warn)";
        advice = "Slight calorie deficit and resistance training will bring you to ideal range.";
      }
      const idealLo = +(18.5 * hM * hM).toFixed(0);
      const idealHi = +(22.9 * hM * hM).toFixed(0);
      return { bmi, cat, color, advice, idealLo, idealHi };
    }

    function render() {
      const tdeeData = calcTDEE();
      const hrData = calcHR();
      const bmiData = calcBMI();

      el.innerHTML = `
        <div class="fs-calc-wrap">
          <div class="fs-calc-head">
            <span class="eyebrow">Interactive Fitness Tools</span>
            <h2>Instant Body &amp; Calorie Calculator</h2>
            <p class="lead">Get your scientifically backed numbers instantly. No guesswork, tailored for Asian body composition.</p>
            
            <div class="tabs fs-calc-nav" role="tablist">
              <button type="button" class="chip ${currentTab === 'tdee' ? 'active' : ''}" data-tab="tdee">🔥 TDEE &amp; Macros</button>
              <button type="button" class="chip ${currentTab === 'hr' ? 'active' : ''}" data-tab="hr">❤️ Heart Rate Zones</button>
              <button type="button" class="chip ${currentTab === 'bmi' ? 'active' : ''}" data-tab="bmi">⚖️ Asian BMI Gauge</button>
            </div>
          </div>

          <div class="card fs-calc-body">
            <!-- Left Input Panel -->
            <div class="fs-calc-inputs">
              <div class="fs-input-grid">
                <div class="fld">
                  <label>Gender</label>
                  <div class="chips" style="margin-top:4px">
                    <button type="button" class="chip ${userState.gender==='Male'?'active':''}" data-field="gender" data-val="Male">Male</button>
                    <button type="button" class="chip ${userState.gender==='Female'?'active':''}" data-field="gender" data-val="Female">Female</button>
                  </div>
                </div>
                <div class="fld">
                  <label for="calcAge">Age: <b>${userState.age} yrs</b></label>
                  <input type="range" id="calcAge" min="15" max="80" value="${userState.age}">
                </div>
                <div class="fld">
                  <label for="calcHt">Height: <b>${userState.height} cm</b></label>
                  <input type="range" id="calcHt" min="130" max="215" value="${userState.height}">
                </div>
                <div class="fld">
                  <label for="calcWt">Weight: <b>${userState.weight} kg</b></label>
                  <input type="range" id="calcWt" min="35" max="160" value="${userState.weight}">
                </div>
              </div>

              ${currentTab === 'tdee' ? `
                <div class="fld" style="margin-top:16px">
                  <label>Daily Activity Level</label>
                  <select id="calcAct" class="fs-calc-select" style="margin-top:6px">
                    <option value="1.2" ${userState.activity===1.2?'selected':''}>Sedentary (Desk job, little movement)</option>
                    <option value="1.375" ${userState.activity===1.375?'selected':''}>Lightly Active (1-3 light workout days)</option>
                    <option value="1.55" ${userState.activity===1.55?'selected':''}>Moderately Active (3-5 strength days)</option>
                    <option value="1.725" ${userState.activity===1.725?'selected':''}>Very Active (6+ intense days or physical job)</option>
                  </select>
                </div>
                <div class="fld" style="margin-top:14px">
                  <label>Your Goal</label>
                  <div class="chips" style="margin-top:6px">
                    <button type="button" class="chip ${userState.goal==='cut'?'active':''}" data-goal="cut">Fat Loss (-450 kcal)</button>
                    <button type="button" class="chip ${userState.goal==='maintain'?'active':''}" data-goal="maintain">Maintain Fitness</button>
                    <button type="button" class="chip ${userState.goal==='bulk'?'active':''}" data-goal="bulk">Muscle Gain (+300 kcal)</button>
                  </div>
                </div>
              ` : ''}
            </div>

            <!-- Right Results Panel -->
            <div class="fs-calc-results">
              ${currentTab === 'tdee' ? `
                <div class="fs-result-card">
                  <span class="fs-res-title">Target Daily Energy</span>
                  <div class="fs-res-big">${tdeeData.targetKcal} <span>kcal / day</span></div>
                  <p class="fs-res-sub">Maintenance TDEE: <b>${tdeeData.tdee} kcal</b> · Basal BMR: <b>${tdeeData.bmr} kcal</b></p>
                  
                  <div class="fs-macro-split">
                    <div class="fs-macro-box pro">
                      <b>${tdeeData.pro} g</b>
                      <span>Protein (4 kcal/g)</span>
                      <small>${Math.round((tdeeData.pro*4/tdeeData.targetKcal)*100)}% calories</small>
                    </div>
                    <div class="fs-macro-box carb">
                      <b>${tdeeData.carb} g</b>
                      <span>Carbs (4 kcal/g)</span>
                      <small>${Math.round((tdeeData.carb*4/tdeeData.targetKcal)*100)}% calories</small>
                    </div>
                    <div class="fs-macro-box fat">
                      <b>${tdeeData.fat} g</b>
                      <span>Fats (9 kcal/g)</span>
                      <small>${Math.round((tdeeData.fat*9/tdeeData.targetKcal)*100)}% calories</small>
                    </div>
                  </div>
                  <a class="btn" href="plan.html" style="margin-top:18px;width:100%;text-align:center">Generate Full Custom Plan ➔</a>
                </div>
              ` : currentTab === 'hr' ? `
                <div class="fs-result-card">
                  <span class="fs-res-title">Estimated Maximum Heart Rate</span>
                  <div class="fs-res-big">${hrData.maxHR} <span>BPM</span></div>
                  <p class="fs-res-sub">Calculated via Tanaka Formula [208 - (0.7 × Age)]</p>

                  <div class="fs-hr-zones-list">
                    ${hrData.zones.map(z => `
                      <div class="fs-hr-zone-row">
                        <div class="fs-hr-zone-badge">${z.z}</div>
                        <div class="fs-hr-zone-info">
                          <strong>${z.name} (${z.pct})</strong>
                          <small>${z.desc}</small>
                        </div>
                        <div class="fs-hr-zone-bpm"><b>${z.lo}–${z.hi}</b><span>BPM</span></div>
                      </div>
                    `).join("")}
                  </div>
                </div>
              ` : `
                <div class="fs-result-card">
                  <span class="fs-res-title">Body Mass Index (Asian Reference)</span>
                  <div class="fs-res-big" style="color:${bmiData.color}">${bmiData.bmi} <span style="font-size:1.2rem;color:var(--ink)">${bmiData.cat}</span></div>
                  <div class="note" style="margin:14px 0">
                    <p><b>Healthy weight for ${userState.height} cm:</b> ${bmiData.idealLo} kg to ${bmiData.idealHi} kg.</p>
                    <small style="margin-top:4px;display:block">${bmiData.advice}</small>
                  </div>
                  <p class="lead" style="font-size:.86rem;margin-top:10px">Note: The WHO Asian BMI cutoff categorizes overweight at ≥ 23.0 (vs 25.0 global) due to higher abdominal adiposity risks in South Asian populations.</p>
                  <a class="btn" href="plan.html" style="margin-top:18px;width:100%;text-align:center">Build Safe Plan for My BMI ➔</a>
                </div>
              `}
            </div>
          </div>
        </div>
      `;

      // Attach event listeners
      el.querySelectorAll(".fs-calc-nav button").forEach(btn => {
        btn.onclick = () => {
          currentTab = btn.dataset.tab;
          render();
        };
      });

      const ageSlider = el.querySelector("#calcAge");
      const htSlider = el.querySelector("#calcHt");
      const wtSlider = el.querySelector("#calcWt");

      if (ageSlider) ageSlider.oninput = (e) => { userState.age = +e.target.value; render(); };
      if (htSlider) htSlider.oninput = (e) => { userState.height = +e.target.value; render(); };
      if (wtSlider) wtSlider.oninput = (e) => { userState.weight = +e.target.value; render(); };

      el.querySelectorAll("[data-field='gender']").forEach(btn => {
        btn.onclick = () => { userState.gender = btn.dataset.val; render(); };
      });

      el.querySelectorAll("[data-goal]").forEach(btn => {
        btn.onclick = () => { userState.goal = btn.dataset.goal; render(); };
      });

      const actSelect = el.querySelector("#calcAct");
      if (actSelect) {
        actSelect.onchange = (e) => { userState.activity = parseFloat(e.target.value); render(); };
      }
    }

    render();
  }

  window.FSCalculator = {
    render: renderCalculator
  };
})();

