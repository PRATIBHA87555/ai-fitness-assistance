"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";

export default function PricingPage() {
  const { isPro, planId, appliedCoupon, clearAppliedCoupon, startCheckout, redeemCoupon } = useApp();
  const [couponCode, setCouponCode] = useState("");
  const [couponMsg, setCouponMsg] = useState("");
  const [couponOk, setCouponOk] = useState(false);

  const pct = appliedCoupon ? appliedCoupon.discountPct : 0;
  const calcPrice = (base: number) => (pct >= 100 ? 0 : pct > 0 ? Math.max(1, Math.round((base * (100 - pct)) / 100)) : base);
  const monthlyFinal = calcPrice(149);
  const yearlyFinal = calcPrice(999);

  async function handleCoupon(e: React.FormEvent) {
    e.preventDefault();
    setCouponOk(false);
    setCouponMsg("Checking coupon...");
    const res = await redeemCoupon(couponCode);
    if (!res.ok) {
      setCouponMsg(res.error || "Invalid coupon code");
      return;
    }
    if (res.freeBypass) {
      setCouponOk(true);
      setCouponMsg(`Coupon ${couponCode.trim().toUpperCase()} redeemed! FitSaathi Pro unlocked free for ${res.data?.durationDays || 30} days.`);
    } else {
      setCouponOk(true);
      setCouponMsg(`${res.discountPct}% discount applied! All prices below are updated.`);
    }
  }

  return (
    <div className="wrap">
      <section style={{ padding: "28px 0 64px" }} className="fs-reveal">
        <div style={{ textAlign: "center", maxWidth: 680, margin: "0 auto 28px" }}>
          <span className="eyebrow">Simple Transparent Pricing</span>
          <h2>Start free. Upgrade when you&apos;re ready.</h2>
          <p className="lead" style={{ margin: "12px auto 0" }}>
            Build your injury-safe plan and track daily habits for free. Go Pro for unlimited Voice AI, full Posture AI, and all 27 exercise demos.
          </p>
        </div>

        {appliedCoupon && (
          <div
            className="note"
            style={{
              maxWidth: 640,
              margin: "0 auto 24px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              background: "color-mix(in srgb, var(--good) 12%, var(--card))"
            }}
          >
            <span>
              <strong>Active Coupon: {appliedCoupon.code}</strong> ({appliedCoupon.discountPct}% OFF applied to plan prices)
            </span>
            <button type="button" className="camb" onClick={clearAppliedCoupon}>
              Clear Coupon
            </button>
          </div>
        )}

        <div className="fs-pricing-grid">
          <div className="card fs-price-card">
            <span className="eyebrow" style={{ marginBottom: 8 }}>Starter</span>
            <h3>Free Forever</h3>
            <div className="fs-price-big">
              ₹0 <span>/ forever</span>
            </div>
            <p className="lead" style={{ fontSize: "0.92rem" }}>
              Everything you need to start safely and build a daily routine.
            </p>
            <ul className="fs-price-list">
              <li>Personalized Indian Workout &amp; Meal Plan</li>
              <li>Injury &amp; Health Condition Exercise Swaps</li>
              <li>TDEE, Heart Rate Zones &amp; Asian BMI Calculator</li>
              <li>Daily Hydration &amp; Workout Streak Tracker</li>
              <li>8 Foundational Exercise Video Demos</li>
              <li>3 Voice AI Chats &amp; 2 Camera Form Checks / day</li>
            </ul>
            <Link className="btn ghost" href="/plan" style={{ width: "100%", textAlign: "center" }}>
              Build Free Plan
            </Link>
          </div>

          <div className="card fs-price-card">
            <span className="eyebrow" style={{ marginBottom: 8 }}>Flexible</span>
            <h3>FitSaathi Pro Monthly</h3>
            <div className="fs-price-big">
              {pct > 0 && (
                <s style={{ fontSize: "1.2rem", color: "var(--muted)", marginRight: 8, fontWeight: 500 }}>₹149</s>
              )}
              ₹{monthlyFinal} <span>/ month</span>
            </div>
            <p className="lead" style={{ fontSize: "0.92rem" }}>
              Full access to AI coaching, posture scoring, and Supabase cloud sync.
            </p>
            <ul className="fs-price-list">
              <li>Unlimited Bilingual Gemini Voice AI Coach</li>
              <li>Unlimited Camera Posture &amp; Rep Counter</li>
              <li>All 27 Pro Exercise Videos &amp; Form Cues</li>
              <li>Real-Time Cloud Sync Across Mobile &amp; Web</li>
              <li>20% Off Online Doctor &amp; Physio Bookings</li>
            </ul>
            {planId === "pro_yearly" ? (
              <button type="button" className="btn ghost" style={{ width: "100%", opacity: 0.78 }} disabled>
                Included in Your Pro Annual Plan
              </button>
            ) : (
              <button type="button" className="btn ghost" style={{ width: "100%" }} onClick={() => startCheckout("pro_monthly")}>
                {planId === "pro_monthly"
                  ? "Current Plan · Extend Monthly"
                  : `Start Monthly · ₹${monthlyFinal}`}
              </button>
            )}
          </div>

          <div className="card fs-price-card featured">
            <span className="fs-best-pill">BEST VALUE · SAVE 44%</span>
            <span className="eyebrow" style={{ marginBottom: 8 }}>Transformation</span>
            <h3>FitSaathi Pro Annual</h3>
            <div className="fs-price-big">
              {pct > 0 && (
                <s style={{ fontSize: "1.2rem", color: "var(--muted)", marginRight: 8, fontWeight: 500 }}>₹999</s>
              )}
              ₹{yearlyFinal} <span>/ year</span>
            </div>
            <p className="lead" style={{ fontSize: "0.92rem" }}>
              Just ₹{Math.round(yearlyFinal / 12)}/month for complete long-term health transformation.
            </p>
            <ul className="fs-price-list">
              <li>Everything in Pro Monthly for 12 Months</li>
              <li>Continuous Cloud Backup &amp; History</li>
              <li>20% Off All Doctor &amp; Trainer Consultations</li>
              <li>Early Access to New Posture Exercises</li>
              <li>Cancel Anytime · Instant UPI / Card Checkout</li>
            </ul>
            <button type="button" className="btn" style={{ width: "100%" }} onClick={() => startCheckout("pro_yearly")}>
              {planId === "pro_monthly"
                ? `Upgrade Further to Annual · ₹${yearlyFinal}`
                : planId === "pro_yearly"
                  ? "Pro Annual Active (Extend +1 yr)"
                  : `Go Pro Annual · ₹${yearlyFinal}`}
            </button>
          </div>
        </div>

        <div className="card fs-reveal" style={{ marginTop: 28, maxWidth: 640, marginLeft: "auto", marginRight: "auto" }}>
          <h4 style={{ textAlign: "center" }}>Have a Promo or Testing Coupon Code?</h4>
          <p className="lead" style={{ fontSize: "0.88rem", textAlign: "center", margin: "4px 0 12px" }}>
            Apply a 100% coupon code (e.g. FITFREE) to unlock Pro free immediately, or a discount code (e.g. PRO50) to reduce plan prices.
          </p>
          <form className="fs-coupon-row" onSubmit={handleCoupon}>
            <input
              type="text"
              className="search"
              placeholder="Enter coupon code (e.g. FITFREE or PRO50)"
              value={couponCode}
              onChange={e => setCouponCode(e.target.value)}
            />
            <button type="submit" className="btn">
              Apply Coupon
            </button>
          </form>
          {couponMsg && (
            <p className="err" style={{ textAlign: "center", marginTop: 6, color: couponOk ? "var(--good)" : undefined }}>
              {couponMsg}
            </p>
          )}
        </div>

        <div className="card fs-reveal" style={{ marginTop: 22, textAlign: "center" }}>
          {planId === "pro_yearly" ? (
            <>
              <span className="eyebrow" style={{ marginBottom: 4 }}>FitSaathi Pro Annual Active</span>
              <p className="lead" style={{ fontSize: "0.94rem", margin: "4px auto 12px" }}>
                You are on our highest tier with full access across all devices.
              </p>
              <button type="button" className="btn ghost" onClick={() => startCheckout("pro_yearly")}>
                Extend Pro Annual (+1 Year)
              </button>
            </>
          ) : planId === "pro_monthly" ? (
            <>
              <span className="eyebrow" style={{ marginBottom: 4 }}>You are on FitSaathi Pro Monthly</span>
              <p className="lead" style={{ fontSize: "0.94rem", margin: "4px auto 12px" }}>
                Want to save 44%? Upgrade to Pro Annual anytime below.
              </p>
              <button type="button" className="btn" onClick={() => startCheckout("pro_yearly")}>
                Upgrade to Annual · ₹{yearlyFinal}/yr
              </button>
            </>
          ) : (
            <p className="lead" style={{ fontSize: "0.94rem", margin: "0 auto" }}>
              {isPro ? "Pro features unlocked." : "Free Starter Plan active. Upgrade anytime with instant Razorpay UPI checkout."}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
