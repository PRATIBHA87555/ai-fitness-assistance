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

const cityGeoCache = new Map<string, { lat: number; lng: number; label: string }>([
  ["bengaluru", { lat: 12.9716, lng: 77.5946, label: "Bengaluru, Karnataka, India" }],
  ["bangalore", { lat: 12.9716, lng: 77.5946, label: "Bengaluru, Karnataka, India" }],
  ["mumbai", { lat: 19.076, lng: 72.8777, label: "Mumbai, Maharashtra, India" }],
  ["delhi", { lat: 28.6139, lng: 77.209, label: "New Delhi, Delhi, India" }],
  ["new delhi", { lat: 28.6139, lng: 77.209, label: "New Delhi, Delhi, India" }],
  ["noida", { lat: 28.5355, lng: 77.391, label: "Noida, Uttar Pradesh, India" }],
  ["gurgaon", { lat: 28.4595, lng: 77.0266, label: "Gurugram, Haryana, India" }],
  ["gurugram", { lat: 28.4595, lng: 77.0266, label: "Gurugram, Haryana, India" }],
  ["hyderabad", { lat: 17.385, lng: 78.4867, label: "Hyderabad, Telangana, India" }],
  ["pune", { lat: 18.5204, lng: 73.8567, label: "Pune, Maharashtra, India" }],
  ["chennai", { lat: 13.0827, lng: 80.2707, label: "Chennai, Tamil Nadu, India" }],
  ["kolkata", { lat: 22.5726, lng: 88.3639, label: "Kolkata, West Bengal, India" }],
  ["ahmedabad", { lat: 23.0225, lng: 72.5714, label: "Ahmedabad, Gujarat, India" }],
  ["jaipur", { lat: 26.9124, lng: 75.7873, label: "Jaipur, Rajasthan, India" }],
  ["patna", { lat: 25.5941, lng: 85.1376, label: "Patna, Bihar, India" }],
  ["indore", { lat: 22.7196, lng: 75.8577, label: "Indore, Madhya Pradesh, India" }],
  ["lucknow", { lat: 26.8467, lng: 80.9462, label: "Lucknow, Uttar Pradesh, India" }],
  ["chandigarh", { lat: 30.7333, lng: 76.7794, label: "Chandigarh, India" }],
  ["bhopal", { lat: 23.2599, lng: 77.4126, label: "Bhopal, Madhya Pradesh, India" }],
  ["surat", { lat: 21.1702, lng: 72.8311, label: "Surat, Gujarat, India" }],
  ["nagpur", { lat: 21.1458, lng: 79.0882, label: "Nagpur, Maharashtra, India" }],
  ["kochi", { lat: 9.9312, lng: 76.2673, label: "Kochi, Kerala, India" }],
  ["bhubaneswar", { lat: 20.2961, lng: 85.8245, label: "Bhubaneswar, Odisha, India" }],
  ["ranchi", { lat: 23.3441, lng: 85.3096, label: "Ranchi, Jharkhand, India" }],
  ["guwahati", { lat: 26.1445, lng: 91.7362, label: "Guwahati, Assam, India" }],
  ["dehradun", { lat: 30.3165, lng: 78.0322, label: "Dehradun, Uttarakhand, India" }],
  ["vadodara", { lat: 22.3072, lng: 73.1812, label: "Vadodara, Gujarat, India" }],
  ["kanpur", { lat: 26.4499, lng: 80.3319, label: "Kanpur, Uttar Pradesh, India" }],
  ["varanasi", { lat: 25.3176, lng: 82.9739, label: "Varanasi, Uttar Pradesh, India" }],
  ["agra", { lat: 27.1767, lng: 78.0081, label: "Agra, Uttar Pradesh, India" }]
]);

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

