"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";

export default function AdminPage() {
  const { authReady, user, authToken, setAuthOpen, showToast } = useApp();

  const [state, setState] = useState<any>(null);
  const [status, setStatus] = useState<"loading" | "unauth" | "forbidden" | "error" | "ready">("loading");
  const [errMsg, setErrMsg] = useState("");
  const [tab, setTab] = useState<"coupons" | "users" | "payments">("coupons");
  const [userSearch, setUserSearch] = useState("");
  const [editingUser, setEditingUser] = useState<{ id: string; name: string; goal: string; tier: string; plan_id: string; is_admin: boolean } | null>(null);

  // Coupon form state
  const [cpCode, setCpCode] = useState("");
  const [cpPct, setCpPct] = useState(100);
  const [cpPlan, setCpPlan] = useState<"pro_yearly" | "pro_monthly">("pro_yearly");
  const [cpDays, setCpDays] = useState(30);
  const [cpMax, setCpMax] = useState(100);
  const [cpNote, setCpNote] = useState("");

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const hdr: Record<string, string> = {};
      if (authToken) hdr.Authorization = "Bearer " + authToken;
      const r = await fetch("/api/admin", { headers: hdr, cache: "no-store" });
      const data = await r.json();
      if (r.status === 401) {
        setStatus("unauth");
        return;
      }
      if (r.status === 403) {
        setErrMsg(data.email || user?.email || "");
        setStatus("forbidden");
        return;
      }
      if (!r.ok) {
        setErrMsg(data.error || "Failed to load admin data.");
        setStatus("error");
        return;
      }
      setState(data);
      setStatus("ready");
    } catch {
      setErrMsg("Network error loading admin data.");
      setStatus("error");
    }
  }, [authToken, user?.email]);

  useEffect(() => {
    if (!authReady) return;
    load();
  }, [authReady, load, user?.id]);

  async function postAction(payload: any) {
    const hdr: Record<string, string> = { "Content-Type": "application/json" };
    if (authToken) hdr.Authorization = "Bearer " + authToken;
    const r = await fetch("/api/admin", {
      method: "POST",
      headers: hdr,
      body: JSON.stringify(payload)
    });
    const d = await r.json();
    return { ok: r.ok, d };
  }

  async function handleSaveCoupon(e: React.FormEvent) {
    e.preventDefault();
    const { ok, d } = await postAction({
      action: "create_coupon",
      code: cpCode,
      discount_pct: cpPct,
      plan_id: cpPlan,
      duration_days: cpDays,
      max_uses: cpMax,
      note: cpNote
    });
    if (ok) {
      showToast("Coupon saved cleanly.", "✓", "good");
      setCpCode("");
      setCpNote("");
      load();
    } else {
      showToast(d?.error || "Failed to save coupon", "!", "warn");
    }
  }

  async function handleSaveUserEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    const { ok, d } = await postAction({
      action: "update_user",
      user_id: editingUser.id,
      name: editingUser.name,
      goal: editingUser.goal,
      tier: editingUser.tier,
      plan_id: editingUser.plan_id,
      is_admin: editingUser.is_admin
    });
    if (ok) {
      showToast("User details updated.", "✓", "good");
      setEditingUser(null);
      load();
    } else {
      showToast(d?.error || "Failed to update user", "!", "warn");
    }
  }

  if (status === "loading" || !authReady) {
    return (
      <div className="wrap">
        <section style={{ padding: "28px 0 64px" }}>
          <div className="card">
            <p className="lead">Loading Admin Panel...</p>
          </div>
        </section>
      </div>
    );
  }

  if (status === "unauth") {
    return (
      <div className="wrap">
        <section style={{ padding: "28px 0 64px" }}>
          <div className="card" style={{ textAlign: "center", padding: "36px 24px", maxWidth: 520, margin: "24px auto" }}>
            <span className="eyebrow" style={{ marginBottom: 8 }}>Admin Console</span>
            <h2>Sign In Required</h2>
            <p className="lead" style={{ margin: "10px 0 20px" }}>
              Sign in with your authorized admin account to manage coupons, users, and Razorpay payments.
            </p>
            <button type="button" className="btn" onClick={() => setAuthOpen(true)}>
              Sign In to Admin Panel
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (status === "forbidden") {
    return (
      <div className="wrap">
        <section style={{ padding: "28px 0 64px" }}>
          <div className="card" style={{ maxWidth: 640, margin: "20px auto" }}>
            <span className="eyebrow">Permission Required</span>
            <h3>Grant Admin Access to Your Account</h3>
            <p className="lead" style={{ fontSize: "0.94rem", margin: "8px 0 12px" }}>
              You are signed in as <strong>{errMsg}</strong>, which does not have <code>is_admin = true</code> yet.
            </p>
            <p style={{ fontSize: "0.88rem", color: "var(--muted)", marginBottom: 8 }}>
              Run this 1-line SQL in your <strong>Supabase Dashboard &rarr; SQL Editor</strong> (or add your email to <code>ADMIN_EMAILS</code> in Vercel):
            </p>
            <pre className="fs-sql-box">{`UPDATE public.profiles SET is_admin = true WHERE email = '${errMsg}';`}</pre>
            <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
              <button type="button" className="btn" onClick={load}>
                Check Admin Access Again
              </button>
              <Link className="btn ghost" href="/">
                Back Home
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="wrap">
        <section style={{ padding: "28px 0 64px" }}>
          <div className="card">
            <div className="note stop">{errMsg}</div>
          </div>
        </section>
      </div>
    );
  }

  const s = state?.stats || {};
  const filteredUsers = (state?.profiles || []).filter((u: any) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.trim().toLowerCase();
    return (
      (u.name || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.location_city || "").toLowerCase().includes(q) ||
      (u.goal || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="wrap">
      <section style={{ padding: "28px 0 64px" }} className="fs-reveal">
        <div className="fs-adm-head">
          <div>
            <span className="eyebrow" style={{ marginBottom: 6 }}>
              Admin Console · {state?.adminEmail}
            </span>
            <h2>FitSaathi Control Center</h2>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link href="/profile" className="btn ghost">
              My Profile
            </Link>
            <button type="button" className="btn ghost" onClick={load}>
              Refresh Data
            </button>
          </div>
        </div>

        {!state?.couponsTableReady && (
          <div className="note stop" style={{ marginTop: 14 }}>
            <strong>coupons</strong> table not found in Supabase yet. Run <code>supabase/schema.sql</code> in Supabase SQL Editor.
          </div>
        )}

        <div className="stats" style={{ marginTop: 18 }}>
          <div><b>{s.totalUsers || 0}</b><span>Total Users</span></div>
          <div><b>{s.proUsers || 0}</b><span>Pro Members</span></div>
          <div><b>₹{s.totalRevenueInr || 0}</b><span>Razorpay Revenue</span></div>
          <div><b>{s.activeCoupons || 0}</b><span>Active Coupons</span></div>
        </div>

        <div className="tabs fs-adm-tabs" style={{ marginTop: 24 }} role="tablist">
          <button type="button" className={`chip${tab === "coupons" ? " active" : ""}`} onClick={() => setTab("coupons")}>
            Coupons ({(state?.coupons || []).length})
          </button>
          <button type="button" className={`chip${tab === "users" ? " active" : ""}`} onClick={() => setTab("users")}>
            Users ({(state?.profiles || []).length})
          </button>
          <button type="button" className={`chip${tab === "payments" ? " active" : ""}`} onClick={() => setTab("payments")}>
            Payments &amp; Bookings
          </button>
        </div>

        <div style={{ marginTop: 18 }}>
          {tab === "coupons" && (
            <>
              <div className="card">
                <h3>Create or Update Coupon Code</h3>
                <p className="lead" style={{ fontSize: "0.88rem", margin: "4px 0 16px" }}>
                  Configure promo codes for testing or campaigns. Set <strong>Discount</strong> to <code>100</code> (%) to bypass Razorpay payment completely.
                </p>
                <form className="fs-adm-form" onSubmit={handleSaveCoupon}>
                  <div className="fs-form-grp">
                    <label htmlFor="cpCode">Coupon Code</label>
                    <input
                      id="cpCode"
                      type="text"
                      placeholder="e.g. FITFREE"
                      required
                      style={{ textTransform: "uppercase" }}
                      value={cpCode}
                      onChange={e => setCpCode(e.target.value)}
                    />
                  </div>
                  <div className="fs-form-grp">
                    <label htmlFor="cpPct">Discount % (100 = Free)</label>
                    <input
                      id="cpPct"
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={cpPct}
                      onChange={e => setCpPct(Number(e.target.value))}
                    />
                  </div>
                  <div className="fs-form-grp">
                    <label htmlFor="cpPlan">Unlocks Plan</label>
                    <select id="cpPlan" value={cpPlan} onChange={e => setCpPlan(e.target.value as any)}>
                      <option value="pro_yearly">Pro Annual (₹999)</option>
                      <option value="pro_monthly">Pro Monthly (₹149)</option>
                    </select>
                  </div>
                  <div className="fs-form-grp">
                    <label htmlFor="cpDays">Duration (Days Active)</label>
                    <input
                      id="cpDays"
                      type="number"
                      min={1}
                      max={1095}
                      required
                      value={cpDays}
                      onChange={e => setCpDays(Number(e.target.value))}
                    />
                  </div>
                  <div className="fs-form-grp">
                    <label htmlFor="cpMax">Usage Limit (Max People)</label>
                    <input
                      id="cpMax"
                      type="number"
                      min={1}
                      max={100000}
                      required
                      value={cpMax}
                      onChange={e => setCpMax(Number(e.target.value))}
                    />
                  </div>
                  <div className="fs-form-grp fs-form-wide">
                    <label htmlFor="cpNote">Description / Reason (Optional)</label>
                    <input
                      id="cpNote"
                      type="text"
                      placeholder="e.g. Free pass for beta testers"
                      value={cpNote}
                      onChange={e => setCpNote(e.target.value)}
                    />
                  </div>
                  <div className="fs-form-act">
                    <button type="submit" className="btn">
                      Save Coupon
                    </button>
                  </div>
                </form>
              </div>

              <div className="card" style={{ marginTop: 18 }}>
                <h3>All Coupons</h3>
                {(state?.coupons || []).length === 0 ? (
                  <p className="lead" style={{ fontSize: "0.9rem" }}>
                    No coupons created yet.
                  </p>
                ) : (
                  state.coupons.map((c: any) => (
                    <div key={c.code} className="row" style={{ gap: 12 }}>
                      <div>
                        <strong>{c.code}</strong>{" "}
                        <span className={`tag ${c.is_active ? "" : "sw"}`}>{c.is_active ? "Active" : "Paused"}</span>{" "}
                        <span className="tag">
                          {c.discount_pct}% OFF · {c.duration_days}d
                        </span>
                        <br />
                        <small style={{ color: "var(--muted)" }}>
                          Plan: {c.plan_id} · Claims: {c.used_count}/{c.max_uses}
                          {c.note ? ` · ${c.note}` : ""}
                        </small>
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="camb"
                          onClick={() => {
                            navigator.clipboard?.writeText(c.code);
                            showToast(`Copied ${c.code}`, "✓", "good");
                          }}
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          className="camb"
                          onClick={async () => {
                            await postAction({ action: "toggle_coupon", code: c.code, is_active: !c.is_active });
                            load();
                          }}
                        >
                          {c.is_active ? "Pause" : "Resume"}
                        </button>
                        <button
                          type="button"
                          className="camb"
                          style={{ color: "var(--bad)" }}
                          onClick={async () => {
                            if (!confirm(`Delete coupon ${c.code}?`)) return;
                            await postAction({ action: "delete_coupon", code: c.code });
                            load();
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {tab === "users" && (
            <div className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
                <h3>Registered Users ({filteredUsers.length})</h3>
                <input
                  type="search"
                  className="search"
                  style={{ maxWidth: 280, margin: 0 }}
                  placeholder="Search user name, email or city..."
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                />
              </div>

              {editingUser && (
                <form className="card" style={{ marginBottom: 16, background: "var(--mint)" }} onSubmit={handleSaveUserEdit}>
                  <h4>Edit User &amp; Role</h4>
                  <div className="fs-adm-form" style={{ marginTop: 10 }}>
                    <div className="fs-form-grp">
                      <label>Name</label>
                      <input type="text" value={editingUser.name} onChange={e => setEditingUser({ ...editingUser, name: e.target.value })} />
                    </div>
                    <div className="fs-form-grp">
                      <label>Goal</label>
                      <input type="text" value={editingUser.goal} onChange={e => setEditingUser({ ...editingUser, goal: e.target.value })} />
                    </div>
                    <div className="fs-form-grp">
                      <label>Tier</label>
                      <select value={editingUser.tier} onChange={e => setEditingUser({ ...editingUser, tier: e.target.value })}>
                        <option value="free">Free</option>
                        <option value="pro">Pro</option>
                      </select>
                    </div>
                    <div className="fs-form-grp">
                      <label>Role</label>
                      <select
                        value={editingUser.is_admin ? "admin" : "user"}
                        onChange={e => setEditingUser({ ...editingUser, is_admin: e.target.value === "admin" })}
                      >
                        <option value="user">Member</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                    <div className="fs-form-act" style={{ display: "flex", gap: 8 }}>
                      <button type="submit" className="btn">Save Changes</button>
                      <button type="button" className="btn ghost" onClick={() => setEditingUser(null)}>Cancel</button>
                    </div>
                  </div>
                </form>
              )}

              {filteredUsers.map((u: any) => {
                const isSelf = u.id === state?.adminId;
                return (
                  <div key={u.id} className="row" style={{ gap: 12 }}>
                    <div>
                      <strong>{u.name || "Unnamed"}</strong>{" "}
                      <span className={`fs-tier-badge ${u.tier === "pro" ? "pro" : "free"}`} style={{ fontSize: "0.68rem", padding: "2px 8px" }}>
                        {u.tier === "pro" ? u.plan_id || "PRO" : "FREE"}
                      </span>
                      {u.is_admin && <span className="tag" style={{ marginLeft: 4 }}>ADMIN</span>}
                      {isSelf && <span className="tag" style={{ marginLeft: 4 }}>YOU</span>}
                      <br />
                      <small style={{ color: "var(--muted)" }}>
                        {u.email || ""}
                        {u.goal ? ` · ${u.goal}` : ""}
                        {u.location_city ? ` · ${u.location_city}` : ""}
                      </small>
                    </div>

                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="camb"
                        onClick={() =>
                          setEditingUser({
                            id: u.id,
                            name: u.name || "",
                            goal: u.goal || "",
                            tier: u.tier || "free",
                            plan_id: u.plan_id || "pro_yearly",
                            is_admin: Boolean(u.is_admin)
                          })
                        }
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="camb"
                        onClick={async () => {
                          const targetTier = u.tier === "pro" ? "free" : "pro";
                          await postAction({
                            action: "set_user_tier",
                            user_id: u.id,
                            tier: targetTier,
                            plan_id: "pro_yearly",
                            days: 365
                          });
                          showToast(`User set to ${targetTier.toUpperCase()}`, "✓", "good");
                          load();
                        }}
                      >
                        {u.tier === "pro" ? "Set Free" : "Grant Pro (1yr)"}
                      </button>

                      {!isSelf && (
                        <>
                          <button
                            type="button"
                            className="camb"
                            onClick={async () => {
                              const nextRole = !u.is_admin;
                              const { ok, d } = await postAction({
                                action: "update_user",
                                user_id: u.id,
                                is_admin: nextRole
                              });
                              if (ok) {
                                showToast(nextRole ? "Promoted to Admin." : "Admin role removed.", "✓", "good");
                                load();
                              } else {
                                showToast(d?.error || "Could not change role", "!", "warn");
                              }
                            }}
                          >
                            {u.is_admin ? "Remove Admin" : "Make Admin"}
                          </button>

                          <button
                            type="button"
                            className="camb"
                            style={{ color: "var(--bad)" }}
                            onClick={async () => {
                              if (!confirm(`Permanently delete user ${u.email || u.name || u.id}? This removes their auth account and profile.`)) return;
                              const { ok, d } = await postAction({ action: "delete_user", user_id: u.id });
                              if (ok) {
                                showToast("User deleted cleanly.", "✓", "good");
                                load();
                              } else {
                                showToast(d?.error || "Failed to delete user", "!", "warn");
                              }
                            }}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === "payments" && (
            <div className="card">
              <h3>Recent Subscriptions &amp; Payments ({(state?.subscriptions || []).length})</h3>
              {(state?.subscriptions || []).length === 0 ? (
                <p className="lead" style={{ fontSize: "0.9rem" }}>
                  No transactions recorded yet.
                </p>
              ) : (
                state.subscriptions.map((sub: any, idx: number) => (
                  <div key={idx} className="row">
                    <div>
                      <strong>{sub.plan_id}</strong> · <span className="tag">{sub.status}</span>
                      <br />
                      <small style={{ color: "var(--muted)" }}>
                        {sub.razorpay_payment_id || sub.razorpay_order_id || ""} · {String(sub.created_at || "").slice(0, 10)}
                      </small>
                    </div>
                    <strong>₹{Math.round(Number(sub.amount_paise || 0) / 100)}</strong>
                  </div>
                ))
              )}

              <h3 style={{ marginTop: 22 }}>Recent Doctor &amp; Trainer Bookings ({(state?.bookings || []).length})</h3>
              {(state?.bookings || []).length === 0 ? (
                <p className="lead" style={{ fontSize: "0.9rem" }}>
                  No bookings yet.
                </p>
              ) : (
                state.bookings.map((b: any, idx: number) => (
                  <div key={idx} className="row">
                    <div>
                      <strong>{b.expert_name}</strong> · <span className="tag">{b.status}</span>
                      <br />
                      <small style={{ color: "var(--muted)" }}>Slot: {b.slot_time}</small>
                    </div>
                    <strong>₹{b.amount_inr}</strong>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
