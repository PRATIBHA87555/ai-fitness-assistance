"use client";

import React, { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";

export default function UpgradeModal() {
  const {
    upgradeModal,
    closeUpgrade,
    planId,
    appliedCoupon,
    startCheckout,
    redeemCoupon,
    sandboxOrder,
    setSandboxOrder,
    verifyAndUnlock
  } = useApp();

  const dlgRef = useRef<HTMLDialogElement>(null);
  const [couponInp, setCouponInp] = useState("");
  const [couponMsg, setCouponMsg] = useState("");
  const [couponOk, setCouponOk] = useState(false);

  const open = upgradeModal.open || Boolean(sandboxOrder);
  const pct = appliedCoupon ? appliedCoupon.discountPct : 0;
  const calcPrice = (base: number) => (pct >= 100 ? 0 : pct > 0 ? Math.max(1, Math.round((base * (100 - pct)) / 100)) : base);
  const monthlyFinal = calcPrice(149);
  const yearlyFinal = calcPrice(999);

  useEffect(() => {
    const dlg = dlgRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    else if (!open && dlg.open) dlg.close();
  }, [open]);

  const headlines: Record<string, string> = {
    ai: "Daily free AI limit reached",
    camera: "Daily free Posture AI limit reached",
    video: "Unlock all 27 Pro Exercise Video Demos",
    streak: "Keep your streak unstoppable with Pro",
    account: planId === "pro_monthly" ? "Upgrade Further to Pro Annual (Save 44%)" : "Upgrade to FitSaathi Pro",
    general: planId === "pro_monthly" ? "Upgrade Your Plan to Annual & Save 44%" : "Unlock Your Full AI Fitness Coach"
  };

  const handleClose = () => {
    setSandboxOrder(null);
    closeUpgrade();
  };

  async function handleCoupon(e: React.FormEvent) {
    e.preventDefault();
    setCouponOk(false);
    setCouponMsg("Checking coupon...");
    const res = await redeemCoupon(couponInp);
    if (!res.ok) {
      setCouponMsg(res.error || "Invalid coupon");
      return;
    }
    if (!res.freeBypass) {
      setCouponOk(true);
      setCouponMsg(`${res.discountPct}% off applied! Choose any plan above to pay.`);
    }
  }

  return (
    <dialog
      ref={dlgRef}
      id="fsProDlg"
      className="fs-modal fs-pro-modal"
      onClose={handleClose}
      onClick={e => {
        if (e.target === dlgRef.current) handleClose();
      }}
    >
      <div className="fs-modal-head">
        <div>
          <span className="eyebrow" style={{ marginBottom: 4 }}>FitSaathi Pro Membership</span>
          <h3>{sandboxOrder ? "Razorpay Checkout Preview" : headlines[upgradeModal.reason] || headlines.general}</h3>
        </div>
        <button type="button" className="fs-modal-close" onClick={handleClose} aria-label="Close">
          ×
        </button>
      </div>

      {sandboxOrder ? (
        <div className="fs-rzp-sandbox">
          <div className="fs-rzp-top">
            <div>
              <small>RAZORPAY SANDBOX PREVIEW</small>
              <h4>{sandboxOrder.orderRes.planLabel}</h4>
            </div>
            <div className="fs-rzp-amt">₹{Math.round((sandboxOrder.orderRes.order?.amount || 0) / 100)}</div>
          </div>
          <p className="lead" style={{ fontSize: "0.86rem", margin: "10px 0 14px" }}>
            Configure <code>RAZORPAY_KEY_ID</code> &amp; <code>RAZORPAY_KEY_SECRET</code> in Vercel Environment Variables to switch to live UPI / Card checkout.
          </p>
          <button
            type="button"
            className="btn"
            style={{ width: "100%", marginTop: 12 }}
            onClick={() =>
              verifyAndUnlock(
                {
                  planId: sandboxOrder.orderRes.planId,
                  demoMode: true,
                  razorpay_order_id: sandboxOrder.orderRes.order.id,
                  razorpay_payment_id: "pay_demo_" + Date.now()
                },
                sandboxOrder.onSuccess
              )
            }
          >
            Simulate Successful Payment (₹{Math.round((sandboxOrder.orderRes.order?.amount || 0) / 100)})
          </button>
        </div>
      ) : (
        <div>
          <p className="lead" style={{ fontSize: "0.94rem", marginBottom: 16 }}>
            Get unlimited real-time camera form coaching, bilingual Voice AI, all 27 exercise tutorials, and 20% off doctor consultations.
          </p>
          <div className="fs-plan-cards">
            <div className="fs-plan-opt">
              <div className="fs-plan-opt-head">
                <strong>Pro Monthly</strong>
                <span className="fs-plan-price">
                  {pct > 0 && <s style={{ fontSize: "0.85rem", color: "var(--muted)", marginRight: 5 }}>₹149</s>}
                  ₹{monthlyFinal}<small>/mo</small>
                </span>
              </div>
              <ul>
                <li>Unlimited Gemini Voice AI Coach</li>
                <li>Unlimited Camera Rep &amp; Posture AI</li>
                <li>Full 27-Exercise Video Library</li>
              </ul>
              {planId === "pro_yearly" ? (
                <button type="button" className="btn ghost" style={{ width: "100%", opacity: 0.78 }} disabled>
                  Included in Pro Annual
                </button>
              ) : (
                <button type="button" className="btn ghost" style={{ width: "100%" }} onClick={() => startCheckout("pro_monthly")}>
                  {planId === "pro_monthly" ? "Current Plan (Extend +1 mo)" : `Choose Monthly · ₹${monthlyFinal}`}
                </button>
              )}
            </div>

            <div className="fs-plan-opt best">
              <span className="fs-best-pill">BEST VALUE · SAVE 44%</span>
              <div className="fs-plan-opt-head">
                <strong>Pro Annual</strong>
                <span className="fs-plan-price">
                  {pct > 0 && <s style={{ fontSize: "0.85rem", color: "var(--muted)", marginRight: 5 }}>₹999</s>}
                  ₹{yearlyFinal}<small>/yr</small>
                </span>
              </div>
              <ul>
                <li>Everything in Monthly (₹{Math.round(yearlyFinal / 12)}/mo)</li>
                <li>Cloud Sync Across All Devices</li>
                <li>20% Off Online Physio &amp; Doctors</li>
              </ul>
              <button
                type="button"
                className="btn"
                style={{ width: "100%" }}
                onClick={() => startCheckout("pro_yearly")}
              >
                {planId === "pro_monthly"
                  ? `Upgrade to Annual · ₹${yearlyFinal}/yr`
                  : planId === "pro_yearly"
                    ? "Current Plan (Extend +1 yr)"
                    : `Unlock Annual · ₹${yearlyFinal}`}
              </button>
            </div>
          </div>

          {upgradeModal.previewCb && (
            <button
              type="button"
              className="btn ghost"
              style={{ width: "100%", marginTop: 12 }}
              onClick={() => {
                const cb = upgradeModal.previewCb;
                closeUpgrade();
                if (cb) cb();
              }}
            >
              Watch 1 Pro Exercise Free Today
            </button>
          )}

          <form className="fs-coupon-row" onSubmit={handleCoupon}>
            <input
              type="text"
              className="search"
              placeholder="Have a coupon code? (e.g. FITFREE)"
              value={couponInp}
              onChange={e => setCouponInp(e.target.value)}
            />
            <button type="submit" className="btn ghost">
              Apply
            </button>
          </form>
          {couponMsg && (
            <p className="err" style={{ fontSize: "0.84rem", margin: "4px 0 0", color: couponOk ? "var(--good)" : undefined }}>
              {couponMsg}
            </p>
          )}
          <p style={{ textAlign: "center", fontSize: "0.76rem", color: "var(--muted)", marginTop: 10 }}>
            Secured by Razorpay · UPI, GPay, PhonePe, Cards &amp; Netbanking · Cancel anytime
          </p>
        </div>
      )}
    </dialog>
  );
}
