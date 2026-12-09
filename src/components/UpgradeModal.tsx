"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Lock, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { PLANS } from "@/lib/plans";

const HEADLINES: Record<string, [string, string]> = {
  ai: ["You've used today's free coach replies", "Pro gives you unlimited chat and voice with the coach, in Hindi or English."],
  camera: ["You've used today's free form checks", "Pro gives you unlimited camera rep counting and posture feedback."],
  video: ["This demo is part of Pro", "Pro unlocks every exercise video with form cues and the camera check."],
  streak: ["Keep your streak going", "Pro removes the daily limits so nothing stops a good week."],
  account: ["FitSaathi Pro", "Unlimited coach, form checks and every video."],
  general: ["FitSaathi Pro", "Unlimited coach, form checks and every video."]
};

export default function UpgradeModal() {
  const { upgradeModal, closeUpgrade, planId, appliedCoupon, startCheckout, redeemCoupon, sandboxOrder, setSandboxOrder, verifyAndUnlock, previewAvailable, consumePreview } = useApp();

  const dlgRef = useRef<HTMLDialogElement>(null);
  const [couponInp, setCouponInp] = useState("");
  const [couponMsg, setCouponMsg] = useState("");
  const [couponOk, setCouponOk] = useState(false);
  const [busy, setBusy] = useState(false);

  const open = upgradeModal.open || Boolean(sandboxOrder);
  const pct = appliedCoupon ? appliedCoupon.discountPct : 0;
  const price = (paise: number) => {
    const base = paise / 100;
    return pct >= 100 ? 0 : pct > 0 ? Math.max(1, Math.round((base * (100 - pct)) / 100)) : base;
  };
  const monthly = price(PLANS.pro_monthly.amount);
  const yearly = price(PLANS.pro_yearly.amount);
  const save = Math.round((1 - PLANS.pro_yearly.amount / (PLANS.pro_monthly.amount * 12)) * 100);

  useEffect(() => {
    const dlg = dlgRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    else if (!open && dlg.open) dlg.close();
  }, [open]);

  const handleClose = () => {
    setSandboxOrder(null);
    closeUpgrade();
    setCouponMsg("");
  };

  async function handleCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInp.trim()) return;
    setBusy(true);
    setCouponOk(false);
    setCouponMsg("");
    const res = await redeemCoupon(couponInp);
    setBusy(false);
    if (!res.ok) {
      setCouponMsg(res.error || "That code didn't work.");
      return;
    }
    if (!res.freeBypass) {
      setCouponOk(true);
      setCouponMsg(`${res.discountPct}% off applied. Pick a plan to pay the new price.`);
    }
  }

  const [title, sub] = HEADLINES[upgradeModal.reason] || HEADLINES.general;

  return (
    <dialog
      ref={dlgRef}
      className="dlg"
      onClose={handleClose}
      onClick={e => {
        if (e.target === dlgRef.current) handleClose();
      }}
      aria-labelledby="up-h"
    >
      <div className="dlg-head">
        <div>
          <h2 id="up-h">{sandboxOrder ? "Test payment" : title}</h2>
          <p>{sandboxOrder ? "Payments aren't connected on this server, so this is a test run." : sub}</p>
        </div>
        <button type="button" className="icon-btn" onClick={handleClose} aria-label="Close">
          <X size={20} />
        </button>
      </div>

      <div className="dlg-body">
        {sandboxOrder ? (
          <div className="stack" style={{ ["--gap" as any]: "14px" }}>
            <div className="panel-sunk spread">
              <b>{sandboxOrder.orderRes.planLabel}</b>
              <b className="num" style={{ fontSize: "1.4rem" }}>
                ₹{Math.round((sandboxOrder.orderRes.order?.amount || 0) / 100)}
              </b>
            </div>
            <p className="small muted">Add the Razorpay keys in the server settings to take real UPI and card payments.</p>
            <button
              type="button"
              className="btn btn-block"
              onClick={() =>
                verifyAndUnlock(
                  { planId: sandboxOrder.orderRes.planId, demoMode: true, razorpay_order_id: sandboxOrder.orderRes.order.id, razorpay_payment_id: "pay_demo_" + Date.now() },
                  sandboxOrder.onSuccess
                )
              }
            >
              Complete test payment
            </button>
          </div>
        ) : (
          <div className="stack" style={{ ["--gap" as any]: "14px" }}>
            <div className="price-grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="price" style={{ padding: 18 }}>
                <b>Monthly</b>
                <div className="amt">
                  {pct > 0 && <s>₹{PLANS.pro_monthly.amount / 100}</s>}
                  <span className="num">₹{monthly}</span>
                </div>
                <span className="per">for 30 days</span>
                <button type="button" className="btn btn-quiet btn-block" disabled={planId === "pro_yearly"} onClick={() => startCheckout("pro_monthly")}>
                  {planId === "pro_yearly" ? "You have Annual" : planId === "pro_monthly" ? "Add 30 days" : "Choose monthly"}
                </button>
              </div>
              <div className="price best" style={{ padding: 18 }}>
                <span className="flag">Save {save}%</span>
                <b>Annual</b>
                <div className="amt">
                  {pct > 0 && <s>₹{PLANS.pro_yearly.amount / 100}</s>}
                  <span className="num">₹{yearly}</span>
                </div>
                <span className="per">₹{Math.round(yearly / 12)} a month</span>
                <button type="button" className="btn btn-accent btn-block" onClick={() => startCheckout("pro_yearly")}>
                  {planId === "pro_yearly" ? "Add a year" : "Choose annual"}
                </button>
              </div>
            </div>

            <ul className="stack small" style={{ ["--gap" as any]: "6px", listStyle: "none", padding: 0, margin: 0 }}>
              {["Unlimited coach chat and voice, Hindi or English", "Unlimited camera form checks and rep counting", "Every exercise video", "Unlimited food scans"].map(t => (
                <li key={t} style={{ display: "flex", gap: 8 }}>
                  <Check size={16} color="var(--leaf)" style={{ flex: "none", marginTop: 3 }} /> {t}
                </li>
              ))}
            </ul>

            {upgradeModal.previewCb && previewAvailable && (
              <button
                type="button"
                className="btn btn-ghost btn-block"
                onClick={() => {
                  const cb = upgradeModal.previewCb;
                  if (!consumePreview()) return;
                  closeUpgrade();
                  cb?.();
                }}
              >
                <Lock size={15} /> Watch this one free (1 a day)
              </button>
            )}

            <form className="input-group" onSubmit={handleCoupon}>
              <input className="input" type="text" placeholder="Coupon code" aria-label="Coupon code" value={couponInp} onChange={e => setCouponInp(e.target.value.toUpperCase())} autoCapitalize="characters" />
              <button type="submit" className="btn btn-quiet" disabled={busy || !couponInp.trim()}>
                Apply
              </button>
            </form>
            {couponMsg && (
              <p className={couponOk ? "ok-text" : "err-text"} role="status">
                {couponMsg}
              </p>
            )}
            <p className="xs faint" style={{ textAlign: "center" }}>
              One-time payment through Razorpay: UPI, cards or netbanking. No auto-renewal.
            </p>
          </div>
        )}
      </div>
    </dialog>
  );
}
