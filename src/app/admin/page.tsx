"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Download, Pause, Pencil, Play, RefreshCw, Trash2, X } from "lucide-react";
import { useApp } from "@/context/AppContext";

type EditUser = { id: string; name: string; goal: string; tier: string; plan_id: string; is_admin: boolean; origTier: string; days: number };

function toCsv(rows: Record<string, any>[], cols: string[]) {
  const esc = (v: any) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map(r => cols.map(c => esc(r[c])).join(","))].join("\n");
}

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" }) : "–");

export default function AdminPage() {
  const { authReady, user, authToken, setAuthOpen, showToast } = useApp();

  const [state, setState] = useState<any>(null);
  const [status, setStatus] = useState<"loading" | "unauth" | "forbidden" | "error" | "ready">("loading");
  const [errMsg, setErrMsg] = useState("");
  const [tab, setTab] = useState<"users" | "coupons" | "payments">("users");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<EditUser | null>(null);
  const [cp, setCp] = useState({ code: "", pct: 50, plan: "pro_yearly", days: 30, max: 100, note: "" });

  const load = useCallback(async () => {
    setStatus(s => (s === "ready" ? s : "loading"));
    try {
      const hdr: Record<string, string> = {};
      if (authToken) hdr.Authorization = "Bearer " + authToken;
      const r = await fetch("/api/admin", { headers: hdr, cache: "no-store" });
      const data = await r.json().catch(() => ({}));
      if (r.status === 401) return setStatus("unauth");
      if (r.status === 403) {
        setErrMsg(data.email || user?.email || "");
        return setStatus("forbidden");
      }
      if (!r.ok) {
        setErrMsg(data.error || "Couldn't load admin data.");
        return setStatus("error");
      }
      setState(data);
      setStatus("ready");
    } catch {
      setErrMsg("Network error. Check your connection.");
      setStatus("error");
    }
  }, [authToken, user?.email]);

  useEffect(() => {
    if (authReady) load();
  }, [authReady, load, user?.id]);

  async function act(payload: any, okMsg?: string) {
    const hdr: Record<string, string> = { "Content-Type": "application/json" };
    if (authToken) hdr.Authorization = "Bearer " + authToken;
    const r = await fetch("/api/admin", { method: "POST", headers: hdr, body: JSON.stringify(payload) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      if (okMsg) showToast(okMsg, "✓", "good");
      load();
    } else showToast(d?.error || "That didn't work.", "!", "warn");
    return r.ok;
  }

  const users = useMemo(() => {
    const list = state?.profiles || [];
    const s = q.trim().toLowerCase();
    return s ? list.filter((u: any) => `${u.name || ""} ${u.email || ""} ${u.location_city || ""} ${u.goal || ""}`.toLowerCase().includes(s)) : list;
  }, [state, q]);

  if (status === "loading" || !authReady) {
    return (
      <div className="shell page">
        <div className="skeleton" style={{ height: 120, marginBottom: 16 }} />
        <div className="skeleton" style={{ height: 320 }} />
      </div>
    );
  }

  if (status !== "ready") {
    return (
      <div className="shell page">
        <div className="empty" style={{ maxWidth: 560, margin: "40px auto" }}>
          <b>{status === "unauth" ? "Sign in to open the admin panel." : status === "forbidden" ? "This account isn't an admin." : "Couldn't load the admin panel."}</b>
          <span>
            {status === "forbidden"
              ? `${errMsg || "Your account"} doesn't have admin access. Ask an existing admin to add you.`
              : status === "error"
                ? errMsg
                : "Admin tools need a signed-in admin account."}
          </span>
          <div>
            {status === "unauth" ? (
              <button type="button" className="btn" onClick={() => setAuthOpen(true)}>
                Sign in
              </button>
            ) : (
              <button type="button" className="btn btn-quiet" onClick={load}>
                Try again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const st = state.stats || {};

  return (
    <div className="shell page">
      <div className="ph-row">
        <div className="ph">
          <h1>Admin</h1>
          <p className="lead">Signed in as {state.adminEmail}.</p>
        </div>
        <button type="button" className="btn btn-quiet" onClick={load}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {!state.couponsTableReady && (
        <div className="callout callout-warn" style={{ marginBottom: 16 }}>
          <div>The coupons table isn&apos;t reachable. Run supabase/schema.sql and the files in supabase/migrations in the Supabase SQL editor.</div>
        </div>
      )}

      <div className="panel metric-row" style={{ marginBottom: 24 }}>
        <div className="metric">
          <span className="num">{st.totalUsers ?? 0}</span>
          <span className="cap">users (latest 100)</span>
        </div>
        <div className="metric">
          <span className="num">{st.proUsers ?? 0}</span>
          <span className="cap">on Pro</span>
        </div>
        <div className="metric">
          <span className="num">₹{(st.totalRevenueInr ?? 0).toLocaleString("en-IN")}</span>
          <span className="cap">revenue (latest 50 payments)</span>
        </div>
        <div className="metric">
          <span className="num">{st.activeCoupons ?? 0}</span>
          <span className="cap">active coupons</span>
        </div>
        <div className="metric">
          <span className="num">{st.totalMealsScanned ?? 0}</span>
          <span className="cap">recent meal logs</span>
        </div>
      </div>

      <div className="tabs-line" role="tablist">
        {(["users", "coupons", "payments"] as const).map(t => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {t === "users" ? `Users (${state.profiles?.length || 0})` : t === "coupons" ? `Coupons (${state.coupons?.length || 0})` : `Payments (${state.subscriptions?.length || 0})`}
          </button>
        ))}
      </div>

      {tab === "users" && (
        <div className="stack" style={{ ["--gap" as any]: "14px" }}>
          <div className="spread" style={{ flexWrap: "wrap", gap: 10 }}>
            <input className="input" style={{ maxWidth: 340 }} type="search" placeholder="Search name, email, city or goal" value={q} onChange={e => setQ(e.target.value)} aria-label="Search users" />
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => download("fitsaathi-users.csv", toCsv(users, ["id", "email", "name", "goal", "tier", "plan_id", "pro_expires_at", "is_admin", "location_city", "updated_at"]))}
            >
              <Download size={15} /> Export CSV
            </button>
          </div>

          {editing && (
            <form
              className="panel"
              onSubmit={async e => {
                e.preventDefault();
                const payload: any = { action: "update_user", user_id: editing.id, name: editing.name, goal: editing.goal, is_admin: editing.is_admin };
                // Only send tier when it changes, so a name edit never resets a Pro expiry date.
                if (editing.tier !== editing.origTier || (editing.tier === "pro" && editing.days)) {
                  payload.tier = editing.tier;
                  payload.plan_id = editing.plan_id;
                  payload.days = editing.days;
                }
                if (await act(payload, "User updated.")) setEditing(null);
              }}
            >
              <div className="panel-head">
                <h3>Edit {editing.name || "user"}</h3>
                <button type="button" className="icon-btn" aria-label="Cancel" onClick={() => setEditing(null)}>
                  <X size={18} />
                </button>
              </div>
              <div className="form-grid">
                <div>
                  <label className="lbl" htmlFor="eu-name">
                    Name
                  </label>
                  <input id="eu-name" className="input" value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} />
                </div>
                <div>
                  <label className="lbl" htmlFor="eu-goal">
                    Goal
                  </label>
                  <input id="eu-goal" className="input" value={editing.goal} onChange={e => setEditing({ ...editing, goal: e.target.value })} />
                </div>
                <div>
                  <label className="lbl" htmlFor="eu-tier">
                    Plan
                  </label>
                  <select
                    id="eu-tier"
                    className="select"
                    value={editing.tier === "pro" ? editing.plan_id : "free"}
                    onChange={e => {
                      const v = e.target.value;
                      setEditing({ ...editing, tier: v === "free" ? "free" : "pro", plan_id: v === "free" ? editing.plan_id : v, days: v === "pro_monthly" ? 30 : v === "pro_yearly" ? 365 : 0 });
                    }}
                  >
                    <option value="free">Free</option>
                    <option value="pro_monthly">Pro Monthly</option>
                    <option value="pro_yearly">Pro Annual</option>
                  </select>
                </div>
                {editing.tier === "pro" && (
                  <div>
                    <label className="lbl" htmlFor="eu-days">
                      Pro for (days from today)
                    </label>
                    <input id="eu-days" className="input" type="number" min={0} value={editing.days} onChange={e => setEditing({ ...editing, days: Number(e.target.value) })} />
                    <p className="hint">Leave 0 to keep the current expiry.</p>
                  </div>
                )}
                <div>
                  <label className="lbl" htmlFor="eu-role">
                    Role
                  </label>
                  <select id="eu-role" className="select" value={editing.is_admin ? "admin" : "user"} onChange={e => setEditing({ ...editing, is_admin: e.target.value === "admin" })}>
                    <option value="user">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>
              <div className="cluster" style={{ marginTop: 16 }}>
                <button type="submit" className="btn">
                  Save
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Plan</th>
                  <th>Pro until</th>
                  <th>City</th>
                  <th>Last active</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u: any) => {
                  const self = u.id === state.adminId;
                  return (
                    <tr key={u.id}>
                      <td>
                        <b>{u.name || "Unnamed"}</b> {u.is_admin && <span className="pill pill-neel">Admin</span>} {self && <span className="pill">You</span>}
                        <div className="xs muted">{u.email}</div>
                      </td>
                      <td>{u.tier === "pro" ? <span className="pill pill-genda">{u.plan_id === "pro_monthly" ? "Monthly" : "Annual"}</span> : <span className="pill">Free</span>}</td>
                      <td className="tnum">{u.tier === "pro" ? fmtDate(u.pro_expires_at) : "–"}</td>
                      <td>{u.location_city || "–"}</td>
                      <td className="tnum">{fmtDate(u.updated_at)}</td>
                      <td>
                        <div className="row-acts">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Edit ${u.name || u.email}`}
                            title="Edit"
                            onClick={() =>
                              setEditing({ id: u.id, name: u.name || "", goal: u.goal || "", tier: u.tier || "free", origTier: u.tier || "free", plan_id: u.plan_id && u.plan_id !== "free" ? u.plan_id : "pro_yearly", is_admin: Boolean(u.is_admin), days: 0 })
                            }
                          >
                            <Pencil size={16} />
                          </button>
                          {!self && (
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Delete ${u.name || u.email}`}
                              title="Delete"
                              onClick={() => {
                                if (window.confirm(`Delete ${u.email || u.name || u.id}? This removes their login and profile for good.`)) act({ action: "delete_user", user_id: u.id }, "User deleted.");
                              }}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!users.length && (
                  <tr>
                    <td colSpan={6} className="muted" style={{ textAlign: "center", padding: 28 }}>
                      No users match.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "coupons" && (
        <div className="stack" style={{ ["--gap" as any]: "16px" }}>
          <form
            className="panel"
            onSubmit={async e => {
              e.preventDefault();
              if (await act({ action: "create_coupon", code: cp.code, discount_pct: cp.pct, plan_id: cp.plan, duration_days: cp.days, max_uses: cp.max, note: cp.note }, `Coupon ${cp.code.toUpperCase()} saved.`))
                setCp({ ...cp, code: "", note: "" });
            }}
          >
            <h3 style={{ marginBottom: 12 }}>New coupon</h3>
            <div className="form-grid">
              <div>
                <label className="lbl" htmlFor="cp-code">
                  Code
                </label>
                <input id="cp-code" className="input" required minLength={3} value={cp.code} onChange={e => setCp({ ...cp, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} placeholder="DIWALI30" />
              </div>
              <div>
                <label className="lbl" htmlFor="cp-pct">
                  Discount %
                </label>
                <input id="cp-pct" className="input" type="number" min={1} max={100} value={cp.pct} onChange={e => setCp({ ...cp, pct: Number(e.target.value) })} />
                {cp.pct >= 100 && <p className="hint">100% codes unlock Pro free and need sign-in.</p>}
              </div>
              <div>
                <label className="lbl" htmlFor="cp-plan">
                  Plan
                </label>
                <select id="cp-plan" className="select" value={cp.plan} onChange={e => setCp({ ...cp, plan: e.target.value })}>
                  <option value="pro_yearly">Pro Annual</option>
                  <option value="pro_monthly">Pro Monthly</option>
                </select>
              </div>
              {cp.pct >= 100 && (
                <div>
                  <label className="lbl" htmlFor="cp-days">
                    Free days
                  </label>
                  <input id="cp-days" className="input" type="number" min={1} max={365} value={cp.days} onChange={e => setCp({ ...cp, days: Number(e.target.value) })} />
                </div>
              )}
              <div>
                <label className="lbl" htmlFor="cp-max">
                  Max uses
                </label>
                <input id="cp-max" className="input" type="number" min={1} value={cp.max} onChange={e => setCp({ ...cp, max: Number(e.target.value) })} />
              </div>
              <div>
                <label className="lbl" htmlFor="cp-note">
                  Note (internal)
                </label>
                <input id="cp-note" className="input" value={cp.note} onChange={e => setCp({ ...cp, note: e.target.value })} placeholder="Instagram campaign" />
              </div>
            </div>
            <button type="submit" className="btn" style={{ marginTop: 16 }}>
              Save coupon
            </button>
          </form>

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Discount</th>
                  <th>Plan</th>
                  <th>Used</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(state.coupons || []).map((c: any) => (
                  <tr key={c.code}>
                    <td>
                      <b className="tnum">{c.code}</b>
                      {c.note && <div className="xs muted">{c.note}</div>}
                    </td>
                    <td>{c.discount_pct >= 100 ? `Free, ${c.duration_days} days` : `${c.discount_pct}% off`}</td>
                    <td>{c.plan_id === "pro_monthly" ? "Monthly" : c.plan_id === "pro_yearly" ? "Annual" : c.plan_id || "Any"}</td>
                    <td className="tnum">
                      {c.used_count || 0} / {c.max_uses}
                    </td>
                    <td>{c.is_active ? <span className="pill pill-leaf">Active</span> : <span className="pill">Paused</span>}</td>
                    <td>
                      <div className="row-acts">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Copy code"
                          aria-label={`Copy ${c.code}`}
                          onClick={() => {
                            navigator.clipboard?.writeText(c.code);
                            showToast(`Copied ${c.code}.`, "✓", "good");
                          }}
                        >
                          <Copy size={16} />
                        </button>
                        <button type="button" className="icon-btn" title={c.is_active ? "Pause" : "Resume"} aria-label={`${c.is_active ? "Pause" : "Resume"} ${c.code}`} onClick={() => act({ action: "toggle_coupon", code: c.code, is_active: !c.is_active })}>
                          {c.is_active ? <Pause size={16} /> : <Play size={16} />}
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Delete"
                          aria-label={`Delete ${c.code}`}
                          onClick={() => {
                            if (window.confirm(`Delete coupon ${c.code}?`)) act({ action: "delete_coupon", code: c.code }, "Coupon deleted.");
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!state.coupons?.length && (
                  <tr>
                    <td colSpan={6} className="muted" style={{ textAlign: "center", padding: 28 }}>
                      No coupons yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "payments" && (
        <div className="stack" style={{ ["--gap" as any]: "14px" }}>
          <div className="spread">
            <h3>Latest payments</h3>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => download("fitsaathi-payments.csv", toCsv(state.subscriptions || [], ["created_at", "user_id", "plan_id", "amount_paise", "status", "razorpay_order_id", "razorpay_payment_id", "expires_at"]))}
            >
              <Download size={15} /> Export CSV
            </button>
          </div>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Plan</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Payment ID</th>
                  <th>Expires</th>
                </tr>
              </thead>
              <tbody>
                {(state.subscriptions || []).map((s: any, i: number) => (
                  <tr key={s.id || i}>
                    <td className="tnum">{fmtDate(s.created_at)}</td>
                    <td>{s.plan_id}</td>
                    <td className="tnum">₹{Math.round(Number(s.amount_paise || 0) / 100).toLocaleString("en-IN")}</td>
                    <td>
                      <span className={`pill ${s.status === "captured" || s.status === "active" ? "pill-leaf" : ""}`}>{s.status}</span>
                    </td>
                    <td className="xs tnum">{s.razorpay_payment_id || "–"}</td>
                    <td className="tnum">{fmtDate(s.expires_at)}</td>
                  </tr>
                ))}
                {!state.subscriptions?.length && (
                  <tr>
                    <td colSpan={6} className="muted" style={{ textAlign: "center", padding: 28 }}>
                      No payments yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
