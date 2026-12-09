"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Mail, ShieldCheck, X } from "lucide-react";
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
  const [mode, setMode] = useState<"in" | "up">("in");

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
      setErr("Enter your email and a password of at least 6 characters.");
      return;
    }
    if (!sb) {
      setErr("Accounts aren't set up on this server yet. Your data is still saved on this device.");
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
        showToast("Signed in. Your progress is synced.", "✓", "good");
      } else {
        setOkMsg("Check your inbox and tap the link to confirm your account.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleMagicLink() {
    setErr("");
    setOkMsg("");
    if (!email.trim()) {
      setErr("Enter your email first, then we'll send you a sign-in link.");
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
      else setOkMsg("Sign-in link sent. Open it on this device.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setErr("");
    setOkMsg("");
    if (!sb) return;
    if (!googleEnabled) {
      setErr("Google sign-in isn't switched on yet. Use your email below.");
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

  const planLabel = planId === "pro_yearly" ? "Pro Annual" : planId === "pro_monthly" ? "Pro Monthly" : "Free";
  const close = () => {
    setAuthOpen(false);
    setErr("");
    setOkMsg("");
  };

  return (
    <dialog
      ref={dlgRef}
      className="dlg"
      aria-labelledby="auth-h"
      onClose={close}
      onClick={e => {
        if (e.target === dlgRef.current) close();
      }}
    >
      <div className="dlg-head">
        <div>
          <h2 id="auth-h">{user ? displayName || "Your account" : mode === "in" ? "Sign in" : "Create your account"}</h2>
          <p>{user ? user.email : "Keep your plan, streak and meals safe, and use them on any phone."}</p>
        </div>
        <button type="button" className="icon-btn" onClick={close} aria-label="Close">
          <X size={20} />
        </button>
      </div>

      <div className="dlg-body">
        {user ? (
          <div className="stack" style={{ ["--gap" as any]: "10px" }}>
            <div className="panel-sunk spread">
              <span>Membership</span>
              <span className={`pill ${isPro ? "pill-genda" : ""}`}>{planLabel}</span>
            </div>
            <Link href="/profile" className="btn btn-block" onClick={close}>
              Profile and settings
            </Link>
            {isAdmin && (
              <Link href="/admin" className="btn btn-quiet btn-block" onClick={close}>
                <ShieldCheck size={17} /> Admin
              </Link>
            )}
            {(!isPro || planId === "pro_monthly") && (
              <button
                type="button"
                className="btn btn-accent btn-block"
                onClick={() => {
                  close();
                  openUpgrade("account");
                }}
              >
                {isPro ? "Switch to Annual" : "See Pro"}
              </button>
            )}
            <button
              type="button"
              className="btn btn-quiet btn-block"
              onClick={async () => {
                await syncAllToSupabase();
                showToast("Synced.", "✓", "good");
              }}
            >
              Sync now
            </button>
            <button type="button" className="btn btn-ghost btn-block" onClick={signOut}>
              <LogOut size={17} /> Sign out
            </button>
          </div>
        ) : (
          <div className="stack" style={{ ["--gap" as any]: "14px" }}>
            <div className="seg" role="tablist" style={{ width: "100%" }}>
              <button type="button" role="tab" aria-selected={mode === "in"} style={{ flex: 1 }} onClick={() => setMode("in")}>
                Sign in
              </button>
              <button type="button" role="tab" aria-selected={mode === "up"} style={{ flex: 1 }} onClick={() => setMode("up")}>
                New account
              </button>
            </div>

            {sb && (
              <button type="button" className="btn btn-quiet btn-block" onClick={handleGoogle} disabled={busy}>
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                  <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                  <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                  <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
                </svg>
                Continue with Google
              </button>
            )}

            <form
              className="stack"
              style={{ ["--gap" as any]: "12px" }}
              onSubmit={e => {
                e.preventDefault();
                handleEmailAuth(mode === "up");
              }}
            >
              {mode === "up" && (
                <div>
                  <label className="lbl" htmlFor="au-name">
                    Name
                  </label>
                  <input id="au-name" className="input" type="text" autoComplete="name" value={name} onChange={e => setName(e.target.value)} />
                </div>
              )}
              <div>
                <label className="lbl" htmlFor="au-email">
                  Email
                </label>
                <input id="au-email" className="input" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="lbl" htmlFor="au-pw">
                  Password
                </label>
                <input
                  id="au-pw"
                  className="input"
                  type="password"
                  minLength={6}
                  autoComplete={mode === "up" ? "new-password" : "current-password"}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
                {mode === "up" && <p className="hint">At least 6 characters.</p>}
              </div>
              {err && (
                <p className="err-text" role="alert">
                  {err}
                </p>
              )}
              {okMsg && (
                <p className="ok-text" role="status">
                  {okMsg}
                </p>
              )}
              <button type="submit" className="btn btn-block btn-lg" disabled={busy}>
                {busy ? <span className="spin" aria-hidden="true" /> : null}
                {mode === "up" ? "Create account" : "Sign in"}
              </button>
              {sb && mode === "in" && (
                <button type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={handleMagicLink}>
                  <Mail size={17} /> Email me a sign-in link instead
                </button>
              )}
            </form>
          </div>
        )}
      </div>
    </dialog>
  );
}
