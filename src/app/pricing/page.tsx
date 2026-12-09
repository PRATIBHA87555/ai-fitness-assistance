"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { PLANS } from "@/lib/plans";
import { EXERCISE_NAMES, FREE_EXERCISES } from "@/lib/fitness-engine";

const FAQ: [string, string][] = [
  ["Does it renew automatically?", "No. You pay once for 30 days or 365 days. When it ends you go back to the free plan, and nothing is charged unless you buy again."],
  ["How do I pay?", "Through Razorpay: UPI (GPay, PhonePe, Paytm), debit or credit card, or netbanking. FitSaathi never sees your card or UPI PIN."],
  ["What if I buy again before it ends?", "The new days are added on top of what you have left. You don't lose anything by renewing early."],
  ["Is my health data safe?", "Your plan and logs stay on your device. If you sign in, they sync to your private account so you can use another phone. Camera video is processed on your device and never uploaded."],
  ["Is FitSaathi a replacement for a doctor?", "No. It flags warning signs and adjusts exercises for common conditions, but it doesn't diagnose. For pain, BP, diabetes, heart issues or pregnancy, see a doctor. The Find care page lists clinics and physios near you."],
  ["Can I get a refund?", "If a payment went through but Pro didn't unlock, write to us from your profile page with the payment ID and we'll fix it or refund you."]
];

type Row = [string, string | boolean, string | boolean];
const ROWS: Row[] = [
  ["Personal workout and Indian meal plan", true, true],
  ["Plan adjusted for knee, back, BP, diabetes and more", true, true],
  ["Daily checklist, water, weight and streaks", true, true],
  ["Guided workout with timers and voice", true, true],
  ["Coach replies (chat or voice, Hindi or English)", "3 a day", "Unlimited"],
  ["Food photo scans", "2 a day", "Unlimited"],
  ["Camera form checks and rep counting", "2 a day", "Unlimited"],
  ["Exercise videos", `${FREE_EXERCISES.size} of ${EXERCISE_NAMES.length}`, `All ${EXERCISE_NAMES.length}`],
  ["Find physios, doctors and gyms nearby", true, true],
  ["Sync across devices (with sign-in)", true, true]
];

function Cell({ v }: { v: string | boolean }) {
  if (v === true) return <Check size={18} className="yes" aria-label="Included" />;
  if (v === false) return <Minus size={18} className="no" aria-label="Not included" />;
  return <span className="tnum">{v}</span>;
}

