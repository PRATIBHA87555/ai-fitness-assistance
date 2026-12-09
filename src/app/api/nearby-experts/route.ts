import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, supabaseAdmin } from "@/lib/supabase/server";
import { callChatLLM } from "@/lib/ai";

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return +(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1);
}

async function fetchTimeout(url: string, opts: RequestInit = {}, ms = 4800) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: c.signal });
  } finally {
    clearTimeout(t);
  }
}

const cityGeoCache = new Map<string, { lat: number; lng: number; label: string }>();

async function geocodeCity(city: string) {
  const k = city.trim().toLowerCase();
  if (cityGeoCache.has(k)) return cityGeoCache.get(k)!;
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(city)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetchTimeout(url, { headers: { "User-Agent": "FitSaathi-AI/3.0" } }, 4500);
      if (r.ok) {
        const j = await r.json();
        if (j && j[0]) {
          const out = { lat: parseFloat(j[0].lat), lng: parseFloat(j[0].lon), label: j[0].display_name };
          cityGeoCache.set(k, out);
          return out;
        }
        return null;
      }
    } catch {}
    if (attempt === 0) await new Promise(res => setTimeout(res, 750));
  }
  return null;
}

async function reverseGeocode(lat: number, lng: number) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
    const r = await fetchTimeout(url, { headers: { "User-Agent": "FitSaathi-AI/3.0" } }, 3500);
    if (!r.ok) return "";
    const j = await r.json();
    const a = j.address || {};
    return a.city || a.town || a.suburb || a.state_district || a.state || "";
  } catch {
    return "";
  }
}

async function queryGooglePlaces(lat: number, lng: number, category: string) {
  const key = (process.env.GOOGLE_PLACES_API_KEY || "").trim();
  if (!key) return null;
  const kwMap: Record<string, string> = {
    doctor: "doctor clinic hospital orthopedic cardiologist",
    physio: "physiotherapist physiotherapy physical therapy clinic",
    trainer: "personal trainer fitness studio gym",
    gym: "gym fitness center workout studio",
    all: "physiotherapist gym fitness trainer clinic"
  };
  const kw = kwMap[category] || kwMap.all;
  const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=8000&keyword=${encodeURIComponent(kw)}&key=${key}`;
  const r = await fetchTimeout(url, {}, 4500);
  if (!r.ok) return null;
  const j = await r.json();
  if (!j.results || !j.results.length) return null;
  return j.results.slice(0, 12).map((p: any) => {
    const plat = p.geometry?.location?.lat;
    const plng = p.geometry?.location?.lng;
    return {
      name: p.name,
      category: category === "all" ? (p.types?.includes("gym") ? "Gym & Trainer" : "Clinic / Specialist") : category,
      address: p.vicinity || "",
      rating: p.rating ? `${p.rating} ★ (${p.user_ratings_total || 0})` : "",
      distanceKm: plat && plng ? haversineKm(lat, lng, plat, plng) : null,
      mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name)}&query_place_id=${p.place_id}`
    };
  });
}

function isHospitalOrClinicText(str: string) {
  return /\b(hospital|nursing home|medical centre|medical center|pharmacy|diagnostic|eye care|dental|clinic|dispensary)\b/i.test(str);
}

