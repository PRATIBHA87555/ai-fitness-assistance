"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, ExternalLink, Globe, HeartPulse, LocateFixed, MapPin, Navigation, Phone, Search, Share2, ShieldPlus, Star, Video } from "lucide-react";
import { useApp } from "@/context/AppContext";

type Place = {
  name: string;
  category: string;
  catKey?: string;
  matchTag?: string;
  address?: string;
  phone?: string;
  hours?: string;
  website?: string;
  rating?: number;
  distanceKm?: number | null;
  lat?: number | null;
  lng?: number | null;
  mapsUrl?: string;
  source?: string;
};

const CATS: [string, string][] = [
  ["all", "Everything"],
  ["physio", "Physiotherapists"],
  ["doctor", "Doctors and clinics"],
  ["gym", "Gyms"],
  ["yoga", "Yoga studios"],
  ["trainer", "Trainers and fitness studios"],
  ["dietitian", "Dietitians"],
  ["hospital", "Hospitals"],
  ["lab", "Diagnostic labs"],
  ["pharmacy", "Pharmacies"],
  ["park", "Parks and tracks"]
];

const RADII = [3, 5, 8, 15];

const COND_MAP: Record<string, string> = { knee: "knee pain", back: "back pain", shoulder: "shoulder injury", bp: "high blood pressure", diabetes: "diabetes", thyroid: "thyroid", asthma: "asthma" };