export default function PricingPage() {
  const { isPro, planId, appliedCoupon, clearAppliedCoupon, startCheckout, redeemCoupon, cloudProfile } = useApp();
  const [couponCode, setCouponCode] = useState("");
  const [couponMsg, setCouponMsg] = useState("");
  const [couponOk, setCouponOk] = useState(false);
  const [busy, setBusy] = useState(false);

  const pct = appliedCoupon ? appliedCoupon.discountPct : 0;
  const price = (paise: number) => {
    const base = paise / 100;
    return pct >= 100 ? 0 : pct > 0 ? Math.max(1, Math.round((base * (100 - pct)) / 100)) : base;
  };
  const monthly = price(PLANS.pro_monthly.amount);
  const yearly = price(PLANS.pro_yearly.amount);
  const save = Math.round((1 - PLANS.pro_yearly.amount / (PLANS.pro_monthly.amount * 12)) * 100);
  const expires = cloudProfile?.pro_expires_at ? new Date(cloudProfile.pro_expires_at) : null;

  async function handleCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setBusy(true);
    setCouponOk(false);
    setCouponMsg("");
    const res = await redeemCoupon(couponCode);
    setBusy(false);
    if (!res.ok) {
      setCouponMsg(res.error || "That code didn't work.");
      return;
    }
    setCouponOk(true);
    setCouponMsg(
      res.freeBypass
        ? `Code accepted. Pro is unlocked for ${res.data?.durationDays || 30} days.`
        : `${res.discountPct}% off applied. The prices above are updated.`
    );
  }

  return (
    <div className="shell page">
      <div className="ph" style={{ textAlign: "center", marginInline: "auto", maxWidth: 640 }}>
        <h1>Less than a cup of chai a week.</h1>
        <p className="lead" style={{ marginInline: "auto" }}>
          The plan, meals and tracking are free for good. Pro removes the daily limits on the coach, food scans and camera checks.
        </p>
      </div>

      {isPro && (
        <div className="callout callout-good" style={{ maxWidth: 720, margin: "0 auto 24px" }}>
          <Check size={20} />
          <div>
            <strong>You&apos;re on Pro{planId === "pro_yearly" ? " Annual" : planId === "pro_monthly" ? " Monthly" : ""}.</strong>{" "}
            {expires ? `Active until ${expires.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.` : ""} Buying again adds days on top.
          </div>
        </div>
      )}

      <div className="price-grid" style={{ marginBottom: 20 }}>
        <div className="price">
          <h3>Free</h3>
          <div className="amt">
            <span className="num">₹0</span>
          </div>
          <span className="per">Always</span>
          <ul>
            <li>
              <Check size={17} /> Personal workout and meal plan
            </li>
            <li>
              <Check size={17} /> 3 coach replies a day
            </li>
            <li>
              <Check size={17} /> 2 food scans and 2 form checks a day
            </li>
            <li>
              <Check size={17} /> {FREE_EXERCISES.size} exercise videos
            </li>
          </ul>
          <Link href="/plan" className="btn btn-quiet btn-block">
            {isPro ? "Your plan" : "Start free"}
          </Link>
        </div>

        <div className="price">
          <h3>Pro Monthly</h3>
          <div className="amt">
            {pct > 0 && <s>₹{PLANS.pro_monthly.amount / 100}</s>}
            <span className="num">₹{monthly}</span>
          </div>
          <span className="per">for 30 days, paid once</span>
          <ul>
            <li>
              <Check size={17} /> Unlimited coach, chat and voice
            </li>
            <li>
              <Check size={17} /> Unlimited food scans
            </li>
            <li>
              <Check size={17} /> Unlimited camera form checks
            </li>
            <li>
              <Check size={17} /> All {EXERCISE_NAMES.length} exercise videos
            </li>
          </ul>
          <button type="button" className="btn btn-block" disabled={planId === "pro_yearly"} onClick={() => startCheckout("pro_monthly")}>
            {planId === "pro_yearly" ? "You have Annual" : planId === "pro_monthly" ? "Add 30 days" : `Get Monthly for ₹${monthly}`}
          </button>
        </div>

        <div className="price best">
          <span className="flag pill pill-solid" style={{ background: "var(--genda)", color: "var(--genda-on)" }}>
            Save {save}%
          </span>
          <h3>Pro Annual</h3>
          <div className="amt">
            {pct > 0 && <s>₹{PLANS.pro_yearly.amount / 100}</s>}
            <span className="num">₹{yearly}</span>
          </div>
          <span className="per">₹{Math.round(yearly / 12)} a month, paid once for 365 days</span>
          <ul>
            <li>
              <Check size={17} /> Everything in Pro Monthly
            </li>
            <li>
              <Check size={17} /> A full year to build the habit
            </li>
            <li>
              <Check size={17} /> Priority support
            </li>
          </ul>
          <button type="button" className="btn btn-accent btn-block" onClick={() => startCheckout("pro_yearly")}>
            {planId === "pro_yearly" ? "Add a year" : `Get Annual for ₹${yearly}`}
          </button>
        </div>
      </div>

      <div style={{ maxWidth: 520, margin: "0 auto 56px" }}>
        {appliedCoupon ? (
          <div className="spread panel-sunk" style={{ padding: "12px 16px", borderRadius: "var(--r-m)" }}>
            <span className="small">
              Code <b>{appliedCoupon.code}</b>: {appliedCoupon.discountPct}% off
            </span>
            <button type="button" className="link small" onClick={clearAppliedCoupon}>
              Remove
            </button>
          </div>
        ) : (
          <form className="input-group" onSubmit={handleCoupon}>
            <input className="input" type="text" placeholder="Have a coupon code?" aria-label="Coupon code" value={couponCode} onChange={e => setCouponCode(e.target.value.toUpperCase())} />
            <button type="submit" className="btn btn-quiet" disabled={busy || !couponCode.trim()}>
              Apply
            </button>
          </form>
        )}
        {couponMsg && (
          <p className={couponOk ? "ok-text" : "err-text"} role="status" style={{ marginTop: 8 }}>
            {couponMsg}
          </p>
        )}
        <p className="xs faint" style={{ textAlign: "center", marginTop: 10 }}>
          Secure payment by Razorpay. UPI, cards and netbanking. No auto-renewal.
        </p>
      </div>

      <section className="section" aria-labelledby="cmp-h" style={{ paddingTop: 0 }}>
        <div className="sec-head">
          <h2 id="cmp-h">Free and Pro, side by side</h2>
        </div>
        <div className="data-table-wrap">
          <table className="compare">
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col">Free</th>
                <th scope="col">Pro</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([f, a, b]) => (
                <tr key={f}>
                  <th scope="row" style={{ fontWeight: 500 }}>
                    {f}
                  </th>
                  <td>
                    <Cell v={a} />
                  </td>
                  <td>
                    <Cell v={b} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section" aria-labelledby="faq-h">
        <div className="sec-head">
          <h2 id="faq-h">Questions</h2>
        </div>
        <div className="faq" style={{ maxWidth: 760 }}>
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