async function queryNominatimCategory(lat: number, lng: number, category: string, cityLabel: string) {
  const delta = 0.2; // ~22km bounding box
  const viewbox = `${(lng - delta).toFixed(4)},${(lat + delta).toFixed(4)},${(lng + delta).toFixed(4)},${(lat - delta).toFixed(4)}`;
  const shortCity = String(cityLabel || "").split(",")[0].trim();

  // Single clean Nominatim query per lookup to avoid Nominatim 1-req/s burst throttling
  const qByCat: Record<string, string> = {
    physio: shortCity ? `physiotherapy ${shortCity}` : "physiotherapy",
    gym: shortCity ? `gym fitness ${shortCity}` : "gym",
    trainer: shortCity ? `fitness yoga ${shortCity}` : "fitness center",
    doctor: shortCity ? `clinic hospital ${shortCity}` : "clinic",
    all: shortCity ? `physiotherapy gym ${shortCity}` : "clinic"
  };
  const q = qByCat[category] || qByCat.all;

  let list: any[] = [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&bounded=${shortCity ? "0" : "1"}&viewbox=${viewbox}&limit=15&q=${encodeURIComponent(q)}`;
    const r = await fetchTimeout(url, { headers: { "User-Agent": "FitSaathi-AI/3.0" } }, 4500);
    if (r.ok) list = await r.json();
  } catch {}

  const items: any[] = [];
  for (const p of list || []) {
      const plat = parseFloat(p.lat);
      const plng = parseFloat(p.lon);
      const name = String(p.name || p.display_name?.split(",")[0] || "").trim();
      const cls = String(p.category || "").toLowerCase();
      const typ = String(p.type || "").toLowerCase();
      const lower = (name + " " + p.display_name).toLowerCase();
      if (!name || !Number.isFinite(plat) || !Number.isFinite(plng)) continue;
      if (typ === "college" || typ === "school" || typ === "university" || cls === "landuse") continue;

      const km = haversineKm(lat, lng, plat, plng);
      if (km > 35) continue;

      let kind = "";
      let matchTag = "";

      if (category === "physio") {
        if (!/physio|rehab|chiro|spine|osteopath|ortho/i.test(lower) && typ !== "physiotherapist") continue;
        kind = "Physiotherapist";
        matchTag = "Injury & Joint Rehab";
      } else if (category === "gym" || category === "trainer") {
        if (cls === "amenity" && /hospital|clinic|doctors|pharmacy/.test(typ)) continue;
        if (isHospitalOrClinicText(name) && !/gym|fitness|yoga|crossfit|pilates/i.test(name)) continue;
        kind = /yoga/i.test(name)
          ? "Yoga & Mobility Studio"
          : category === "trainer"
            ? "Personal Training & Studio"
            : "Gym & Fitness Center";
        matchTag = "Strength & Conditioning";
      } else if (category === "doctor") {
        if (cls === "leisure" || /gym|fitness/.test(typ)) continue;
        kind = typ === "hospital" ? "Hospital" : "Doctor / Clinic";
        matchTag = /ortho|bone|joint/i.test(name) ? "Orthopedic Care" : "Medical Consultation";
      } else {
        if (/physio|rehab/i.test(lower) || typ === "physiotherapist") {
          kind = "Physiotherapist";
          matchTag = "Injury & Joint Rehab";
        } else if (typ === "fitness_centre" || /gym|fitness|crossfit|yoga/i.test(name)) {
          kind = "Gym & Trainer";
          matchTag = "Strength & Conditioning";
        } else {
          kind = typ === "hospital" ? "Hospital" : "Doctor / Clinic";
          matchTag = "Medical Consultation";
        }
      }

      const shortAddr = (p.display_name || "").split(",").slice(1, 4).join(", ").trim() || "Nearby location";
      items.push({
        name,
        category: kind,
        matchTag,
        address: shortAddr,
        phone: "",
        hours: "",
        website: "",
        distanceKm: km,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}&center=${plat},${plng}`
      });
  }
  return items;
}