function mapEmbed(lat: number, lng: number, km: number, marker?: { lat: number; lng: number } | null) {
  const dLat = km / 111;
  const dLng = km / (111 * Math.cos((lat * Math.PI) / 180));
  const bbox = [lng - dLng, lat - dLat, lng + dLng, lat + dLat].map(v => v.toFixed(5)).join(",");
  const m = marker || { lat, lng };
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${m.lat.toFixed(5)},${m.lng.toFixed(5)}`;
}

export default function ExpertsPage() {
  const { profile, authToken, showToast } = useApp();

  const [cat, setCat] = useState("physio");
  const [radius, setRadius] = useState(8);
  const [cityQ, setCityQ] = useState("");
  const [loc, setLoc] = useState<{ lat: number | null; lng: number | null; city: string } | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [tip, setTip] = useState("");
  const [source, setSource] = useState("");
  const [loading, setLoading] = useState<"" | "gps" | "city">("");
  const [error, setError] = useState("");
  const [sel, setSel] = useState<number | null>(null);
  const [filter, setFilter] = useState("");

  const conditions = useMemo(() => (Array.isArray(profile.cond) ? profile.cond.filter(c => COND_MAP[c]) : []), [profile.cond]);

  const search = useCallback(
    async (opts: { lat?: number; lng?: number; city?: string; category?: string; radiusKm?: number }) => {
      const category = opts.category || cat;
      setLoading(opts.lat != null ? "gps" : "city");
      setError("");
      setSel(null);
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (authToken) headers.Authorization = "Bearer " + authToken;
        const r = await fetch("/api/nearby-experts", {
          method: "POST",
          headers,
          body: JSON.stringify({ lat: opts.lat, lng: opts.lng, city: opts.city, category, radiusKm: opts.radiusKm || radius, conditions })
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) {
          setError(j.error || "Search didn't work. Try again in a moment.");
          setPlaces([]);
          return;
        }
        setPlaces(Array.isArray(j.places) ? j.places : []);
        setTip(j.aiTip || "");
        setSource(j.source || "");
        const nextLoc = { lat: j.lat ?? null, lng: j.lng ?? null, city: j.city || opts.city || "" };
        setLoc(nextLoc);
        try {
          localStorage.setItem("fs_loc", JSON.stringify(nextLoc));
        } catch {}
      } catch {
        setError("You seem to be offline. Check your connection and try again.");
      } finally {
        setLoading("");
      }
    },
    [authToken, cat, conditions, radius]
  );

  // Restore the last place searched, and honour ?cat=.
  useEffect(() => {
    let startCat = cat;
    try {
      const q = new URLSearchParams(window.location.search).get("cat");
      if (q && CATS.some(([k]) => k === q)) {
        startCat = q;
        setCat(q);
      }
      const saved = JSON.parse(localStorage.getItem("fs_loc") || "null");
      if (saved && (saved.lat != null || saved.city)) {
        setLoc(saved);
        setCityQ(saved.lat == null ? saved.city : "");
        search(saved.lat != null ? { lat: saved.lat, lng: saved.lng, city: saved.city, category: startCat } : { city: saved.city, category: startCat });
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function locateMe() {
    if (!navigator.geolocation) {
      setError("This browser can't share location. Type your city or pincode instead.");
      return;
    }
    setLoading("gps");
    navigator.geolocation.getCurrentPosition(
      pos => search({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      err => {
        setLoading("");
        setError(
          err.code === 1
            ? "Location is blocked for this site. Allow it in your browser settings, or type your city or pincode."
            : "Couldn't get your location. Type your city or pincode instead."
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 120000 }
    );
  }

  function changeCat(k: string) {
    setCat(k);
    if (loc && (loc.lat != null || loc.city)) search(loc.lat != null ? { lat: loc.lat!, lng: loc.lng!, city: loc.city, category: k } : { city: loc.city, category: k });
  }

  function changeRadius(km: number) {
    setRadius(km);
    if (loc && loc.lat != null) search({ lat: loc.lat, lng: loc.lng!, city: loc.city, radiusKm: km });
  }

  async function share(p: Place) {
    const url = p.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name + " " + (p.address || ""))}`;
    const text = `${p.name}${p.address ? `, ${p.address}` : ""}${p.phone ? `. Phone: ${p.phone}` : ""}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: p.name, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      showToast("Copied the address and map link.", "✓", "good");
    } catch {}
  }

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? places.filter(p => `${p.name} ${p.category} ${p.address || ""}`.toLowerCase().includes(q)) : places;
  }, [places, filter]);

  const selPlace = sel != null ? shown[sel] : null;
  const center = loc && loc.lat != null ? { lat: loc.lat, lng: loc.lng! } : null;
  const mapSrc = center
    ? mapEmbed(
        selPlace?.lat != null ? selPlace.lat! : center.lat,
        selPlace?.lng != null ? selPlace.lng! : center.lng,
        selPlace?.lat != null ? 1.2 : Math.min(radius, 6),
        selPlace?.lat != null ? { lat: selPlace.lat!, lng: selPlace.lng! } : center
      )
    : "";
  const catLabel = CATS.find(([k]) => k === cat)?.[1] || "Places";
  const gmapsSearch = `https://www.google.com/maps/search/${encodeURIComponent(`${cat === "all" ? "physiotherapist" : catLabel} near ${loc?.city || "me"}`)}`;

  return (
    <div className="shell page">
      <div className="ph">
        <h1>Find care near you</h1>
        <p className="lead">Physios, doctors, gyms, yoga studios, labs and more, sorted by distance. Call or get directions in one tap.</p>
      </div>

      <div className="finder" style={{ marginBottom: 22 }}>
        <form
          className="finder-bar"
          onSubmit={e => {
            e.preventDefault();
            const q = cityQ.trim();
            if (!q) {
              setError("Type a city, area or 6-digit pincode, or use your location.");
              return;
            }
            search({ city: q });
          }}
        >
          <div className="with-unit">
            <input
              className="input"
              type="text"
              inputMode="search"
              placeholder="City, area or pincode, e.g. Koramangala or 411038"
              value={cityQ}
              onChange={e => setCityQ(e.target.value)}
              aria-label="City, area or pincode"
            />
          </div>
          <button type="submit" className="btn" disabled={!!loading}>
            {loading === "city" ? <span className="spin" aria-hidden="true" /> : <Search size={17} />} Search
          </button>
          <button type="button" className="btn btn-accent gps" onClick={locateMe} disabled={!!loading}>
            {loading === "gps" ? <span className="spin" aria-hidden="true" /> : <LocateFixed size={17} />} Near me
          </button>
        </form>

        <div className="cat-scroller" role="group" aria-label="What are you looking for?">
          {CATS.map(([k, l]) => (
            <button key={k} type="button" className="opt opt-sm" aria-pressed={cat === k} onClick={() => changeCat(k)}>
              {l}
            </button>
          ))}
        </div>

        {center && (
          <div className="cluster">
            <span className="small muted">Within</span>
            <div className="seg" role="group" aria-label="Search radius">
              {RADII.map(r => (
                <button key={r} type="button" aria-pressed={radius === r} onClick={() => changeRadius(r)}>
                  {r} km
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="callout callout-warn" role="alert" style={{ marginBottom: 20 }}>
          <MapPin size={20} />
          <div>{error}</div>
        </div>
      )}

      {!loc && !loading && !error && (
        <div className="grid-3" style={{ marginBottom: 28 }}>
          <div className="care-card">
            <span className="ico">
              <LocateFixed size={20} />
            </span>
            <b>Tap &ldquo;Near me&rdquo;</b>
            <p className="small muted">Your location is only used for this search. We never share it.</p>
          </div>
          <div className="care-card">
            <span className="ico">
              <HeartPulse size={20} />
            </span>
            <b>Pick what you need</b>
            <p className="small muted">For joint or back pain, start with a physiotherapist. For BP, sugar or thyroid, see a doctor first.</p>
          </div>
          <div className="care-card">
            <span className="ico">
              <Phone size={20} />
            </span>
            <b>Call before you go</b>
            <p className="small muted">Timings and fees change. A quick call saves a wasted trip.</p>
          </div>
        </div>
      )}

      {(loc || loading) && (
        <div className="results-layout">
          <section className="panel" aria-live="polite" aria-busy={!!loading}>
            <div className="panel-head">
              <div>
                <h2 style={{ fontSize: "1.3rem" }}>
                  {loading ? "Searching…" : `${shown.length} ${catLabel.toLowerCase()}${loc?.city ? ` near ${loc.city}` : ""}`}
                </h2>
                {!loading && source && <p className="xs faint">From {source}. Check details before visiting.</p>}
              </div>
            </div>

            {tip && !loading && (
              <div className="callout callout-info" style={{ marginBottom: 12 }}>
                <ShieldPlus size={20} />
                <div className="small">{tip}</div>
              </div>
            )}

            {places.length > 6 && !loading && (
              <input className="input" style={{ marginBottom: 8 }} placeholder="Filter these results" value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter results" />
            )}

            {loading ? (
              <div className="stack" style={{ ["--gap" as any]: "14px", paddingTop: 8 }}>
                {[0, 1, 2, 3].map(i => (
                  <div key={i} className="skeleton" style={{ height: 86 }} />
                ))}
              </div>
            ) : shown.length ? (
              <div>
                {shown.map((p, i) => {
                  const dir = p.lat != null && p.lng != null ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}` : p.mapsUrl;
                  return (
                    <article key={p.name + i} className={`place${sel === i ? " sel" : ""}`}>
                      <div className="place-head">
                        <button type="button" className="place-name" onClick={() => setSel(sel === i ? null : i)} aria-pressed={sel === i}>
                          {p.name}
                        </button>
                        {p.distanceKm != null && <span className="dist">{p.distanceKm < 1 ? `${Math.round(p.distanceKm * 1000)} m` : `${p.distanceKm.toFixed(1)} km`}</span>}
                      </div>
                      <div className="place-meta">
                        <span className="pill">{p.category}</span>
                        {p.matchTag && <span className="pill pill-leaf">{p.matchTag}</span>}
                        {p.rating ? (
                          <span className="pill pill-genda">
                            <Star size={12} /> {p.rating.toFixed(1)}
                          </span>
                        ) : null}
                        {p.hours && (
                          <span className="xs muted" style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                            <Clock size={12} /> {p.hours.length > 48 ? p.hours.slice(0, 46) + "…" : p.hours}
                          </span>
                        )}
                      </div>
                      {p.address && <div className="place-addr">{p.address}</div>}
                      <div className="place-acts">
                        {p.phone && (
                          <a className="btn btn-sm" href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}>
                            <Phone size={15} /> Call
                          </a>
                        )}
                        {dir && (
                          <a className="btn btn-quiet btn-sm" href={dir} target="_blank" rel="noopener noreferrer">
                            <Navigation size={15} /> Directions
                          </a>
                        )}
                        {p.website && (
                          <a className="btn btn-ghost btn-sm" href={p.website} target="_blank" rel="noopener noreferrer">
                            <Globe size={15} /> Website
                          </a>
                        )}
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => share(p)}>
                          <Share2 size={15} /> Share
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty">
                <b>Nothing listed this close.</b>
                <span>Try a wider radius, another category, or search Google Maps directly.</span>
                <div className="cluster" style={{ justifyContent: "center" }}>
                  {radius < 15 && center && (
                    <button type="button" className="btn btn-quiet" onClick={() => changeRadius(15)}>
                      Search 15 km
                    </button>
                  )}
                  <a className="btn" href={gmapsSearch} target="_blank" rel="noopener noreferrer">
                    Open Google Maps
                  </a>
                </div>
              </div>
            )}

            {!loading && shown.length > 0 && (
              <p className="small muted" style={{ marginTop: 14 }}>
                Not seeing the right place?{" "}
                <a className="link" href={gmapsSearch} target="_blank" rel="noopener noreferrer">
                  Search on Google Maps
                </a>
                .
              </p>
            )}
          </section>

          <div className="stack" style={{ ["--gap" as any]: "16px" }}>
            {center ? (
              <div className="map-frame">
                <iframe title={selPlace ? `Map showing ${selPlace.name}` : "Map of your search area"} src={mapSrc} loading="lazy" referrerPolicy="no-referrer" />
              </div>
            ) : null}
            {selPlace && selPlace.lat == null && <p className="xs muted">This listing has no map pin. Use Directions to open it in Google Maps.</p>}
          </div>
        </div>
      )}

      <section style={{ marginTop: 40 }} aria-labelledby="free-h">
        <div className="sec-head">
          <h2 id="free-h">Can&apos;t get to a clinic?</h2>
        </div>
        <div className="grid-3">
          <a className="care-card" href="https://esanjeevani.mohfw.gov.in/" target="_blank" rel="noopener noreferrer">
            <span className="ico">
              <Video size={20} />
            </span>
            <b>
              eSanjeevani <ExternalLink size={13} />
            </b>
            <p className="small muted">The Government of India&apos;s free video consultation with a doctor. Works on your phone.</p>
          </a>
          <a className="care-card" href="tel:14416">
            <span className="ico">
              <HeartPulse size={20} />
            </span>
            <b>Tele-MANAS 14416</b>
            <p className="small muted">Free 24x7 mental health helpline in many Indian languages. Call any time.</p>
          </a>
          <a className="care-card" href="tel:112" style={{ borderColor: "color-mix(in srgb, var(--sindoor) 40%, var(--line))" }}>
            <span className="ico" style={{ background: "var(--sindoor-soft)", color: "var(--sindoor)" }}>
              <Phone size={20} />
            </span>
            <b>Emergency: 112 or 108</b>
            <p className="small muted">Chest pain, fainting, trouble breathing or a bad fall. Call now, don&apos;t search.</p>
          </a>
        </div>
      </section>
    </div>
  );
}
