/* FitSaathi Admin Panel: Manage Coupons, Users, Tiers, Payments & Bookings */
(()=>{
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function mountAdmin() {
    const mount = document.getElementById("adminMount");
    if (!mount) return;

    let activeTab = "coupons";
    let userFilter = "";
    let state = null;

    async function api(method = "GET", body = null) {
      const token = window.FSSync && FSSync.getToken();
      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = "Bearer " + token;
      const r = await fetch("/api/admin", {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
      });
      const data = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, data };
    }

    async function load() {
      const token = window.FSSync && FSSync.getToken();
      if (!token) {
        mount.innerHTML = `
          <div class="card" style="max-width:540px;margin:20px auto;text-align:center">
            <span class="eyebrow">Admin Access</span>
            <h2>Sign in to FitSaathi Admin</h2>
            <p class="lead" style="margin:10px auto 18px;font-size:0.95rem">Please sign in with your admin Google or email account to manage coupons, users, and subscriptions.</p>
            <button type="button" class="btn" id="admSignInBtn">Sign In Now</button>
          </div>
        `;
        document.getElementById("admSignInBtn").onclick = () => window.FSSync && FSSync.openAuth();
        return;
      }

      const res = await api("GET");
      if (res.status === 401) {
        mount.innerHTML = `<div class="card"><p class="lead">Session expired. Please sign in again.</p><button type="button" class="btn" id="admReauth">Sign In</button></div>`;
        document.getElementById("admReauth").onclick = () => window.FSSync && FSSync.openAuth();
        return;
      }

      if (res.status === 403) {
        const em = esc(res.data?.email || "");
        mount.innerHTML = `
          <div class="card" style="max-width:640px;margin:20px auto">
            <span class="eyebrow">Permission Required</span>
            <h3>Grant Admin Access to Your Account</h3>
            <p class="lead" style="font-size:0.94rem;margin:8px 0 12px">You are signed in as <strong>${em}</strong>, which does not have <code>is_admin = true</code> yet.</p>
            <p style="font-size:0.88rem;color:var(--muted);margin-bottom:8px">Run this 1-line SQL in your <strong>Supabase Dashboard → SQL Editor</strong> (or add your email to <code>ADMIN_EMAILS</code> in Vercel):</p>
            <pre class="fs-sql-box">UPDATE public.profiles SET is_admin = true WHERE email = '${em}';</pre>
            <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
              <button type="button" class="btn" id="admRetryBtn">↻ Check Admin Access Again</button>
              <a class="btn ghost" href="index.html">Back Home</a>
            </div>
          </div>
        `;
        document.getElementById("admRetryBtn").onclick = load;
        return;
      }

      if (!res.ok) {
        mount.innerHTML = `<div class="card"><div class="note stop">${esc(res.data?.error || "Failed to load admin data.")}</div></div>`;
        return;
      }

      state = res.data;
      renderDashboard();
    }

    function renderDashboard() {
      if (!state) return;
      const s = state.stats || {};
      const filteredUsers = (state.profiles || []).filter(u => {
        if (!userFilter) return true;
        const q = userFilter.toLowerCase();
        return (u.name || "").toLowerCase().includes(q)
          || (u.email || "").toLowerCase().includes(q)
          || (u.location_city || "").toLowerCase().includes(q)
          || (u.goal || "").toLowerCase().includes(q);
      });

      mount.innerHTML = `
        <div class="fs-adm-head">
          <div>
            <span class="eyebrow" style="margin-bottom:6px">Admin Console · ${esc(state.adminEmail)}</span>
            <h2>FitSaathi Control Center</h2>
          </div>
          <button type="button" class="btn ghost" id="admRefresh">Refresh Data</button>
        </div>

        ${!state.couponsTableReady ? `<div class="note stop" style="margin-top:14px"><strong>coupons</strong> table not found yet in Supabase. Run the updated <code>supabase/schema.sql</code> in Supabase SQL Editor to create and manage coupons.</div>` : ""}

        <div class="stats" style="margin-top:18px">
          <div><b>${s.totalUsers || 0}</b><span>Total Users</span></div>
          <div><b>${s.proUsers || 0}</b><span>Pro Members</span></div>
          <div><b>₹${s.totalRevenueInr || 0}</b><span>Razorpay Revenue</span></div>
          <div><b>${s.activeCoupons || 0}</b><span>Active Coupons</span></div>
        </div>

        <div class="tabs fs-adm-tabs" style="margin-top:24px" role="tablist">
          <button type="button" class="chip ${activeTab === "coupons" ? "active" : ""}" data-tab="coupons">Coupons (${(state.coupons || []).length})</button>
          <button type="button" class="chip ${activeTab === "users" ? "active" : ""}" data-tab="users">Users (${(state.profiles || []).length})</button>
          <button type="button" class="chip ${activeTab === "payments" ? "active" : ""}" data-tab="payments">Payments &amp; Bookings</button>
        </div>

        <div id="admTabBody" style="margin-top:18px"></div>
      `;

      document.getElementById("admRefresh").onclick = load;
      mount.querySelectorAll(".fs-adm-tabs .chip").forEach(b => {
        b.onclick = () => { activeTab = b.dataset.tab; renderDashboard(); };
      });

      const body = document.getElementById("admTabBody");

      if (activeTab === "coupons") {
        body.innerHTML = `
          <div class="card">
            <h3>Create or Update Coupon Code</h3>
            <p class="lead" style="font-size:0.88rem;margin:4px 0 16px">Configure promo codes for testing or campaigns. Set <strong>Discount</strong> to <code>100</code> (%) to bypass Razorpay checkout completely.</p>
            <form id="admCouponForm" class="fs-adm-form">
              <div class="fs-form-grp">
                <label for="cpCode">Coupon Code</label>
                <input type="text" id="cpCode" placeholder="e.g. FITFREE" required style="text-transform:uppercase">
              </div>
              <div class="fs-form-grp">
                <label for="cpPct">Discount (%)</label>
                <input type="number" id="cpPct" min="1" max="100" value="100" required title="100 = 100% off (Free checkout bypass)">
              </div>
              <div class="fs-form-grp">
                <label for="cpPlan">Target Plan</label>
                <select id="cpPlan">
                  <option value="pro_yearly">Pro Annual (₹999)</option>
                  <option value="pro_monthly">Pro Monthly (₹149)</option>
                </select>
              </div>
              <div class="fs-form-grp">
                <label for="cpDays">Pro Access (Days)</label>
                <input type="number" id="cpDays" min="1" max="1095" value="30" required title="Duration of Pro access granted after redemption">
              </div>
              <div class="fs-form-grp">
                <label for="cpMax">Max Redemptions</label>
                <input type="number" id="cpMax" min="1" max="100000" value="100" required title="Total users allowed to claim this coupon">
              </div>
              <div class="fs-form-grp fs-form-wide">
                <label for="cpNote">Internal Note</label>
                <input type="text" id="cpNote" placeholder="e.g. Internal QA pass">
              </div>
              <div class="fs-form-act">
                <button type="submit" class="btn">Save Coupon</button>
              </div>
            </form>
          </div>

          <div class="card" style="margin-top:16px">
            <h3>All Coupons</h3>
            <div class="fs-adm-list">
              ${(state.coupons || []).length ? (state.coupons || []).map(c => `
                <div class="row">
                  <div>
                    <strong><code>${esc(c.code)}</code></strong>
                    <span class="tag ${c.is_active ? "sw" : ""}">${c.is_active ? "Active" : "Paused"}</span>
                    <span class="tag">${c.discount_pct}% OFF · ${c.duration_days}d</span>
                    <br>
                    <small style="color:var(--muted)">Plan: ${esc(c.plan_id)} · Used: ${c.used_count}/${c.max_uses}${c.note ? " · " + esc(c.note) : ""}</small>
                  </div>
                  <div class="exb">
                    <button type="button" class="camb adm-cp-copy" data-code="${esc(c.code)}">Copy</button>
                    <button type="button" class="camb adm-cp-tgl" data-code="${esc(c.code)}" data-next="${!c.is_active}">${c.is_active ? "Pause" : "Activate"}</button>
                    <button type="button" class="camb adm-cp-del" data-code="${esc(c.code)}" style="color:var(--bad)">Delete</button>
                  </div>
                </div>
              `).join("") : `<p class="lead" style="font-size:0.9rem;margin-top:8px">No coupons found yet.</p>`}
            </div>
          </div>
        `;

        document.getElementById("admCouponForm").onsubmit = async e => {
          e.preventDefault();
          const r = await api("POST", {
            action: "create_coupon",
            code: document.getElementById("cpCode").value,
            discount_pct: document.getElementById("cpPct").value,
            plan_id: document.getElementById("cpPlan").value,
            duration_days: document.getElementById("cpDays").value,
            max_uses: document.getElementById("cpMax").value,
            note: document.getElementById("cpNote").value
          });
          if (!r.ok) {
            if (window.FSToast) FSToast.show(r.data?.error || "Failed to save coupon", "⚠️", "warn");
            return;
          }
          if (window.FSToast) FSToast.show("🎟️ Coupon saved!", "✓", "good");
          load();
        };

        body.querySelectorAll(".adm-cp-copy").forEach(b => {
          b.onclick = () => {
            navigator.clipboard?.writeText(b.dataset.code);
            if (window.FSToast) FSToast.show(`Copied ${b.dataset.code}`, "📋", "good", 1800);
          };
        });
        body.querySelectorAll(".adm-cp-tgl").forEach(b => {
          b.onclick = async () => {
            await api("POST", { action: "toggle_coupon", code: b.dataset.code, is_active: b.dataset.next === "true" });
            load();
          };
        });
        body.querySelectorAll(".adm-cp-del").forEach(b => {
          b.onclick = async () => {
            if (!confirm(`Delete coupon ${b.dataset.code}?`)) return;
            await api("POST", { action: "delete_coupon", code: b.dataset.code });
            load();
          };
        });
      } else if (activeTab === "users") {
        body.innerHTML = `
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
              <h3>Registered Users (${filteredUsers.length})</h3>
              <input type="search" id="admUserSearch" class="search" placeholder="Search name, email, city, goal..." value="${esc(userFilter)}" style="max-width:320px">
            </div>
            <div class="fs-adm-list">
              ${filteredUsers.map(u => `
                <div class="row">
                  <div>
                    <strong>${esc(u.name || "Unnamed")}</strong>
                    <span class="tag ${u.tier === "pro" ? "sw" : ""}">${u.tier === "pro" ? esc(u.plan_id || "pro").toUpperCase() : "FREE"}</span>
                    ${u.is_admin ? '<span class="tag">ADMIN</span>' : ""}
                    <br>
                    <small style="color:var(--muted)">${esc(u.email || "")}${u.goal ? " · " + esc(u.goal) : ""}${u.location_city ? " · 📍 " + esc(u.location_city) : ""} · AI used today: ${u.ai_credits_used || 0}</small>
                  </div>
                  <div class="exb">
                    <button type="button" class="camb adm-u-tier" data-id="${esc(u.id)}" data-tier="pro" data-plan="pro_monthly" data-days="30">Grant Pro 30d</button>
                    <button type="button" class="camb adm-u-tier" data-id="${esc(u.id)}" data-tier="pro" data-plan="pro_yearly" data-days="365">Grant Annual</button>
                    <button type="button" class="camb adm-u-tier" data-id="${esc(u.id)}" data-tier="free">Set Free</button>
                  </div>
                </div>
              `).join("") || `<p class="lead">No matching users.</p>`}
            </div>
          </div>
        `;
        const si = document.getElementById("admUserSearch");
        si.oninput = e => { userFilter = e.target.value; renderDashboard(); document.getElementById("admUserSearch")?.focus(); };
        body.querySelectorAll(".adm-u-tier").forEach(b => {
          b.onclick = async () => {
            await api("POST", {
              action: "set_user_tier",
              user_id: b.dataset.id,
              tier: b.dataset.tier,
              plan_id: b.dataset.plan || "free",
              days: Number(b.dataset.days || 30)
            });
            if (window.FSToast) FSToast.show("✓ User tier updated!", "✓", "good");
            load();
          };
        });
      } else {
        body.innerHTML = `
          <div class="card">
            <h3>Recent Subscriptions &amp; Coupon Redemptions (${(state.subscriptions || []).length})</h3>
            <div class="fs-adm-list">
              ${(state.subscriptions || []).map(x => `
                <div class="row">
                  <div>
                    <strong>${esc(x.plan_id)}</strong> · ₹${Math.round(Number(x.amount_paise || 0) / 100)}
                    <span class="tag">${esc(x.status)}</span>
                    <br>
                    <small style="color:var(--muted)">Order: ${esc(x.razorpay_order_id)} · ${new Date(x.created_at).toLocaleString()}</small>
                  </div>
                </div>
              `).join("") || `<p class="lead">No payments or coupon redemptions yet.</p>`}
            </div>
          </div>

          <div class="card" style="margin-top:16px">
            <h3>Expert Video Bookings (${(state.bookings || []).length})</h3>
            <div class="fs-adm-list">
              ${(state.bookings || []).map(b => `
                <div class="row">
                  <div>
                    <strong>${esc(b.expert_name)}</strong> · ₹${b.amount_inr}
                    <span class="tag">${esc(b.status)}</span>
                    <br>
                    <small style="color:var(--muted)">Slot: ${esc(b.slot_time)} · ${new Date(b.created_at).toLocaleString()}</small>
                  </div>
                </div>
              `).join("") || `<p class="lead">No consultation bookings yet.</p>`}
            </div>
          </div>
        `;
      }
    }

    document.addEventListener("fs-auth-change", load);
    setTimeout(load, 300);
  }

  document.addEventListener("DOMContentLoaded", mountAdmin);
})();
