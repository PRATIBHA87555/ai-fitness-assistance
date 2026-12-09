/* FitSaathi Phase 2 & 3: Freemium Hook-Habit-Paywall Engine & Razorpay Checkout */
(()=>{
  const USAGE_KEY = "fs_usage";
  const PRO_KEY = "fs_pro";
  const AI_FREE_LIMIT = 3;
  const CAM_FREE_LIMIT = 2;

  const FREE_EXERCISES = new Set([
    "Bodyweight squat",
    "Glute bridge",
    "Reverse lunge",
    "Incline push-ups (hands on a table)",
    "Plank",
    "Wall angels",
    "Warm-up: marching, arm and hip circles",
    "Cool-down stretching"
  ]);

  const today = () => new Date().toISOString().slice(0, 10);
  const ld = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  function getUsage() {
    const d = today();
    const u = ld(USAGE_KEY, {});
    if (u.date !== d) return { date: d, ai: 0, cam: 0, previewUsed: false };
    return u;
  }

  function isPro() {
    if (window.FSSync && FSSync.isPro()) return true;
    const p = ld(PRO_KEY, null);
    if (p && p.active) {
      if (!p.expiresAt || new Date(p.expiresAt) > new Date()) return true;
    }
    return false;
  }

  function aiRemaining() {
    if (isPro()) return 999;
    return Math.max(0, AI_FREE_LIMIT - getUsage().ai);
  }

  function camRemaining() {
    if (isPro()) return 999;
    return Math.max(0, CAM_FREE_LIMIT - getUsage().cam);
  }

  function recordAiUse() {
    if (isPro()) return true;
    const u = getUsage();
    if (u.ai >= AI_FREE_LIMIT) return false;
    u.ai += 1;
    sv(USAGE_KEY, u);
    return true;
  }

  function recordCamUse() {
    if (isPro()) return true;
    const u = getUsage();
    if (u.cam >= CAM_FREE_LIMIT) return false;
    u.cam += 1;
    sv(USAGE_KEY, u);
    return true;
  }

  function canAccessExercise(name) {
    if (isPro()) return true;
    return FREE_EXERCISES.has(name);
  }

  function hasPreviewToday() {
    return !getUsage().previewUsed;
  }

  function consumePreview() {
    const u = getUsage();
    u.previewUsed = true;
    sv(USAGE_KEY, u);
  }

  function loadRazorpayScript() {
    return new Promise((resolve, reject) => {
      if (window.Razorpay) return resolve(true);
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = () => resolve(true);
      s.onerror = () => reject(new Error("Could not load Razorpay Checkout"));
      document.head.appendChild(s);
    });
  }

  function ensureUpgradeModal() {
    if (document.getElementById("fsProDlg")) return;
    document.body.insertAdjacentHTML("beforeend", `
      <dialog id="fsProDlg" class="fs-modal fs-pro-modal">
        <div class="fs-modal-head">
          <div>
            <span class="eyebrow" style="margin-bottom:4px">FitSaathi Pro Membership</span>
            <h3 id="fsProTitle">Unlock Your Full AI Fitness Coach</h3>
          </div>
          <button type="button" class="fs-modal-close" id="fsProClose" aria-label="Close">×</button>
        </div>
        <div id="fsProBody"></div>
      </dialog>
    `);
    const dlg = document.getElementById("fsProDlg");
    document.getElementById("fsProClose").onclick = () => dlg.close();
    dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
  }

  let activeCoupon = null;

  async function redeemCoupon(rawCode) {
    const code = String(rawCode || "").trim().toUpperCase();
    if (!code) return { ok: false, error: "Enter a coupon code first." };
    const token = window.FSSync && FSSync.getToken();
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;

    try {
      const r = await fetch("/api/redeem-coupon", {
        method: "POST",
        headers,
        body: JSON.stringify({ code })
      });
      const j = await r.json();
      if (!r.ok) return { ok: false, error: j.error || "Invalid coupon code." };

      if (j.freeBypass) {
        sv(PRO_KEY, { active: true, planId: j.planId || "pro_yearly", expiresAt: j.expiresAt, coupon: code });
        const demoUser = ld("fs_demo_user", null);
        if (demoUser) { demoUser.tier = "pro"; demoUser.pro_expires_at = j.expiresAt; sv("fs_demo_user", demoUser); }
        if (window.FSSync) FSSync.refreshNav();
        document.dispatchEvent(new CustomEvent("fs-pro-updated", { detail: { active: true } }));
        if (window.FSToast) FSToast.show(`🎉 Coupon ${code} applied! Pro unlocked free for ${j.durationDays} days.`, "🎟️", "good", 4500);
        const dlg = document.getElementById("fsProDlg");
        if (dlg && dlg.open) dlg.close();
        return { ok: true, freeBypass: true, data: j };
      }

      activeCoupon = { code, discountPct: j.discountPct };
      if (window.FSToast) FSToast.show(`🎟️ ${j.discountPct}% discount applied!`, "✓", "good");
      return { ok: true, freeBypass: false, discountPct: j.discountPct };
    } catch {
      return { ok: false, error: "Could not verify coupon. Check internet connection." };
    }
  }

  async function startCheckout(planId, onSuccess) {
    const user = window.FSSync && FSSync.getUser();
    const token = window.FSSync && FSSync.getToken();
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;

    let orderRes = null;
    try {
      const r = await fetch("/api/create-order", {
        method: "POST",
        headers,
        body: JSON.stringify({ planId, userId: user?.id || "guest", couponCode: activeCoupon?.code || "" })
      });
      if (r.ok) orderRes = await r.json();
    } catch {}

    // Local static-server fallback if /api/create-order isn't hosted (e.g., python3 http.server)
    if (!orderRes) {
      const amounts = { pro_monthly: 14900, pro_yearly: 99900, expert_consult: 29900, expert_consult_pro: 23900 };
      const labels = {
        pro_monthly: "FitSaathi Pro (Monthly)",
        pro_yearly: "FitSaathi Pro (Annual)",
        expert_consult: "Online Expert Video Consultation",
        expert_consult_pro: "Online Expert Video Consultation (Pro 20% Off)"
      };
      orderRes = {
        demoMode: true,
        planId,
        planLabel: labels[planId] || "FitSaathi Pro",
        order: { id: "order_demo_" + Math.random().toString(36).slice(2, 10), amount: amounts[planId] || 14900, currency: "INR" }
      };
    }

    if (!orderRes.demoMode && orderRes.keyId) {
      try {
        await loadRazorpayScript();
        const rzp = new window.Razorpay({
          key: orderRes.keyId,
          amount: orderRes.order.amount,
          currency: orderRes.order.currency,
          name: "FitSaathi AI",
          description: orderRes.planLabel,
          order_id: orderRes.order.id,
          prefill: {
            name: user?.user_metadata?.full_name || "",
            email: user?.email || ""
          },
          theme: { color: "#2F80ED" },
          handler: async (resp) => {
            await verifyAndUnlock({
              planId,
              demoMode: false,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature
            }, onSuccess);
          }
        });
        rzp.open();
      } catch (e) {
        if (window.FSToast) FSToast.show("Unable to launch Razorpay Checkout.", "⚠️", "warn");
      }
      return;
    }

    // Razorpay Sandbox Preview Modal when RAZORPAY_KEY_ID is not yet set
    openSandboxPaymentSheet(orderRes, onSuccess);
  }

  function openSandboxPaymentSheet(orderRes, onSuccess) {
    ensureUpgradeModal();
    const dlg = document.getElementById("fsProDlg");
    const body = document.getElementById("fsProBody");
    const inr = Math.round(orderRes.order.amount / 100);

    body.innerHTML = `
      <div class="fs-rzp-sandbox">
        <div class="fs-rzp-top">
          <div>
            <small>RAZORPAY SANDBOX PREVIEW</small>
            <h4>${orderRes.planLabel}</h4>
          </div>
          <div class="fs-rzp-amt">₹${inr}</div>
        </div>
        <p class="lead" style="font-size:0.86rem;margin:10px 0 14px">
          Add <code>RAZORPAY_KEY_ID</code> &amp; <code>RAZORPAY_KEY_SECRET</code> in Vercel Environment Variables to switch to live UPI / Card / Netbanking checkout.
        </p>
        <div class="fs-rzp-methods">
          <button type="button" class="chip active" data-pm="upi">📱 UPI (GPay / PhonePe / Paytm)</button>
          <button type="button" class="chip" data-pm="card">💳 Debit / Credit Card</button>
          <button type="button" class="chip" data-pm="nb">🏦 Netbanking</button>
        </div>
        <button type="button" class="btn" id="fsRzpSimPay" style="width:100%;margin-top:16px">Simulate Successful Payment (₹${inr})</button>
      </div>
    `;
    body.querySelectorAll(".fs-rzp-methods .chip").forEach(c => {
      c.onclick = () => {
        body.querySelectorAll(".fs-rzp-methods .chip").forEach(x => x.classList.remove("active"));
        c.classList.add("active");
      };
    });
    document.getElementById("fsRzpSimPay").onclick = async () => {
      await verifyAndUnlock({
        planId: orderRes.planId,
        demoMode: true,
        razorpay_order_id: orderRes.order.id,
        razorpay_payment_id: "pay_demo_" + Date.now()
      }, onSuccess);
    };
    if (!dlg.open) dlg.showModal();
  }

  async function verifyAndUnlock(payload, onSuccess) {
    const token = window.FSSync && FSSync.getToken();
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;

    let verifiedData = null;
    try {
      const r = await fetch("/api/verify-payment", { method: "POST", headers, body: JSON.stringify(payload) });
      if (r.ok) verifiedData = await r.json();
    } catch {}

    const days = payload.planId === "pro_yearly" ? 365 : payload.planId === "pro_monthly" ? 30 : 0;
    const expiresAt = verifiedData?.expiresAt || (days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null);

    if (payload.planId.startsWith("pro_")) {
      sv(PRO_KEY, { active: true, planId: payload.planId, expiresAt, paymentId: payload.razorpay_payment_id });
      const demoUser = ld("fs_demo_user", null);
      if (demoUser) { demoUser.tier = "pro"; demoUser.pro_expires_at = expiresAt; sv("fs_demo_user", demoUser); }
      if (window.FSSync) FSSync.refreshNav();
      document.dispatchEvent(new CustomEvent("fs-pro-updated", { detail: { active: true } }));
      if (window.FSToast) FSToast.show("🎉 Welcome to FitSaathi Pro! All features unlocked.", "✦", "good", 4200);
    } else {
      if (window.FSToast) FSToast.show("✓ Consultation payment confirmed!", "🩺", "good", 3800);
    }

    const dlg = document.getElementById("fsProDlg");
    if (dlg && dlg.open) dlg.close();
    if (typeof onSuccess === "function") onSuccess(verifiedData || { verified: true, expiresAt });
  }

  function currentPlanId() {
    if (!isPro()) return "free";
    if (window.FSSync && FSSync.getPlanId) return FSSync.getPlanId();
    const p = ld(PRO_KEY, null);
    return p?.planId || "pro_monthly";
  }

  function openUpgrade(reason = "general", onPreviewCallback = null) {
    ensureUpgradeModal();
    const dlg = document.getElementById("fsProDlg");
    const titleEl = document.getElementById("fsProTitle");
    const body = document.getElementById("fsProBody");
    const curPlan = currentPlanId();

    const headlines = {
      ai: "You've reached your 3 free AI chats today",
      camera: "You've used your 2 free Posture AI checks today",
      video: "Unlock all 27 Pro Exercise Video Demos",
      streak: "Keep your streak unstoppable with Pro",
      account: curPlan === "pro_monthly" ? "Upgrade Further to Pro Annual (Save 44%)" : "Upgrade to FitSaathi Pro",
      general: curPlan === "pro_monthly" ? "Upgrade Your Plan to Annual & Save 44%" : "Unlock Your Full AI Fitness Coach"
    };
    titleEl.textContent = headlines[reason] || headlines.general;

    const previewAvailable = reason === "video" && hasPreviewToday() && typeof onPreviewCallback === "function";
    const monthlyBtnLabel = curPlan === "pro_monthly" ? "Current Plan ✓ (Extend +1 mo)" : "Choose Monthly";
    const annualBtnLabel = curPlan === "pro_monthly"
      ? "🚀 Upgrade to Annual · ₹999/yr"
      : curPlan === "pro_yearly"
        ? "Current Plan ✓ (Extend +1 yr)"
        : "Unlock Annual with Razorpay";

    body.innerHTML = `
      <p class="lead" style="font-size:0.94rem;margin-bottom:16px">
        Get unlimited real-time camera form coaching, 24×7 bilingual Gemini voice AI, all 27 exercise tutorials, and 20% off doctor consultations.
      </p>
      <div class="fs-plan-cards">
        <div class="fs-plan-opt">
          <div class="fs-plan-opt-head">
            <strong>Pro Monthly</strong>
            <span class="fs-plan-price">₹149<small>/mo</small></span>
          </div>
          <ul>
            <li>✓ Unlimited Gemini Voice AI Coach</li>
            <li>✓ Unlimited Camera Rep &amp; Posture AI</li>
            <li>✓ Full 27-Exercise Video Library</li>
          </ul>
          <button type="button" class="btn ghost fs-buy-btn" data-plan="pro_monthly" style="width:100%">${monthlyBtnLabel}</button>
        </div>
        <div class="fs-plan-opt best">
          <span class="fs-best-pill">BEST VALUE · SAVE 44%</span>
          <div class="fs-plan-opt-head">
            <strong>Pro Annual</strong>
            <span class="fs-plan-price">₹999<small>/yr</small></span>
          </div>
          <ul>
            <li>✓ Everything in Monthly (₹83/mo)</li>
            <li>✓ Cloud Sync Across All Devices</li>
            <li>✓ 20% Off Online Physio &amp; Doctors</li>
          </ul>
          <button type="button" class="btn fs-buy-btn" data-plan="pro_yearly" style="width:100%">${annualBtnLabel}</button>
        </div>
      </div>
      ${previewAvailable ? `<button type="button" class="btn ghost" id="fsUseFreePreview" style="width:100%;margin-top:12px">🎁 Watch 1 Pro Exercise Free Today</button>` : ""}
      <form id="fsModalCouponForm" class="fs-coupon-row">
        <input type="text" id="fsModalCouponInp" class="search" placeholder="Have a coupon code? (e.g. FITFREE)" autocomplete="off">
        <button type="submit" class="btn ghost">Apply</button>
      </form>
      <p class="err" id="fsModalCouponMsg" style="font-size:0.84rem;min-height:1.2em;margin:4px 0 0"></p>
      <p style="text-align:center;font-size:0.76rem;color:var(--muted);margin-top:10px">
        Secured by Razorpay · UPI, GPay, PhonePe, Cards &amp; Netbanking · Cancel anytime
      </p>
    `;

    body.querySelectorAll(".fs-buy-btn").forEach(btn => {
      btn.onclick = () => startCheckout(btn.dataset.plan);
    });

    const cForm = document.getElementById("fsModalCouponForm");
    if (cForm) {
      cForm.onsubmit = async e => {
        e.preventDefault();
        const msgEl = document.getElementById("fsModalCouponMsg");
        const code = document.getElementById("fsModalCouponInp").value.trim();
        msgEl.style.color = "";
        msgEl.textContent = "Checking coupon...";
        const res = await redeemCoupon(code);
        if (!res.ok) { msgEl.textContent = res.error; return; }
        if (!res.freeBypass) {
          msgEl.style.color = "var(--good)";
          msgEl.textContent = `✓ ${res.discountPct}% off applied! Click any plan above to pay.`;
        }
      };
    }

    if (previewAvailable) {
      document.getElementById("fsUseFreePreview").onclick = () => {
        consumePreview();
        dlg.close();
        onPreviewCallback();
      };
    }

    dlg.showModal();
  }

  function checkHabitHook() {
    const mount = document.getElementById("habitHookMount");
    if (!mount) return;
    const curPlan = currentPlanId();
    if (curPlan === "pro_yearly") {
      mount.innerHTML = "";
      return;
    }
    if (curPlan === "pro_monthly") {
      mount.innerHTML = `
        <div class="card fs-habit-hook">
          <div>
            <span class="eyebrow" style="margin-bottom:4px">✦ Pro Monthly Active</span>
            <h4>Save 44% by upgrading to FitSaathi Pro Annual</h4>
            <p class="lead" style="font-size:0.88rem">Lock in ₹83/month (₹999/year) with uninterrupted Cloud Sync &amp; 20% off expert visits.</p>
          </div>
          <button type="button" class="btn" id="fsHookProBtn">Upgrade to Annual ➔</button>
        </div>
      `;
      document.getElementById("fsHookProBtn").onclick = () => openUpgrade("account");
      return;
    }
    const logs = ld("fs_log", {});
    const daysLogged = Object.keys(logs).length;
    if (daysLogged >= 1) {
      mount.innerHTML = `
        <div class="card fs-habit-hook">
          <div>
            <span class="eyebrow" style="margin-bottom:4px">🔥 Momentum Unlocked</span>
            <h4>You've already logged ${daysLogged} workout day${daysLogged > 1 ? "s" : ""}!</h4>
            <p class="lead" style="font-size:0.88rem">Unlock unlimited Voice AI coaching, all 27 Pro demos, and multi-device sync from ₹83/month.</p>
          </div>
          <button type="button" class="btn" id="fsHookProBtn">Go Pro ✦</button>
        </div>
      `;
      document.getElementById("fsHookProBtn").onclick = () => openUpgrade("streak");
    }
  }

  window.FSPro = {
    isPro,
    currentPlanId,
    aiRemaining,
    camRemaining,
    recordAiUse,
    recordCamUse,
    canAccessExercise,
    openUpgrade,
    startCheckout,
    redeemCoupon,
    AI_FREE_LIMIT,
    CAM_FREE_LIMIT
  };

  document.addEventListener("DOMContentLoaded", checkHabitHook);
  document.addEventListener("fs-pro-updated", checkHabitHook);
  document.addEventListener("fs-log", checkHabitHook);
})();
