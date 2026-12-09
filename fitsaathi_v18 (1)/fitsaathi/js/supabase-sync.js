/* FitSaathi Phase 1: Supabase Auth & Cloud Data Sync (with graceful local/demo fallback) */
(()=>{
  const CFG_KEY = "fs_cloud_cfg";
  const DEMO_USER_KEY = "fs_demo_user";
  let sb = null;
  let cfg = { supabaseUrl: "", supabaseAnonKey: "", supabaseEnabled: false, razorpayEnabled: false, aiEnabled: false };
  let currentUser = null;
  let cloudProfile = null;
  let authToken = "";

  const ld = (k, d = null) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const esc = s => String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function loadConfig() {
    try {
      const r = await fetch("/api/config", { cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        cfg = Object.assign(cfg, j);
      }
    } catch {}
    const manual = ld(CFG_KEY, null);
    if (manual && manual.url && manual.anon) {
      cfg.supabaseUrl = manual.url;
      cfg.supabaseAnonKey = manual.anon;
      cfg.supabaseEnabled = true;
    }
    return cfg;
  }

  let googleEnabled = true;

  async function initSupabase() {
    await loadConfig();
    if (cfg.supabaseEnabled && cfg.supabaseUrl && cfg.supabaseAnonKey) {
      try {
        const mod = await import("https://esm.sh/@supabase/supabase-js@2");
        sb = mod.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
          auth: { detectSessionInUrl: true, persistSession: true, autoRefreshToken: true }
        });
        // Detect if Google OAuth is enabled in Supabase project settings
        try {
          const sr = await fetch(`${cfg.supabaseUrl}/auth/v1/settings`, { headers: { apikey: cfg.supabaseAnonKey } });
          if (sr.ok) {
            const sj = await sr.json();
            googleEnabled = Boolean(sj?.external?.google);
          }
        } catch {}

        // Show OAuth callback error if redirected back with error_description
        const urlParams = new URLSearchParams(location.search);
        const oauthErr = urlParams.get("error_description") || new URLSearchParams(location.hash.replace(/^#/, "")).get("error_description");
        if (oauthErr && window.FSToast) {
          FSToast.show("Login error: " + oauthErr.slice(0, 80), "⚠️", "warn", 5000);
        }

        const { data } = await sb.auth.getSession();
        if (data && data.session) {
          currentUser = data.session.user;
          authToken = data.session.access_token;
          await syncAll();
          subscribeRealtime();
        }
        sb.auth.onAuthStateChange(async (_event, session) => {
          currentUser = session ? session.user : null;
          authToken = session ? session.access_token : "";
          if (currentUser) { await syncAll(); subscribeRealtime(); }
          else cloudProfile = null;
          renderNavBtn();
          document.dispatchEvent(new CustomEvent("fs-auth-change", { detail: { user: currentUser, profile: cloudProfile } }));
        });
      } catch (e) {
        console.warn("Supabase client init fallback:", e);
      }
    } else {
      const demo = ld(DEMO_USER_KEY, null);
      if (demo && demo.email) {
        currentUser = demo;
        cloudProfile = { id: demo.id, email: demo.email, name: demo.name, tier: demo.tier || "free", pro_expires_at: demo.pro_expires_at || null };
      }
    }
    renderNavBtn();
    document.dispatchEvent(new CustomEvent("fs-auth-change", { detail: { user: currentUser, profile: cloudProfile } }));
  }

  async function syncAll() {
    if (!sb || !currentUser) return false;
    try {
      const uid = currentUser.id;
      const localProfile = ld("fs", {});
      const localPlan = ld("fs_plan", null);
      const localLogs = ld("fs_log", {});
      const localWater = ld("fs_water", {});

      const { data: rows } = await sb.from("profiles").select("*").eq("id", uid).limit(1);
      const existing = rows && rows[0];

      if (!existing) {
        const insertRow = {
          id: uid,
          email: currentUser.email,
          name: localProfile.name || currentUser.user_metadata?.full_name || currentUser.email?.split("@")[0] || "Athlete",
          age: +localProfile.age || null,
          gender: localProfile.gender || null,
          height: +localProfile.height || null,
          weight: +localProfile.weight || null,
          goal: localProfile.goal || null,
          level: localProfile.level || null,
          days: +localProfile.days || null,
          place: localProfile.place || null,
          activity: localProfile.activity || null,
          conditions: localProfile.cond || [],
          diet: localProfile.diet || null,
          allergy: localProfile.allergy || [],
          notes: localProfile.notes || null
        };
        const { data: created } = await sb.from("profiles").upsert(insertRow).select().single();
        cloudProfile = created || insertRow;
      } else {
        cloudProfile = existing;
        // Hydrate localStorage from cloud if local profile is empty
        if (!localProfile.name && existing.name) {
          sv("fs", {
            name: existing.name, age: existing.age, gender: existing.gender,
            height: existing.height, weight: existing.weight, goal: existing.goal,
            level: existing.level, days: existing.days, place: existing.place,
            activity: existing.activity, cond: existing.conditions || [],
            diet: existing.diet, allergy: existing.allergy || [], notes: existing.notes || ""
          });
        } else if (localProfile.name) {
          await sb.from("profiles").update({
            name: localProfile.name,
            age: +localProfile.age || existing.age,
            height: +localProfile.height || existing.height,
            weight: +localProfile.weight || existing.weight,
            goal: localProfile.goal || existing.goal,
            conditions: localProfile.cond || existing.conditions,
            diet: localProfile.diet || existing.diet,
            updated_at: new Date().toISOString()
          }).eq("id", uid);
        }
      }

      if (localPlan) {
        await sb.from("workout_plans").upsert({
          user_id: uid,
          kcal: localPlan.kcal, protein: localPlan.pro, carbs: localPlan.carb, fat: localPlan.fat,
          bmi: +localPlan.bmi || null, weight_status: localPlan.ws, week_schedule: localPlan.wk,
          updated_at: new Date().toISOString()
        });
      }

      for (const dateKey of Object.keys(localLogs).slice(-14)) {
        const entry = localLogs[dateKey];
        if (entry && entry.x) {
          await sb.from("daily_logs").upsert({
            user_id: uid, log_date: dateKey,
            exercises: entry.x || {}, camera_reps: entry.r || {},
            updated_at: new Date().toISOString()
          }, { onConflict: "user_id,log_date" });
        }
      }

      for (const dateKey of Object.keys(localWater).slice(-14)) {
        await sb.from("hydration_logs").upsert({
          user_id: uid, log_date: dateKey,
          water_ml: +localWater[dateKey] || 0,
          updated_at: new Date().toISOString()
        }, { onConflict: "user_id,log_date" });
      }

      if (cloudProfile && cloudProfile.tier === "pro" && window.FSPro) {
        sv("fs_pro", { active: true, planId: cloudProfile.plan_id || "pro_monthly", expiresAt: cloudProfile.pro_expires_at, source: "supabase" });
      }
      return true;
    } catch (e) {
      console.warn("Cloud sync error:", e);
      return false;
    }
  }

  let rtChannel = null;
  function subscribeRealtime() {
    if (!sb || !currentUser || rtChannel) return;
    try {
      rtChannel = sb.channel("fs-profile-rt")
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${currentUser.id}` }, payload => {
          if (payload.new) {
            cloudProfile = payload.new;
            if (cloudProfile.tier === "pro") {
              sv("fs_pro", { active: true, planId: cloudProfile.plan_id || "pro_monthly", expiresAt: cloudProfile.pro_expires_at, source: "supabase" });
            }
            renderNavBtn();
            document.dispatchEvent(new CustomEvent("fs-pro-updated", { detail: { active: isPro() } }));
          }
        })
        .subscribe();
    } catch {}
  }

  function getPlanId() {
    if (!isPro()) return "free";
    const lp = ld("fs_pro", null);
    return cloudProfile?.plan_id && cloudProfile.plan_id !== "free"
      ? cloudProfile.plan_id
      : (lp?.planId || "pro_monthly");
  }

  function isPro() {
    if (cloudProfile && cloudProfile.tier === "pro") {
      if (!cloudProfile.pro_expires_at || new Date(cloudProfile.pro_expires_at) > new Date()) return true;
    }
    const lp = ld("fs_pro", null);
    if (lp && lp.active) {
      if (!lp.expiresAt || new Date(lp.expiresAt) > new Date()) return true;
    }
    return false;
  }

  function getDisplayName() {
    if (cloudProfile?.name) return cloudProfile.name;
    if (currentUser?.user_metadata?.full_name) return currentUser.user_metadata.full_name;
    if (currentUser?.email) return currentUser.email.split("@")[0];
    const lp = ld("fs", {});
    return lp.name || "Account";
  }

  function renderNavBtn() {
    const navR = document.querySelector("nav .nav-r");
    if (!navR) return;
    let btn = document.getElementById("fsAuthBtn");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "fsAuthBtn";
      btn.type = "button";
      btn.className = "fs-auth-pill";
      const tgl = navR.querySelector(".tgl");
      if (tgl) navR.insertBefore(btn, tgl);
      else navR.appendChild(btn);
      btn.onclick = openAuthModal;
    }

    const pro = isPro();
    if (currentUser) {
      const nm = esc(getDisplayName().slice(0, 12));
      btn.innerHTML = `<span class="fs-av">${nm[0].toUpperCase()}</span><span>${nm}</span>${pro ? '<span class="fs-pro-mini">PRO</span>' : ""}`;
      btn.classList.toggle("is-pro", pro);
      btn.title = "Account & Cloud Sync";
    } else {
      btn.innerHTML = pro ? `<span>Account</span><span class="fs-pro-mini">PRO</span>` : `<span>Sign in</span>`;
      btn.classList.toggle("is-pro", pro);
      btn.title = "Sign in to sync progress across devices";
    }
  }

  function ensureModal() {
    if (document.getElementById("fsAuthDlg")) return;
    document.body.insertAdjacentHTML("beforeend", `
      <dialog id="fsAuthDlg" class="fs-modal">
        <div class="fs-modal-head">
          <div>
            <span class="eyebrow" style="margin-bottom:4px">FitSaathi Cloud Account</span>
            <h3 id="fsAuthTitle">Save &amp; Sync Your Progress</h3>
          </div>
          <button type="button" class="fs-modal-close" id="fsAuthClose" aria-label="Close">×</button>
        </div>
        <div id="fsAuthBody"></div>
      </dialog>
    `);
    const dlg = document.getElementById("fsAuthDlg");
    document.getElementById("fsAuthClose").onclick = () => dlg.close();
    dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
  }

  function openAuthModal() {
    ensureModal();
    const dlg = document.getElementById("fsAuthDlg");
    const body = document.getElementById("fsAuthBody");
    const pro = isPro();

    if (currentUser) {
      const modeLabel = sb ? "Supabase Cloud Connected (Real-Time)" : "Local Cloud-Preview Account";
      const planId = getPlanId();
      const planLabel = planId === "pro_yearly" ? "PRO ANNUAL ✦" : planId === "pro_monthly" ? "PRO MONTHLY ✦" : "FREE TIER";
      const upgradeCta = !pro
        ? `<button type="button" class="btn" id="fsGoProBtn" style="width:100%">⚡ Upgrade to FitSaathi Pro (₹149/mo)</button>`
        : planId === "pro_monthly"
          ? `<div class="note">✓ Pro Monthly is active. Want to save 44%?</div><button type="button" class="btn" id="fsGoProBtn" style="width:100%">🚀 Upgrade to Pro Annual (₹999/yr)</button>`
          : `<div class="note">✓ Pro Annual is active. Unlimited AI Coach, all 27 demos &amp; Posture AI unlocked.</div><button type="button" class="btn ghost" id="fsGoProBtn" style="width:100%">⚡ Manage / Extend Plan</button>`;
      body.innerHTML = `
        <div class="fs-acct-box">
          <div class="fs-acct-row">
            <div>
              <strong>${esc(getDisplayName())}</strong>
              <small>${esc(currentUser.email || "")}</small>
            </div>
            <span class="fs-tier-badge ${pro ? 'pro' : 'free'}">${planLabel}</span>
          </div>
          <p class="fs-sync-status">● ${modeLabel}</p>
        </div>
        <div class="fs-acct-actions">
          ${upgradeCta}
          ${cloudProfile?.is_admin ? `<a class="btn ghost" href="admin.html" style="width:100%;text-align:center">🛠️ Open Admin Panel</a>` : ""}
          <button type="button" class="btn ghost" id="fsSyncNowBtn" style="width:100%">↻ Sync Progress Now</button>
          <button type="button" class="btn ghost" id="fsSignOutBtn" style="width:100%;color:var(--bad)">Sign out</button>
        </div>
      `;
      if (document.getElementById("fsGoProBtn")) {
        document.getElementById("fsGoProBtn").onclick = () => { dlg.close(); window.FSPro && FSPro.openUpgrade("account"); };
      }
      document.getElementById("fsSyncNowBtn").onclick = async () => {
        if (sb) await syncAll();
        if (window.FSToast) FSToast.show("☁️ Progress & workout logs synced!", "✓", "good");
      };
      document.getElementById("fsSignOutBtn").onclick = async () => {
        if (sb) await sb.auth.signOut();
        localStorage.removeItem(DEMO_USER_KEY);
        currentUser = null; cloudProfile = null; authToken = "";
        renderNavBtn();
        dlg.close();
        if (window.FSToast) FSToast.show("Signed out cleanly.", "👋", "good");
      };
    } else {
      body.innerHTML = `
        <p class="lead" style="font-size:0.92rem;margin-bottom:16px">
          ${sb ? "Sign in to back up your workout streaks, posture scores, and Pro membership across devices." : "Preview Mode: Create a local FitSaathi account now (connect SUPABASE_URL in Vercel anytime for live cloud sync)."}
        </p>
        ${sb ? `<button type="button" class="btn ghost" id="fsGoogleBtn" style="width:100%;margin-bottom:12px">G Continue with Google</button><div class="fs-or"><span>or with email</span></div>` : ""}
        <form id="fsAuthForm" class="fs-auth-form">
          <input type="text" id="fsAuthName" placeholder="Your name (for new accounts)" autocomplete="name">
          <input type="email" id="fsAuthEmail" placeholder="Email address" required autocomplete="email">
          <input type="password" id="fsAuthPass" placeholder="Password (min 6 chars)" minlength="6" autocomplete="current-password">
          <p class="err" id="fsAuthErr"></p>
          <div style="display:flex;gap:8px">
            <button type="submit" class="btn" data-mode="signin" style="flex:1">Sign In</button>
            <button type="button" class="btn ghost" id="fsSignUpBtn" style="flex:1">Create Account</button>
          </div>
          ${sb ? `<button type="button" class="btn ghost" id="fsMagicBtn" style="width:100%;font-size:0.86rem">✨ Send 1-Tap Magic Login Link to Email</button>` : ""}
        </form>
      `;

      const errEl = document.getElementById("fsAuthErr");
      const handleAuth = async (isSignUp) => {
        errEl.style.color = "";
        errEl.textContent = "";
        const name = document.getElementById("fsAuthName").value.trim();
        const email = document.getElementById("fsAuthEmail").value.trim();
        const password = document.getElementById("fsAuthPass").value;
        if (!email || password.length < 6) {
          errEl.textContent = "Enter a valid email and password (min 6 characters).";
          return;
        }

        if (sb) {
          const res = isSignUp
            ? await sb.auth.signUp({ email, password, options: { data: { full_name: name } } })
            : await sb.auth.signInWithPassword({ email, password });
          if (res.error) { errEl.textContent = res.error.message; return; }
          if (res.data?.session) {
            currentUser = res.data.user;
            authToken = res.data.session.access_token;
            await syncAll();
            dlg.close();
            if (window.FSToast) FSToast.show("☁️ Signed in & synced!", "✓", "good");
          } else {
            errEl.style.color = "var(--good)";
            errEl.textContent = "Check your email to confirm your account!";
          }
        } else {
          // Local Account Preview Mode
          const prof = ld("fs", {});
          const userObj = { id: "demo_" + btoa(email).slice(0, 12), email, name: name || prof.name || email.split("@")[0], tier: isPro() ? "pro" : "free" };
          sv(DEMO_USER_KEY, userObj);
          if (name && !prof.name) { prof.name = name; sv("fs", prof); }
          currentUser = userObj;
          cloudProfile = userObj;
          renderNavBtn();
          document.dispatchEvent(new CustomEvent("fs-auth-change", { detail: { user: currentUser, profile: cloudProfile } }));
          dlg.close();
          if (window.FSToast) FSToast.show(`👋 Welcome, ${userObj.name}! Account active.`, "✓", "good");
        }
      };

      document.getElementById("fsAuthForm").onsubmit = e => { e.preventDefault(); handleAuth(false); };
      document.getElementById("fsSignUpBtn").onclick = () => handleAuth(true);
      if (document.getElementById("fsMagicBtn")) {
        document.getElementById("fsMagicBtn").onclick = async () => {
          errEl.style.color = "";
          errEl.textContent = "";
          const email = document.getElementById("fsAuthEmail").value.trim();
          if (!email) { errEl.textContent = "Enter your email address first to receive a Magic Link."; return; }
          const { error } = await sb.auth.signInWithOtp({
            email,
            options: { emailRedirectTo: location.origin + location.pathname }
          });
          if (error) { errEl.textContent = error.message; return; }
          errEl.style.color = "var(--good)";
          errEl.textContent = "✓ Magic login link sent! Open your email inbox to sign in instantly.";
        };
      }
      if (document.getElementById("fsGoogleBtn")) {
        document.getElementById("fsGoogleBtn").onclick = async () => {
          errEl.style.color = "";
          errEl.textContent = "";
          if (!googleEnabled) {
            errEl.textContent = "Google OAuth is not enabled in Supabase yet (Dashboard → Authentication → Providers → Google). Please use Email/Password or Magic Link below!";
            return;
          }
          const btn = document.getElementById("fsGoogleBtn");
          btn.disabled = true;
          btn.textContent = "Connecting to Google...";
          const { data, error } = await sb.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: location.origin + location.pathname }
          });
          if (error) {
            btn.disabled = false;
            btn.textContent = "G Continue with Google";
            errEl.textContent = error.message || "Google sign-in failed. Check Supabase Redirect URLs.";
          } else if (data?.url) {
            location.href = data.url;
          }
        };
      }
    }
    dlg.showModal();
  }

  window.FSSync = {
    getConfig: () => cfg,
    getUser: () => currentUser,
    getToken: () => authToken,
    isPro,
    isAdmin: () => Boolean(cloudProfile?.is_admin),
    getPlanId,
    syncAll,
    openAuth: openAuthModal,
    refreshNav: renderNavBtn
  };

  document.addEventListener("DOMContentLoaded", initSupabase);
  document.addEventListener("fs-log", () => { if (sb && currentUser) syncAll(); });
  document.addEventListener("fs-water-updated", () => { if (sb && currentUser) syncAll(); });
  document.addEventListener("fs-plan-saved", () => { if (sb && currentUser) syncAll(); });
})();