async function runOverpass(lat: number, lng: number, category: string, rMeters: number) {
  const filters: string[] = [];
  if (category === "all" || category === "doctor") {
    filters.push(`node["amenity"~"clinic|doctors|hospital"](around:${rMeters},${lat},${lng});`);
  }
  if (category === "all" || category === "physio") {
    filters.push(`nwr["healthcare"~"physiotherapist|rehabilitation"](around:${Math.min(rMeters * 2, 16000)},${lat},${lng});`);
    filters.push(`nwr["name"~"physio|rehab|chiro",i](around:${Math.min(rMeters * 2, 16000)},${lat},${lng});`);
  }
  if (category === "all" || category === "gym" || category === "trainer") {
    filters.push(`node["leisure"="fitness_centre"](around:${rMeters},${lat},${lng});`);
    filters.push(`way["leisure"="fitness_centre"](around:${Math.min(rMeters, 8000)},${lat},${lng});`);
    filters.push(`node["sport"~"fitness|yoga"](around:${rMeters},${lat},${lng});`);
  }

  const query = `[out:json][timeout:6];(${filters.join("")});out center 25;`;
  const endpoints = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  let j: any = null;
  try {
    j = await Promise.any(
      endpoints.map(async ep => {
        const r = await fetchTimeout(
          ep,
          {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "FitSaathi-AI/3.0" },
            body: "data=" + encodeURIComponent(query)
          },
          4800
        );
        if (!r.ok) throw new Error("Overpass status " + r.status);
        return await r.json();
      })
    );
  } catch {
    j = null;
  }
  if (!j) return [];

  const items: any[] = [];
  for (const el of j.elements || []) {
    const t = el.tags || {};
    const name = t.name || t["name:en"];
    const plat = el.lat || el.center?.lat;
    const plng = el.lon || el.center?.lon;
    if (!name || !plat || !plng) continue;

    if ((category === "gym" || category === "trainer") && (t.amenity === "hospital" || t.amenity === "clinic" || t.amenity === "doctors" || isHospitalOrClinicText(name))) {
      continue;
    }
    if (category === "physio" && t.healthcare !== "physiotherapist" && t.healthcare !== "rehabilitation" && !/physio|rehab|chiro/i.test(name)) {
      continue;
    }
    if (category === "doctor" && (t.leisure === "fitness_centre" || /gym|fitness/i.test(name))) {
      continue;
    }

    let kind = "Doctor / Clinic";
    let matchTag = "Medical Consultation";
    if (t.healthcare === "physiotherapist" || t.healthcare === "rehabilitation" || /physio|rehab|chiro/i.test(name)) {
      kind = "Physiotherapist";
      matchTag = "Injury & Joint Rehab";
    } else if (t.sport === "yoga" || /yoga/i.test(name)) {
      kind = "Yoga & Mobility Studio";
      matchTag = "Flexibility & Posture";
    } else if (t.leisure === "fitness_centre" || /gym|fitness|crossfit|cult/i.test(name)) {
      kind = "Gym & Fitness Center";
      matchTag = "Strength & Conditioning";
    } else if (t.amenity === "hospital") {
      kind = "Hospital";
      matchTag = "Diagnostics & Care";
    }

    const addrParts = [t["addr:housenumber"], t["addr:street"], t["addr:suburb"], t["addr:city"]].filter(Boolean);
    items.push({
      name,
      category: kind,
      matchTag,
      hours: t.opening_hours || "",
      website: t.website || t["contact:website"] || "",
      address: addrParts.join(", ") || "Nearby location",
      phone: t.phone || t["contact:phone"] || "",
      distanceKm: haversineKm(lat, lng, plat, plng),
      mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}&center=${plat},${plng}`
    });
  }
  return items;
}

async function queryGeminiGoogleSearch(city: string, lat: number, lng: number, category: string) {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) return [];
  const labelMap: Record<string, string> = {
    physio: "physiotherapy clinics and physiotherapists",
    gym: "gyms and fitness studios (do NOT include hospitals or medical clinics)",
    trainer: "personal trainers and functional fitness studios (no hospitals)",
    doctor: "orthopedic doctors and medical clinics",
    all: "physiotherapists, gyms, and clinics"
  };
  const what = labelMap[category] || labelMap.all;
  const locStr = city ? `${city} (${lat.toFixed(3)}, ${lng.toFixed(3)})` : `coordinates ${lat.toFixed(3)}, ${lng.toFixed(3)}`;

  const prompt = `Search for 6 real, active ${what} near ${locStr}, India.
Output each place on its own line in this exact format:
ITEM: <Exact Business/Clinic Name> | <Area or Street, City>
Only list real places you found. Do not add intro text or explanations.`;

  const mdls = ["gemini-2.5-flash", "gemini-2.0-flash"];
  for (const mdl of mdls) {
    try {
      const r = await fetchTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            tools: [{ google_search: {} }],
            generationConfig: { maxOutputTokens: 1600, temperature: 0.1 }
          })
        },
        9500
      );
      if (!r.ok) continue;
      const j = await r.json();
      const raw = (((j.candidates || [])[0] || {}).content?.parts || []).map((p: any) => p.text || "").join("\n").trim();
      if (!raw) continue;

      const parsedItems: { name: string; address: string }[] = [];

      // Try JSON array first if present
      const arrMatch = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").match(/\[[\s\S]*\]/);
      if (arrMatch) {
        try {
          const parsed = JSON.parse(arrMatch[0]);
          if (Array.isArray(parsed)) {
            for (const x of parsed) {
              if (x?.name) parsedItems.push({ name: String(x.name), address: String(x.address || city || "Nearby area") });
            }
          }
        } catch {}
      }

      // Parse ITEM: lines or numbered/bullet lines ("1. Clinic Name | Area")
      if (!parsedItems.length) {
        for (const line of raw.split("\n")) {
          const clean = line.replace(/\[\d+\]/g, "").replace(/^[-*\d.)\s]+/, "").replace(/^ITEM:\s*/i, "").trim();
          if (!clean || !clean.includes("|")) continue;
          const [nm, ...rest] = clean.split("|");
          const name = nm.replace(/\*\*/g, "").trim();
          const addr = rest.join(", ").replace(/\*\*/g, "").trim();
          if (name && name.length >= 3 && name.length <= 90) {
            parsedItems.push({ name, address: addr || city || "Nearby area" });
          }
        }
      }

      const mapped = parsedItems
        .filter(x => !(category === "gym" || category === "trainer") || !isHospitalOrClinicText(x.name))
        .slice(0, 8)
        .map(x => ({
          name: x.name,
          category: category === "physio" ? "Physiotherapist" : category === "gym" ? "Gym & Fitness Center" : category === "trainer" ? "Personal Trainer" : "Doctor / Clinic",
          matchTag: "Verified Google Directory",
          address: x.address,
          phone: "",
          hours: "",
          website: "",
          distanceKm: null,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.name + " " + (x.address || city || ""))}`
        }));
      if (mapped.length) return mapped;
    } catch {}
  }
  return [];
}

