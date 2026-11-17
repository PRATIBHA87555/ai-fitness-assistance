/* FitSaathi Personalization & AI Smart Connectivity */
(()=>{
  function initPersonalization() {
    let profile = {};
    let plan = null;
    try { profile = JSON.parse(localStorage.getItem("fs") || "{}"); } catch(e) {}
    try { plan = JSON.parse(localStorage.getItem("fs_plan") || "null"); } catch(e) {}

    const mount = document.getElementById("userWelcomeBanner");
    if (!mount) return;

    if (profile && profile.name) {
      const goalText = profile.goal ? profile.goal.toLowerCase() : "fitness";
      const kcalText = plan && plan.kcal ? `${plan.kcal} kcal/day` : "";
      const proText = plan && plan.pro ? `${plan.pro}g protein` : "";
      const daysText = profile.days ? `${profile.days} workout days/week` : "";
      
      mount.style.display = "block";
      mount.innerHTML = `
        <div class="card fs-personal-card">
          <div class="fs-personal-left">
            <span class="eyebrow" style="margin-bottom:4px">Personalized For You</span>
            <h3>Welcome back, ${escapeHtml(profile.name)}!</h3>
            <p class="lead" style="font-size:0.92rem;margin-top:2px">
              Current focus: <b>${goalText}</b> · ${daysText}${kcalText ? ` · Target: <b>${kcalText}</b> & <b>${proText}</b>` : ""}
            </p>
          </div>
          <div class="fs-personal-actions">
            <a class="btn" href="plan.html" style="padding:10px 20px;font-size:0.9rem">Go to Today's Plan ➔</a>
            <button type="button" class="btn ghost fs-ai-trigger" style="padding:10px 18px;font-size:0.9rem">💬 Ask AI Coach</button>
          </div>
        </div>
      `;

      const aiBtn = mount.querySelector(".fs-ai-trigger");
      if (aiBtn) {
        aiBtn.onclick = () => {
          const aiToggle = document.getElementById("aiB");
          if (aiToggle) aiToggle.click();
        };
      }
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  window.FSPersonalize = { init: initPersonalization };

  document.addEventListener("DOMContentLoaded", initPersonalization);
})();

