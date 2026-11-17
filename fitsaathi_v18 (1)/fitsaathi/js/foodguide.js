/* FitSaathi Indian Nutrition & High-Protein Food Guide */
(()=>{
  const FOODS = [
    { name: "Soya Chunks (Dry)", cat: "veg", pro: 52, kcal: 345, carb: 33, fat: 0.5, tag: "Super Protein", note: "Top plant protein. Boil and squeeze water thoroughly." },
    { name: "Paneer (Low Fat)", cat: "veg", pro: 25, kcal: 200, carb: 3, fat: 10, tag: "Low Carb", note: "Rich in slow-digesting casein protein, ideal for dinner." },
    { name: "Paneer (Standard)", cat: "veg", pro: 18, kcal: 265, carb: 4, fat: 20, tag: "Satiating", note: "Great protein source; monitor fats if on strict deficit." },
    { name: "Tofu (Soya Paneer)", cat: "veg", pro: 15, kcal: 120, carb: 2.5, fat: 6, tag: "Lean Veg", note: "Zero cholesterol, lower calorie alternative to paneer." },
    { name: "Moong Dal (Yellow/Green)", cat: "veg", pro: 24, kcal: 347, carb: 60, fat: 1.2, tag: "Gut Friendly", note: "Easy to digest; combine with roti/rice for full amino acid profile." },
    { name: "Sprouts (Moong/Chana)", cat: "veg", pro: 9, kcal: 95, carb: 19, fat: 0.6, tag: "Micronutrients", note: "Enzyme-rich; add lemon and rock salt for a digestive snack." },
    { name: "Roasted Chana (Bengal Gram)", cat: "snack", pro: 19, kcal: 355, carb: 58, fat: 5, tag: "Desk Snack", note: "High satiety and fiber, excellent afternoon energy." },
    { name: "Sattu (Roasted Gram Flour)", cat: "veg", pro: 20, kcal: 380, carb: 64, fat: 5, tag: "Traditional", note: "Natural Indian protein shake. Mix with chilled water, lemon & jeera." },
    { name: "Roasted Makhana (Foxnuts)", cat: "snack", pro: 9.7, kcal: 347, carb: 76, fat: 0.1, tag: "Low Fat", note: "High calcium and magnesium, ideal guilt-free crunch." },
    { name: "Hung Curd / Greek Yogurt", cat: "veg", pro: 10, kcal: 85, carb: 4, fat: 3, tag: "Probiotic", note: "Strained dahi; supports gut microbiome and muscle recovery." },
    { name: "Whole Eggs (2 large ~100g)", cat: "egg", pro: 13, kcal: 145, carb: 1, fat: 10, tag: "Complete Bio", note: "Perfect amino acid score, rich in choline and Vitamin D3." },
    { name: "Egg Whites (~3 whites)", cat: "egg", pro: 11, kcal: 52, carb: 0.7, fat: 0.2, tag: "Pure Protein", note: "Virtually pure protein and zero fat; best for rapid lean deficit." },
    { name: "Chicken Breast (Boneless)", cat: "nonveg", pro: 31, kcal: 165, carb: 0, fat: 3.6, tag: "Lean Meat", note: "Highest protein density, easily seasoned with tandoori spices." },
    { name: "Rohu / Katla (Freshwater Fish)", cat: "nonveg", pro: 20, kcal: 110, carb: 0, fat: 2.5, tag: "Omega-3", note: "Light and lean freshwater staple; bake, grill or light curry." },
    { name: "Prawns / Shrimp", cat: "nonveg", pro: 24, kcal: 99, carb: 0.2, fat: 0.3, tag: "Ultra Lean", note: "Extremely high protein-to-calorie ratio, cook lightly." }
  ];

  const SWAPS = [
    { bad: "Fried Samosa (260 kcal · 3g pro)", good: "Moong Dal Chilla with Mint Chutney (160 kcal · 12g pro)", why: "Saves 100 kcal of trans fats and quadruples protein." },
    { bad: "Aloo Bhujia / Sev (560 kcal · 6g pro)", good: "Roasted Makhana + Peanuts (320 kcal · 14g pro)", why: "Dramatically cuts inflammatory refined seed oil and boosts calcium." },
    { bad: "Plain White Rice & Aloo Sabzi", good: "Brown Rice + Soya Chunk Bhurji", why: "Adds complete essential amino acids and stabilizes post-meal insulin spikes." },
    { bad: "Packaged Sweet Biscuits with Chai", good: "Sattu Chilled Shake with Lemon & Mint", why: "Zero refined white sugar, provides sustained natural energy." }
  ];

  function renderFoodGuide(targetSelector) {
    const el = document.querySelector(targetSelector);
    if (!el) return;

    let activeFilter = "all";
    let searchQuery = "";
    let isExpanded = false;
    const INITIAL_LIMIT = 4;

    function filterData() {
      return FOODS.filter(f => {
        const matchesCat = activeFilter === "all" || 
                           (activeFilter === "pro" && f.pro >= 15) || 
                           (activeFilter === f.cat);
        const matchesQ = !searchQuery || f.name.toLowerCase().includes(searchQuery.toLowerCase()) || f.note.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCat && matchesQ;
      });
    }

    function renderList() {
      const listEl = el.querySelector(".fs-food-grid");
      const moreWrap = el.querySelector(".fs-food-more-wrap");
      if (!listEl) return;
      const filtered = filterData();

      if (!filtered.length) {
        listEl.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;padding:32px"><p class="lead">No foods found matching "${searchQuery}". Try searching for 'soya', 'paneer' or 'egg'.</p></div>`;
        if (moreWrap) moreWrap.style.display = "none";
        return;
      }

      const itemsToShow = (isExpanded || searchQuery) ? filtered : filtered.slice(0, INITIAL_LIMIT);

      listEl.innerHTML = itemsToShow.map(item => `
        <div class="card fs-food-item">
          <div class="fs-food-item-head">
            <span class="fs-food-tag">${item.tag}</span>
            <span class="fs-food-cat-pill cat-${item.cat}">${item.cat.toUpperCase()}</span>
          </div>
          <h4>${item.name}</h4>
          <p class="fs-food-note">${item.note}</p>
          <div class="fs-food-macros">
            <div class="fs-macro-chip pro"><b>${item.pro}g</b><span>Protein</span></div>
            <div class="fs-macro-chip"><b>${item.kcal}</b><span>Calories</span></div>
            <div class="fs-macro-chip"><b>${item.carb}g</b><span>Carbs</span></div>
            <div class="fs-macro-chip"><b>${item.fat}g</b><span>Fats</span></div>
          </div>
          <div class="fs-food-footer">
            <small>per 100g raw portion</small>
            <span class="fs-food-eff">${Math.round((item.pro / item.kcal) * 100)}% protein efficiency</span>
          </div>
        </div>
      `).join("");

      if (moreWrap) {
        if (filtered.length <= INITIAL_LIMIT || searchQuery) {
          moreWrap.style.display = "none";
        } else {
          moreWrap.style.display = "flex";
          const btn = moreWrap.querySelector(".fs-food-more-btn");
          if (btn) {
            btn.innerHTML = isExpanded 
              ? `Show Less ▴` 
              : `View All ${filtered.length} Foods ▾`;
          }
        }
      }
    }

    el.innerHTML = `
      <div class="fs-food-guide-wrap">
        <div class="fs-food-guide-header">
          <span class="eyebrow">Indian Nutrition Intelligence</span>
          <h2>High-Protein Indian Food &amp; Smart Swaps</h2>
          <p class="lead">Hitting your protein goals in India is simple when you know the numbers. Browse high-protein vegetarian, eggetarian and lean staples.</p>
        </div>

        <div class="fs-food-toolbar">
          <input type="search" class="search fs-food-search" placeholder="Search food, e.g. paneer, soya, dal..." aria-label="Search Indian foods">
          <div class="chips fs-food-filter-chips" role="group" aria-label="Filter food type">
            <button type="button" class="chip active" data-filter="all">All Foods (15)</button>
            <button type="button" class="chip" data-filter="pro">High Protein (≥15g)</button>
            <button type="button" class="chip" data-filter="veg">Pure Veg</button>
            <button type="button" class="chip" data-filter="egg">Eggs</button>
            <button type="button" class="chip" data-filter="nonveg">Non-Veg</button>
            <button type="button" class="chip" data-filter="snack">Healthy Snacks</button>
          </div>
        </div>

        <div class="fs-food-grid"></div>
        <div class="fs-food-more-wrap" style="display:flex;justify-content:center;margin-top:20px">
          <button type="button" class="btn ghost fs-food-more-btn" style="border-radius:999px;padding:10px 24px;font-size:0.9rem">View All Foods ▾</button>
        </div>

        <div class="fs-swaps-section">
          <h3>⚡ Smart Indian Kitchen Swaps for Fat Loss &amp; Health</h3>
          <div class="fs-swaps-grid">
            ${SWAPS.map(s => `
              <div class="card fs-swap-card">
                <div class="fs-swap-bad"><span class="fs-swap-label bad">INSTEAD OF</span><p>${s.bad}</p></div>
                <div class="fs-swap-arrow">➔</div>
                <div class="fs-swap-good"><span class="fs-swap-label good">UPGRADE TO</span><p><strong>${s.good}</strong></p></div>
                <div class="fs-swap-why"><small>💡 ${s.why}</small></div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;

    const searchInput = el.querySelector(".fs-food-search");
    searchInput.oninput = (e) => {
      searchQuery = e.target.value.trim();
      renderList();
    };

    el.querySelectorAll(".fs-food-filter-chips .chip").forEach(chip => {
      chip.onclick = () => {
        el.querySelectorAll(".fs-food-filter-chips .chip").forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        activeFilter = chip.dataset.filter;
        renderList();
      };
    });

    const moreBtn = el.querySelector(".fs-food-more-btn");
    if (moreBtn) {
      moreBtn.onclick = () => {
        isExpanded = !isExpanded;
        renderList();
      };
    }

    renderList();
  }

  window.FSFoodGuide = {
    render: renderFoodGuide,
    getFoods: () => FOODS,
    getSwaps: () => SWAPS
  };
})();

