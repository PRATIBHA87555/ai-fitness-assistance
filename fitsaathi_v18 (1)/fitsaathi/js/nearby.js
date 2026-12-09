/* FitSaathi Live Location Tracker & Nearby Doctors / Physiotherapists / Gyms Finder */
(()=>{
  const LOC_KEY = "fs_last_loc";
  const esc = s => String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function ldLoc() {
    try { return JSON.parse(localStorage.getItem(LOC_KEY) || "null"); } catch { return null; }
  }
  function svLoc(o) {
    try { localStorage.setItem(LOC_KEY, JSON.stringify(o)); } catch {}
  }

  function renderWidget(selector) {
    const mount = document.querySelector(selector);
    if (!mount) return;

    let activeCat = "all";
    const saved = ldLoc();

    mount.innerHTML = `
      <div class="card fs-nearby-card">
        <div class="fs-nearby-head">
          <div>
            <span class="eyebrow" style="margin-bottom:6px">Live GPS + AI Local Finder</span>
            <h3>Real Doctors, Physiotherapists &amp; Gyms Near You</h3>
            <p class="lead" style="font-size:0.92rem;margin-top:4px">Detect your live location or enter your city/pincode to discover verified clinics, physios, and personal trainers nearby.</p>
          </div>
          <button type="button" class="btn" id="fsUseGpsBtn">📍 Use My Live Location</button>
        </div>

        <form id="fsCityForm" class="fs-nearby-bar">
          <input type="text" id="fsCityInput" class="search" placeholder="Or type city / pincode (e.g. Pune, Indiranagar, 110001)" value="${esc(saved?.city || "")}">
          <button type="submit" class="btn ghost">Find Nearby</button>
        </form>

        <div class="chips fs-nearby-cats" role="group" aria-label="Nearby Category">
          <button type="button" class="chip active" data-cat="all">All Nearby</button>
          <button type="button" class="chip" data-cat="doctor">🩺 Doctors &amp; Clinics</button>
          <button type="button" class="chip" data-cat="physio">🦴 Physiotherapists</button>
          <button type="button" class="chip" data-cat="trainer">🏋️ Personal Trainers</button>
          <button type="button" class="chip" data-cat="gym">💪 Gyms &amp; Studios</button>
        </div>

        <div id="fsNearbyStatus" class="fs-nearby-status"></div>
        <div id="fsNearbyAiTip"></div>
        <div id="fsNearbyResults" class="expgrid"></div>
      </div>
    `;

    const statusEl = mount.querySelector("#fsNearbyStatus");
    const aiTipEl = mount.querySelector("#fsNearbyAiTip");
    const resEl = mount.querySelector("#fsNearbyResults");
    const cityInput = mount.querySelector("#fsCityInput");

    async function searchNearby(payload) {
      statusEl.innerHTML = `<p class="lead" style="font-size:0.9rem">🔍 Searching real specialists &amp; gyms near you...</p>`;
      aiTipEl.innerHTML = "";
      resEl.innerHTML = "";

      let conds = [];
      try { conds = JSON.parse(localStorage.getItem("fs") || "{}").cond || []; } catch {}

      const headers = { "Content-Type": "application/json" };
      const tok = window.FSSync && FSSync.getToken();
      if (tok) headers.Authorization = "Bearer " + tok;

      try {
        const r = await fetch("/api/nearby-experts", {
          method: "POST",
          headers,
          body: JSON.stringify({ ...payload, category: activeCat, conditions: conds })
        });
        const j = await r.json();
        if (!r.ok) {
          statusEl.innerHTML = `<div class="note">${esc(j.error || "Could not fetch nearby places.")}</div>`;
          return;
        }

        svLoc({ city: j.city, lat: j.lat, lng: j.lng });
        if (j.city && !cityInput.value) cityInput.value = j.city;
        if (window.FSSync) {
          document.dispatchEvent(new CustomEvent("fs-location-updated", { detail: { city: j.city, lat: j.lat, lng: j.lng } }));
        }

        statusEl.innerHTML = `<p class="lead" style="font-size:0.88rem">📍 Showing <strong>${j.places.length}</strong> real places near <strong>${esc(j.city)}</strong> <span class="tag">${esc(j.source)}</span></p>`;

        if (j.aiTip) {
          aiTipEl.innerHTML = `<div class="note" style="margin-top:10px"><strong>🤖 FitSaathi AI Local Advice:</strong> ${esc(j.aiTip)}</div>`;
        }

        if (!j.places.length) {
          const mapsQuery = activeCat === "all" ? "physiotherapist gym clinic" : activeCat;
          resEl.innerHTML = `<div class="ex2" style="grid-column:1/-1"><strong>No OpenStreetMap tags found in immediate 6.5 km radius.</strong><small>Use Google Maps directly for live listings in ${esc(j.city)}:</small><div class="hbs"><a class="hb" target="_blank" rel="noopener" href="https://www.google.com/maps/search/${encodeURIComponent(mapsQuery + ' near ' + j.city)}">🗺️ Open in Google Maps</a></div></div>`;
          return;
        }

        resEl.innerHTML = j.places.map(p => `
          <div class="ex2 fs-nearby-item">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
              <b>${esc(p.name)}</b>
              ${p.distanceKm != null ? `<span class="tag">${p.distanceKm} km</span>` : ""}
            </div>
            <small>${esc(p.category)}${p.matchTag ? " · " + esc(p.matchTag) : ""}${p.rating ? " · " + esc(p.rating) : ""}</small>
            <small>${esc(p.address)}${p.hours ? " · 🕒 " + esc(p.hours) : ""}</small>
            <div class="hbs">
              <a class="hb" target="_blank" rel="noopener" href="${esc(p.mapsUrl)}">🗺️ Directions</a>
              ${p.phone ? `<a class="hb" href="tel:${esc(p.phone)}">📞 Call</a>` : ""}
              ${p.website ? `<a class="hb" target="_blank" rel="noopener" href="${esc(p.website)}">🌐 Website</a>` : ""}
            </div>
          </div>
        `).join("");
      } catch {
        const q = (cityInput.value.trim() || "me");
        statusEl.innerHTML = `<div class="note">Live search requires Vercel API. <a href="https://www.google.com/maps/search/${encodeURIComponent(activeCat + ' near ' + q)}" target="_blank" rel="noopener">Open Google Maps directly ➔</a></div>`;
      }
    }

    mount.querySelector("#fsUseGpsBtn").onclick = () => {
      if (!navigator.geolocation) {
        statusEl.innerHTML = `<div class="note">GPS not supported in this browser. Type your city above.</div>`;
        return;
      }
      statusEl.innerHTML = `<p class="lead" style="font-size:0.9rem">📡 Detecting your GPS coordinates...</p>`;
      navigator.geolocation.getCurrentPosition(
        pos => {
          cityInput.value = "";
          searchNearby({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          statusEl.innerHTML = `<div class="note">Location permission declined. Enter your city or pincode above instead!</div>`;
        },
        { enableHighAccuracy: false, timeout: 10000 }
      );
    };

    mount.querySelector("#fsCityForm").onsubmit = e => {
      e.preventDefault();
      const city = cityInput.value.trim();
      if (!city) return;
      searchNearby({ city });
    };

    mount.querySelectorAll(".fs-nearby-cats .chip").forEach(btn => {
      btn.onclick = () => {
        mount.querySelectorAll(".fs-nearby-cats .chip").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeCat = btn.dataset.cat;
        const cur = ldLoc();
        if (cur && cur.lat && cur.lng) searchNearby({ lat: cur.lat, lng: cur.lng, city: cur.city });
        else if (cityInput.value.trim()) searchNearby({ city: cityInput.value.trim() });
      };
    });

    if (saved && saved.lat && saved.lng) {
      searchNearby({ lat: saved.lat, lng: saved.lng, city: saved.city });
    }
  }

  window.FSNearby = { render: renderWidget };
})();
