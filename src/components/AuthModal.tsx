"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { getBrowserSupabase } from "@/lib/supabase/client";

export default function AuthModal() {
  const pathname = usePathname() || "/";
  const {
    config,
    googleEnabled,
    user,
    displayName,
    isPro,
    planId,
    isAdmin,
    authOpen,
    setAuthOpen,
    openUpgrade,
    syncAllToSupabase,
    signOut,
    showToast
  } = useApp();

  const dlgRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dlg = dlgRef.current;
    if (!dlg) return;
    if (authOpen && !dlg.open) dlg.showModal();
    else if (!authOpen && dlg.open) dlg.close();
  }, [authOpen]);

  const sb = getBrowserSupabase(config.supabaseUrl, config.supabaseAnonKey);

  async function handleEmailAuth(isSignUp: boolean) {
    setErr("");
    setOkMsg("");
    if (!email.trim() || password.length < 6) {
      setErr("Enter a valid email and password (min 6 characters).");
      return;
    }
    if (!sb) {
      setErr("Supabase environment variables are not configured yet.");
      return;
    }
    setBusy(true);
    try {
      const res = isSignUp
        ? await sb.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() } } })
        : await sb.auth.signInWithPassword({ email: email.trim(), password });

      if (res.error) {
        setErr(res.error.message);
        return;
      }
      if (res.data?.session) {
        await syncAllToSupabase();
        setAuthOpen(false);
        showToast("Signed in & synced with Supabase!", "✓", "good");
      } else {
        setOkMsg("Check your email inbox to confirm your account.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleMagicLink() {
    setErr("");
    setOkMsg("");
    if (!email.trim()) {
      setErr("Enter your email address first to receive a Magic Link.");
      return;
    }
    if (!sb) return;
    setBusy(true);
    try {
      const { error } = await sb.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(pathname)}`
        }
      });
      if (error) setErr(error.message);
      else setOkMsg("Magic login link sent! Open your email inbox to sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setErr("");
    setOkMsg("");
    if (!sb) return;
    if (!googleEnabled) {
      setErr("Google OAuth is disabled in Supabase (Authentication → Providers → Google). Use Email/Password or Magic Link below.");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(pathname)}`
        }
      });
      if (error) setErr(error.message || "Google sign-in failed.");
      else if (data?.url) window.location.href = data.url;
    } finally {
      setBusy(false);
    }
  }

  const planLabel = planId === "pro_yearly" ? "PRO ANNUAL" : planId === "pro_monthly" ? "PRO MONTHLY" : "FREE TIER";

  return (
    <dialog
      ref={dlgRef}
      id="fsAuthDlg"
      className="fs-modal"
      onClose={() => setAuthOpen(false)}
      onClick={e => {
        if (e.target === dlgRef.current) setAuthOpen(false);
      }}
    >
      <div className="fs-modal-head">
        <div>
          <span className="eyebrow" style={{ marginBottom: 4 }}>FitSaathi Cloud Account</span>
          <h3>{user ? "Account & Cloud Sync" : "Save & Sync Your Progress"}</h3>
        </div>
        <button type="button" className="fs-modal-close" onClick={() => setAuthOpen(false)} aria-label="Close">
          ×
        </button>
      </div>

      {user ? (
        <div>
          <div className="fs-acct-box">
            <div className="fs-acct-row">
              <div>
                <strong>{displayName}</strong>
                <small>{user.email || ""}</small>
              </div>
              <span className={`fs-tier-badge ${isPro ? "pro" : "free"}`}>{planLabel}</span>
            </div>
            <p className="fs-sync-status">● {sb ? "Supabase Cloud Connected (Real-Time)" : "Local Preview"}</p>
          </div>

          <div className="fs-acct-actions">
            {!isPro && (
              <button
                type="button"
                className="btn"
                style={{ width: "100%" }}
                onClick={() => {
                  setAuthOpen(false);
                  openUpgrade("account");
                }}
              >
                Upgrade to FitSaathi Pro (₹149/mo)
              </button>
            )}
            {isPro && planId === "pro_monthly" && (
              <>
                <div className="note">Pro Monthly is active. Save 44% by switching to Annual.</div>
                <button
                  type="button"
                  className="btn"
                  style={{ width: "100%" }}
                  onClick={() => {
                    setAuthOpen(false);
                    openUpgrade("account");
                  }}
                >
                  Upgrade to Pro Annual (₹999/yr)
                </button>
              </>
            )}
            {isPro && planId === "pro_yearly" && (
              <>
                <div className="note">Pro Annual is active. Unlimited AI Coach, 27 demos &amp; Posture AI unlocked.</div>
                <button
                  type="button"
                  className="btn ghost"
                  style={{ width: "100%" }}
                  onClick={() => {
                    setAuthOpen(false);
                    openUpgrade("account");
                  }}
                >
                  Manage / Extend Plan
                </button>
              </>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                className="btn ghost"
                style={{ width: "100%", textAlign: "center" }}
                onClick={() => setAuthOpen(false)}
              >
                Open Admin Console
              </Link>
            )}
            <button
              type="button"
              className="btn ghost"
              style={{ width: "100%" }}
              onClick={async () => {
                await syncAllToSupabase();
                showToast("Progress & workout logs synced to Supabase.", "✓", "good");
              }}
            >
              Sync Progress Now
            </button>
            <button
              type="button"
              className="btn ghost"
              style={{ width: "100%", color: "var(--bad)" }}
              onClick={signOut}
            >
              Sign out
            </button>
          </div>
        </div>
      ) : (
        <div>
          <p className="lead" style={{ fontSize: "0.92rem", marginBottom: 16 }}>
            Sign in to back up your workout streaks, posture scores, meals, and Pro membership across devices.
          </p>
          {sb && (
            <>
              <button
                type="button"
                className="btn ghost"
                style={{ width: "100%", marginBottom: 12 }}
                onClick={handleGoogle}
                disabled={busy}
              >
                Continue with Google
              </button>
              <div className="fs-or">
                <span>or with email</span>
              </div>
            </>
          )}
          <form
            className="fs-auth-form"
            onSubmit={e => {
              e.preventDefault();
              handleEmailAuth(false);
            }}
          >
            <input
              type="text"
              placeholder="Your name (for new accounts)"
              autoComplete="name"
              value={name}
              onChange={e => setName(e.target.value)}
            />
            <input
              type="email"
              placeholder="Email address"
              required
              autoComplete="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
            <input
              type="password"
              placeholder="Password (min 6 chars)"
              minLength={6}
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
            {err && <p className="err">{err}</p>}
            {okMsg && <p className="err" style={{ color: "var(--good)" }}>{okMsg}</p>}
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="btn" style={{ flex: 1 }} disabled={busy}>
                Sign In
              </button>
              <button
                type="button"
                className="btn ghost"
                style={{ flex: 1 }}
                disabled={busy}
                onClick={() => handleEmailAuth(true)}
              >
                Create Account
              </button>
            </div>
            {sb && (
              <button
                type="button"
                className="btn ghost"
                style={{ width: "100%", fontSize: "0.86rem" }}
                disabled={busy}
                onClick={handleMagicLink}
              >
                Send 1-Tap Magic Login Link to Email
              </button>
            )}
          </form>
        </div>
      )}
    </dialog>
  );
}
