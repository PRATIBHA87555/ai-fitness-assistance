"use client";

import React, { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { CONCERN_FILTERS, DOC_LABELS, EXPERTS_CATALOG, suggestProfileCare } from "@/lib/experts-data";

interface NearbyPlace {
  name: string;
  category: string;
  matchTag?: string;
  rating?: string;
  address: string;
  hours?: string;
  phone?: string;
  website?: string;
  distanceKm?: number | null;
  mapsUrl: string;
}

const NEARBY_CATS = [
  ["all", "All Nearby"],
  ["doctor", "Doctors & Clinics"],
  ["physio", "Physiotherapists"],
  ["trainer", "Personal Trainers"],
  ["gym", "Gyms & Studios"]
] as const;

export default function ExpertsPage() {
  const { profile, savedPlan, authToken, isPro, startCheckout, bookings, addBooking, setAiOpen } = useApp();

  // Nearby search state
  const [cityInput, setCityInput] = useState("");
  const [activeCat, setActiveCat] = useState("all");
  const [statusText, setStatusText] = useState("");
  const [sourceBadge, setSourceBadge] = useState("");
  const [aiTip, setAiTip] = useState("");
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [currentCity, setCurrentCity] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState("");

  // Online Experts directory state
  const [dirTab, setDirTab] = useState<"d" | "t">("d");
  const [concernIdx, setConcernIdx] = useState(0);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("fs_last_loc") || "null");
      if (saved?.city) setCityInput(saved.city);
      if (saved?.lat && saved?.lng) {
        searchNearby({ lat: saved.lat, lng: saved.lng, city: saved.city }, "all");
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const pr = suggestProfileCare(profile.cond, savedPlan?.ws?.cat, profile.age);
    if (pr) {
      const idx = CONCERN_FILTERS.findIndex((g, j) => j > 0 && g[1] && g[1].some(s => pr.doc.includes(s)));
      if (idx > 0) setConcernIdx(idx);
    }
  }, [profile, savedPlan]);

  async function searchNearby(payload: { lat?: number; lng?: number; city?: string }, catOverride?: string) {
    const cat = catOverride ?? activeCat;
    setSearching(true);
    setSearchErr("");
    setStatusText("Searching verified specialists and studios nearby...");
    setAiTip("");

    const hdr: Record<string, string> = { "Content-Type": "application/json" };
    if (authToken) hdr.Authorization = "Bearer " + authToken;

    try {
      const r = await fetch("/api/nearby-experts", {
        method: "POST",
        headers: hdr,
        body: JSON.stringify({ ...payload, category: cat, conditions: profile.cond || [] })
      });
      const j = await r.json();
      if (!r.ok) {
        setSearchErr(j.error || "Could not fetch nearby places.");
        setStatusText("");
        setPlaces([]);
        return;
      }

      try {
        localStorage.setItem("fs_last_loc", JSON.stringify({ city: j.city, lat: j.lat, lng: j.lng }));
      } catch {}
      if (j.city && !cityInput) setCityInput(j.city);
      setCurrentCity(j.city || "Your area");
      setSourceBadge(j.source || "");
      setPlaces(j.places || []);
      setAiTip(j.aiTip || "");
      setStatusText("");
    } catch {
      setSearchErr("Live directory search temporarily unavailable. Use Google Maps directly below.");
      setStatusText("");
    } finally {
      setSearching(false);
    }
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setSearchErr("GPS not supported in this browser. Type your city above.");
      return;
    }
    setSearchErr("");
    setStatusText("Detecting your GPS coordinates...");
    navigator.geolocation.getCurrentPosition(
      pos => {
        setCityInput("");
        searchNearby({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setStatusText("");
        setSearchErr("Location permission declined. Enter your city or pincode above instead.");
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }

  const fee = isPro ? 239 : 299;
  const g = CONCERN_FILTERS[concernIdx] || CONCERN_FILTERS[0];
  const filteredExperts =
    dirTab === "d"
      ? EXPERTS_CATALOG.doctors.filter(e => !g[1] || e.sp.some(s => g[1]!.includes(s)))
      : EXPERTS_CATALOG.trainers.filter(e => !g[2] || e.sp.some(s => g[2]!.includes(s) || s === "general"));

  return (
    <div className="wrap">
      <section style={{ padding: "28px 0 60px" }}>
        <div className="fs-page-head fs-reveal">
          <span className="eyebrow">Care &amp; Training Directory</span>
          <h1>Doctors, Physiotherapists &amp; Gyms.</h1>
          <p className="lead">Find real clinics, physiotherapists, and studios near your live location, or book online specialists.</p>
        </div>

        <div id="nearbyMount" className="fs-reveal" style={{ margin: "20px 0 28px" }}>
          <div className="card fs-nearby-card">
            <div className="fs-nearby-head">
              <div>
                <span className="eyebrow" style={{ marginBottom: 6 }}>Location &amp; Care Directory</span>
                <h3>Real Doctors, Physiotherapists &amp; Gyms Near You</h3>
                <p className="lead" style={{ fontSize: "0.92rem", marginTop: 4 }}>
                  Detect your live location or enter your city/pincode to locate verified clinics, physiotherapists, and studios nearby.
                </p>
              </div>
              <button type="button" className="btn" onClick={handleUseGps}>
                Use Live Location
              </button>
            </div>

            <form
              className="fs-nearby-bar"
              onSubmit={e => {
                e.preventDefault();
                if (cityInput.trim()) searchNearby({ city: cityInput.trim() });
              }}
            >
              <input
                type="text"
                className="search"
                placeholder="Enter city or pincode (e.g. Bengaluru, Indiranagar, 110001)"
                value={cityInput}
                onChange={e => setCityInput(e.target.value)}
              />
              <button type="submit" className="btn ghost">
                Find Nearby
              </button>
            </form>

            <div className="chips fs-nearby-cats" role="group" aria-label="Nearby Category">
              {NEARBY_CATS.map(([cat, label]) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip${activeCat === cat ? " active" : ""}`}
                  onClick={() => {
                    setActiveCat(cat);
                    try {
                      const saved = JSON.parse(localStorage.getItem("fs_last_loc") || "null");
                      if (saved?.lat && saved?.lng) {
                        searchNearby({ lat: saved.lat, lng: saved.lng, city: saved.city }, cat);
                      } else if (cityInput.trim()) {
                        searchNearby({ city: cityInput.trim() }, cat);
                      } else {
                        handleUseGps();
                      }
                    } catch {}
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {statusText && (
              <p className="lead" style={{ fontSize: "0.9rem", marginTop: 12 }}>
                {statusText}
              </p>
            )}

            {searchErr && <div className="note" style={{ marginTop: 12 }}>{searchErr}</div>}

            {!searching && currentCity && (
              <p className="lead" style={{ fontSize: "0.88rem", marginTop: 12 }}>
                Showing <strong>{places.length}</strong> results near <strong>{currentCity}</strong>{" "}
                {sourceBadge && <span className="tag">{sourceBadge}</span>}
              </p>
            )}

            {aiTip && (
              <div className="note" style={{ marginTop: 10 }}>
                <strong>Local Care Guidance:</strong> {aiTip}
              </div>
            )}

            <div className="expgrid" style={{ marginTop: 12 }}>
              {!searching && currentCity && places.length === 0 && (
                <div className="ex2" style={{ gridColumn: "1/-1" }}>
                  <strong>Direct Google Maps Search for {activeCat === "all" ? "Specialists" : activeCat} near {currentCity}</strong>
                  <small>Open live listings directly on Google Maps for verified clinics and reviews:</small>
                  <div className="hbs">
                    <a
                      className="hb"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={`https://www.google.com/maps/search/${encodeURIComponent((activeCat === "all" ? "physiotherapist gym clinic" : activeCat === "physio" ? "physiotherapist" : activeCat) + " near " + currentCity)}`}
                    >
                      Open in Google Maps
                    </a>
                  </div>
                </div>
              )}
              {places.map((p, idx) => (
                <div key={idx} className="ex2 fs-nearby-item">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <b>{p.name}</b>
                    {p.distanceKm != null && <span className="tag">{p.distanceKm} km</span>}
                  </div>
                  <small>
                    {p.category}
                    {p.matchTag ? ` · ${p.matchTag}` : ""}
                    {p.rating ? ` · ${p.rating}` : ""}
                  </small>
                  <small>
                    {p.address}
                    {p.hours ? ` · Hours: ${p.hours}` : ""}
                  </small>
                  <div className="hbs">
                    <a className="hb" target="_blank" rel="noopener noreferrer" href={p.mapsUrl}>
                      Directions
                    </a>
                    {p.phone && (
                      <a className="hb" href={`tel:${p.phone}`}>
                        Call
                      </a>
                    )}
                    {p.website && (
                      <a className="hb" target="_blank" rel="noopener noreferrer" href={p.website}>
                        Website
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="tabs fs-reveal" style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          <button type="button" className="chip" aria-pressed={dirTab === "d"} onClick={() => setDirTab("d")}>
            Doctors
          </button>
          <button type="button" className="chip" aria-pressed={dirTab === "t"} onClick={() => setDirTab("t")}>
            Trainers
          </button>
        </div>

        <div className="chips fs-reveal" role="group" aria-label="Concern">
          {CONCERN_FILTERS.map((c, idx) => (
            <button key={c[0]} type="button" className="chip" aria-pressed={concernIdx === idx} onClick={() => setConcernIdx(idx)}>
              {c[0]}
            </button>
          ))}
        </div>

        <div className="expgrid fs-reveal" style={{ marginTop: 16 }}>
          {filteredExperts.map(e => (
            <div key={e.n} className="ex2">
              <b>{e.n}</b> {e.demo && <i className="dtag">Demo listing</i>}
              <small>
                {dirTab === "d"
                  ? e.sp.map(s => DOC_LABELS[s]).filter(Boolean).slice(0, 2).join(", ")
                  : "Online trainer"}{" "}
                · {e.lang} · ₹{fee}
                {isPro ? " (Pro 20% off)" : ""}
              </small>
              <div className="hbs" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="hb"
                  onClick={() => {
                    const slot = prompt(`Choose preferred slot for ${e.n}:`, "Tomorrow, 11:00 AM IST");
                    if (!slot) return;
                    const planId = isPro ? "expert_consult_pro" : "expert_consult";
                    startCheckout(planId, async res => {
                      addBooking({ expert: e.n, slot, amount: fee, status: "Confirmed" });
                      try {
                        const hdr: Record<string, string> = { "Content-Type": "application/json" };
                        if (authToken) hdr.Authorization = "Bearer " + authToken;
                        await fetch("/api/book-expert", {
                          method: "POST",
                          headers: hdr,
                          body: JSON.stringify({
                            expertName: e.n,
                            slotTime: slot,
                            amountInr: fee,
                            paymentId: res?.razorpay_payment_id || ""
                          })
                        });
                      } catch {}
                    });
                  }}
                >
                  Book Video Slot · ₹{fee}
                </button>
              </div>
            </div>
          ))}
        </div>

        {bookings.length > 0 && (
          <div className="card fs-reveal" style={{ marginTop: 20 }}>
            <h3>Your Scheduled Consultations</h3>
            {bookings.map((b, i) => (
              <div key={i} className="row">
                <div>
                  <strong>{b.expert}</strong>
                  <br />
                  <small style={{ color: "var(--muted)" }}>
                    {b.slot} · ₹{b.amount}
                  </small>
                </div>
                <span className="tag">{b.status}</span>
              </div>
            ))}
          </div>
        )}

        <div className="hbs" style={{ marginTop: 18 }}>
          <a className="hb" href="https://esanjeevani.mohfw.gov.in" target="_blank" rel="noopener noreferrer">
            Free govt online doctor (eSanjeevani)
          </a>
          <button type="button" className="hb" onClick={() => setAiOpen(true)}>
            Ask FitSaathi AI Coach
          </button>
        </div>
      </section>
    </div>
  );
}