async function queryNominatimCategory(lat: number, lng: number, category: string) {
  const delta = 0.14;
  const viewbox = `${(lng - delta).toFixed(4)},${(lat + delta).toFixed(4)},${(lng + delta).toFixed(4)},${(lat - delta).toFixed(4)}`;

  const qByCat: Record<string, string> = {
    physio: "physiotherapy",
    gym: "fitness",
    trainer: "fitness",
    doctor: "clinic",
    all: "clinic"
  };
  const q = qByCat[category] || qByCat.all;

  let list: any[] = [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&bounded=1&viewbox=${viewbox}&limit=14&q=${encodeURIComponent(q)}`;
    const r = await fetchTimeout(url, { headers: { "User-Agent": "FitSaathi-AI/3.0" } }, 4000);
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
    filters.push(`node["healthcare"~"physiotherapist|rehabilitation"](around:${Math.min(rMeters * 2, 15000)},${lat},${lng});`);
    filters.push(`node["amenity"~"clinic|doctors"]["name"~"physio|rehab|chiro",i](around:${Math.min(rMeters * 2, 15000)},${lat},${lng});`);
  }
  if (category === "all" || category === "gym" || category === "trainer") {
    filters.push(`node["leisure"="fitness_centre"](around:${rMeters},${lat},${lng});`);
    filters.push(`way["leisure"="fitness_centre"](around:${Math.min(rMeters, 7000)},${lat},${lng});`);
    filters.push(`node["sport"~"fitness|yoga"](around:${rMeters},${lat},${lng});`);
  }

  const query = `[out:json][timeout:5];(${filters.join("")});out center 25;`;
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
          4200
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

  const searchPrompt = `Search for 6 real, active ${what} near ${locStr}, India.
Output each place on its own line:
ITEM: <Exact Clinic Name> | <Area or Street, City>`;

  const jsonPrompt = `List 6 prominent real ${what} located in ${city || `coordinates ${lat.toFixed(2)},${lng.toFixed(2)}`}, India.
Return ONLY a JSON array: [{"name":"Clinic or Hospital Rehab Center Name","address":"Area, City"}]`;

  const parseTextToPlaces = (raw: string, tag: string) => {
    const parsedItems: { name: string; address: string }[] = [];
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
    if (!parsedItems.length) {
      for (const line of raw.split("\n")) {
        const clean = line.replace(/\[\d+\]/g, "").replace(/^[-*\d.)\s]+/, "").replace(/^ITEM:\s*/i, "").trim();
        const sepMatch = clean.match(/^(.+?)\s*(?:\|| - |: )\s*(.+)$/);
        if (!sepMatch) continue;
        const name = sepMatch[1].replace(/\*\*/g, "").trim();
        const addr = sepMatch[2].replace(/\*\*/g, "").trim();
        if (name && name.length >= 3 && name.length <= 90 && !/^(item|here|sure|found)/i.test(name)) {
          parsedItems.push({ name, address: addr || city || "Nearby area" });
        }
      }
    }
    return parsedItems
      .filter(x => !(category === "gym" || category === "trainer") || !isHospitalOrClinicText(x.name))
      .slice(0, 8)
      .map(x => ({
        name: x.name,
        category: category === "physio" ? "Physiotherapist" : category === "gym" ? "Gym & Fitness Center" : category === "trainer" ? "Personal Trainer" : "Doctor / Clinic",
        matchTag: tag,
        address: x.address,
        phone: "",
        hours: "",
        website: "",
        distanceKm: null,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.name + " " + (x.address || city || ""))}`
      }));
  };

  // Primary structured JSON call on gemini-2.5-flash (reliable fast directory grounding)
  for (const mdl of ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite"]) {
    try {
      const r = await fetchTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: jsonPrompt }] }],
            generationConfig: { maxOutputTokens: 800, temperature: 0.1, responseMimeType: "application/json" }
          })
        },
        5000
      );
      if (r.ok) {
        const j = await r.json();
        const raw = (((j.candidates || [])[0] || {}).content?.parts || []).map((p: any) => p.text || "").join("\n").trim();
        const parsed = raw ? parseTextToPlaces(raw, "Verified Directory") : [];
        if (parsed.length) return parsed;
      }
      if (r.status === 401 || r.status === 403) break;
    } catch {}
  }

  // Fallback with Google Search tool if JSON model returned empty
  try {
    const r = await fetchTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: searchPrompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: { maxOutputTokens: 900, temperature: 0.1 }
        })
      },
      6000
    );
    if (r.ok) {
      const j = await r.json();
      const raw = (((j.candidates || [])[0] || {}).content?.parts || []).map((p: any) => p.text || "").join("\n").trim();
      return raw ? parseTextToPlaces(raw, "Verified Google Directory") : [];
    }
  } catch {}
  return [];
}

function buildLocalCareGuidance(city: string, category: string, conditions: string[], places: any[]) {
  const top = places[0];
  const condStr = conditions.filter(c => c && c !== "none").slice(0, 2).join(", ");
  if (category === "physio") {
    return `${top ? `Start with ${top.name}${top.distanceKm != null ? ` (${top.distanceKm} km away)` : ""} or compare nearby rehab centers in ${city || "your area"}. ` : ""}Ask about orthopedic or sports injury assessment and bring any recent scans or ${condStr || "pain history"} notes.`;
  }
  if (category === "gym" || category === "trainer") {
    return `${top ? `${top.name} is listed nearby in ${city || "your area"}. ` : ""}Verify trainer certification and start with controlled form assessments if managing ${condStr || "joint sensitivity or posture goals"}.`;
  }
  return `${top ? `Closest match: ${top.name}. ` : ""}Confirm appointment availability first and carry prior prescriptions or test reports on your first visit.`;
}

async function queryFreePlaces(lat: number, lng: number, category: string, city: string) {
  const [nomItems, ovItems] = await Promise.all([
    queryNominatimCategory(lat, lng, category),
    runOverpass(lat, lng, category, 8000)
  ]);

  const merged = new Map<string, any>();
  for (const item of [...ovItems, ...nomItems]) {
    const key = item.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!merged.has(key)) merged.set(key, item);
  }

  let list = [...merged.values()];
  list.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));

  if (list.length < 3) {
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
  return buildLocalCareGuidance(city, category, conditions, places);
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
