const { sendJson, readBody, getSupabaseUser, supabaseAdmin, callLLM } = require("./_lib");

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return +(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1);
}

async function geocodeCity(city) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(city)}`;
  const r = await fetch(url, { headers: { "User-Agent": "FitSaathi-AI/2.0" } });
  if (!r.ok) return null;
  const j = await r.json();
  if (!j || !j[0]) return null;
  return { lat: parseFloat(j[0].lat), lng: parseFloat(j[0].lon), label: j[0].display_name };
}

async function reverseGeocode(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
    const r = await fetch(url, { headers: { "User-Agent": "FitSaathi-AI/2.0" } });
    if (!r.ok) return "";
    const j = await r.json();
    const a = j.address || {};
    return a.city || a.town || a.suburb || a.state_district || a.state || "";
  } catch {
    return "";
  }
}

async function queryGooglePlaces(lat, lng, category) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return null;
  const kwMap = {
    doctor: "doctor clinic hospital orthopedic cardiologist",
    physio: "physiotherapist physical therapy clinic",
    trainer: "personal trainer fitness studio",
    gym: "gym fitness center",
    all: "physiotherapist gym fitness trainer clinic"
  };
  const kw = kwMap[category] || kwMap.all;
  const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=6000&keyword=${encodeURIComponent(kw)}&key=${key}`;
  const r = await fetch(url);
  if (!r.ok) return null;
  const j = await r.json();
  if (!j.results || !j.results.length) return null;
  return j.results.slice(0, 12).map(p => {
    const plat = p.geometry?.location?.lat;
    const plng = p.geometry?.location?.lng;
    return {
      name: p.name,
      category: category === "all" ? (p.types?.includes("gym") ? "Gym / Trainer" : "Clinic / Specialist") : category,
      address: p.vicinity || "",
      rating: p.rating ? `${p.rating} ★ (${p.user_ratings_total || 0})` : "",
      distanceKm: plat && plng ? haversineKm(lat, lng, plat, plng) : null,
      mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name)}&query_place_id=${p.place_id}`
    };
  });
}

async function runOverpass(lat, lng, category, rMeters) {
  const filters = [];
  if (category === "all" || category === "doctor") {
    filters.push(`node["amenity"~"clinic|doctors|hospital"](around:${rMeters},${lat},${lng});`);
    if (rMeters <= 7000) filters.push(`way["amenity"~"clinic|doctors|hospital"](around:${rMeters},${lat},${lng});`);
  }
  if (category === "all" || category === "physio") {
    filters.push(`node["healthcare"~"physiotherapist|rehabilitation"](around:${rMeters},${lat},${lng});`);
    if (rMeters <= 7000) filters.push(`way["healthcare"~"physiotherapist|rehabilitation"](around:${rMeters},${lat},${lng});`);
  }
  if (category === "all" || category === "gym" || category === "trainer") {
    filters.push(`node["leisure"~"fitness_centre|sports_centre"](around:${rMeters},${lat},${lng});`);
    filters.push(`node["sport"~"fitness|yoga"](around:${rMeters},${lat},${lng});`);
    if (rMeters <= 7000) filters.push(`way["leisure"~"fitness_centre|sports_centre"](around:${rMeters},${lat},${lng});`);
  }

  const query = `[out:json][timeout:10];(${filters.join("")});out center 30;`;
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];
  let j = null;
  for (const ep of endpoints) {
    try {
      const r = await fetch(ep, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "FitSaathi-AI/2.0" },
        body: "data=" + encodeURIComponent(query)
      });
      if (r.ok) {
        j = await r.json();
        break;
      }
    } catch {}
  }
  if (!j) return [];
  const seen = new Set();
  const items = [];
  for (const el of (j.elements || [])) {
    const t = el.tags || {};
    const name = t.name || t["name:en"];
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const plat = el.lat || el.center?.lat;
    const plng = el.lon || el.center?.lon;
    if (!plat || !plng) continue;

    let kind = "Healthcare / Clinic";
    let matchTag = "General Checkup";
    if (t.healthcare === "physiotherapist" || t.healthcare === "rehabilitation" || /physio|rehab/i.test(name)) {
      kind = "Physiotherapist";
      matchTag = "Injury & Joint Rehab";
    } else if (t.sport === "yoga" || /yoga/i.test(name)) {
      kind = "Yoga & Mobility Studio";
      matchTag = "Flexibility & Posture";
    } else if (t.leisure === "fitness_centre" || t.leisure === "sports_centre" || /gym|fitness|crossfit|cult/i.test(name)) {
      kind = "Gym & Trainer";
      matchTag = "Strength & Fat Loss";
    } else if (/ortho|bone|joint|spine/i.test(name + " " + (t["healthcare:speciality"] || ""))) {
      kind = "Orthopedic Clinic";
      matchTag = "Knee, Back & Shoulder";
    } else if (/cardio|heart/i.test(name + " " + (t["healthcare:speciality"] || ""))) {
      kind = "Heart & Medical Clinic";
      matchTag = "BP & Heart Clearance";
    } else if (t.amenity === "hospital") {
      kind = "Hospital";
      matchTag = "Full Diagnostics";
    } else if (t.amenity === "clinic" || t.amenity === "doctors") {
      kind = "Doctor / Clinic";
      matchTag = "Medical Consultation";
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
      mapsUrl: `https://www.google.com/maps/search/?api=1&query=${plat},${plng}`
    });
  }
  items.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
  return items.slice(0, 12);
}

async function queryOverpass(lat, lng, category) {
  let items = await runOverpass(lat, lng, category, 6500);
  if (items.length < 4) {
    const wider = await runOverpass(lat, lng, category, 12000);
    if (wider.length > items.length) items = wider;
  }
  return items;
}

async function getAiGuidance(city, category, conditions, places) {
  const names = places.slice(0, 5).map(p => `${p.name} (${p.category}, ${p.distanceKm} km)`).join("; ");
  const prompt = `User in ${city || "India"} is searching nearby "${category}". User conditions: ${(conditions || []).join(", ") || "none"}. Real nearby places found: ${names || "none"}. Give a concise 2-sentence practical recommendation in friendly Indian context on which specialist/gym type to pick and what to ask on the first visit. Under 55 words.`;
  const out = await callLLM({ messages: [{ role: "user", content: prompt }], maxTokens: 160 });
  return out.ok ? out.text : "";
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "POST only" });
  const b = await readBody(req);
  let lat = Number(b.lat);
  let lng = Number(b.lng);
  let city = String(b.city || "").trim();
  const category = String(b.category || "all");
  const conditions = Array.isArray(b.conditions) ? b.conditions : [];

  try {
    if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && city) {
      const geo = await geocodeCity(city);
      if (!geo) return sendJson(res, 404, { error: "Could not locate that city or pincode. Try another name." });
      lat = geo.lat;
      lng = geo.lng;
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return sendJson(res, 400, { error: "Provide GPS coordinates or enter a city name." });
    }

    if (!city) city = await reverseGeocode(lat, lng);

    let places = await queryGooglePlaces(lat, lng, category);
    let source = "Google Places";
    if (!places) {
      places = await queryOverpass(lat, lng, category);
      source = "OpenStreetMap Live";
    }

    const aiTip = await getAiGuidance(city, category, conditions, places);

    // Save user location & search history to Supabase in real time
    const user = await getSupabaseUser(req);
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

    return sendJson(res, 200, {
      city: city || "Your Location",
      lat,
      lng,
      source,
      aiTip,
      places
    });
  } catch (e) {
    return sendJson(res, 502, { error: "Could not fetch nearby places right now." });
  }
};