async function queryFreePlaces(lat: number, lng: number, category: string, city: string) {
  const [nomItems, ovItems] = await Promise.all([
    queryNominatimCategory(lat, lng, category, city),
    runOverpass(lat, lng, category, 9000)
  ]);

  const merged = new Map<string, any>();
  for (const item of [...ovItems, ...nomItems]) {
    const key = item.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!merged.has(key)) merged.set(key, item);
  }

  let list = [...merged.values()];
  list.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));

  if (list.length < 4) {
    const grounded = await queryGeminiGoogleSearch(city, lat, lng, category);
    for (const g of grounded) {
      const key = g.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!merged.has(key)) merged.set(key, g);
    }
    list = [...merged.values()];
  }

  return list.slice(0, 12);
}

async function getAiGuidance(city: string, category: string, conditions: string[], places: any[]) {
  const names = places.slice(0, 5).map(p => `${p.name} (${p.category}${p.distanceKm != null ? `, ${p.distanceKm} km` : ""})`).join("; ");
  const prompt = `User in ${city || "India"} is searching nearby "${category}". User conditions: ${(conditions || []).join(", ") || "none"}. Real nearby places found: ${names || "none"}. Give a concise 2-sentence practical recommendation on what to look for or ask on the first visit. Never use em-dashes. Under 50 words.`;
  try {
    const out = await Promise.race([
      callChatLLM({ messages: [{ role: "user", content: prompt }], maxTokens: 140 }),
      new Promise<{ ok: false; text: "" }>(res => setTimeout(() => res({ ok: false, text: "" }), 3500))
    ]);
    return out.ok ? out.text.replace(/—/g, ":") : "";
  } catch {
    return "";
  }
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  let lat = Number(b.lat);
  let lng = Number(b.lng);
  let city = String(b.city || "").trim();
  const category = String(b.category || "all");
  const conditions: string[] = Array.isArray(b.conditions) ? b.conditions : [];

  try {
    if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && city) {
      const geo = await geocodeCity(city);
      if (geo) {
        lat = geo.lat;
        lng = geo.lng;
      } else {
        const grounded = await queryGeminiGoogleSearch(city, 22.5, 78.9, category);
        if (!grounded.length) {
          return NextResponse.json({ error: "Could not locate that city or pincode. Try another nearby landmark or city name." }, { status: 404 });
        }
        const aiTip = await getAiGuidance(city, category, conditions, grounded);
        return NextResponse.json({ city, lat: null, lng: null, source: "Google Directory", aiTip, places: grounded });
      }
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: "Provide GPS coordinates or enter a city name." }, { status: 400 });
    }

    if (!city) city = await reverseGeocode(lat, lng);

    let places = await queryGooglePlaces(lat, lng, category);
    let source = "Google Places";
    if (!places) {
      places = await queryFreePlaces(lat, lng, category, city);
      source = places.some((p: any) => p.matchTag === "Verified Google Directory")
        ? "OpenStreetMap + Google Directory"
        : "OpenStreetMap Live";
    }

    const aiTip = await getAiGuidance(city, category, conditions, places);

    const user = await getAuthenticatedUser(req);
    if (user && user.id) {
      await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        body: {
          location_city: city || null,
          location_lat: lat,
          location_lng: lng,
          updated_at: new Date().toISOString()
        }
      });
      await supabaseAdmin("nearby_searches", {
        method: "POST",
        body: {
          user_id: user.id,
          city: city || "GPS Location",
          lat,
          lng,
          category,
          results_count: places.length
        }
      });
    }

    return NextResponse.json({
      city: city || "Your Location",
      lat,
      lng,
      source,
      aiTip,
      places
    });
  } catch {
    return NextResponse.json({ error: "Could not fetch nearby places right now." }, { status: 502 });
  }
}
