import { after, NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, supabaseAdmin } from "@/lib/supabase/server";
import { geminiGenerate } from "@/lib/ai";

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
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&zoom=14&lat=${lat}&lon=${lng}`;
    const r = await fetchTimeout(url, { headers: { "User-Agent": "FitSaathi-AI/3.0" } }, 3500);
    if (!r.ok) return "";
    const j = await r.json();
    const a = j.address || {};
    const local = a.suburb || a.neighbourhood || a.city_district || "";
    const city = a.city || a.town || a.village || a.state_district || a.state || "";
    return [local, city].filter(Boolean).join(", ");
  } catch {
    return "";
  }
}

/* ---------- Category configuration ---------- */

interface CatDef {
  label: string;
  kind: string;
  tag: string;
  overpass: (r: number, lat: number, lng: number) => string[];
  nominatim: string;
  google: string;
  search: string;
  accept?: (name: string, t: Record<string, string>) => boolean;
}

const around = (r: number, lat: number, lng: number) => `(around:${r},${lat},${lng})`;
const MEDICAL_RE = /\b(hospital|nursing home|medical|pharmacy|chemist|diagnostic|dental|clinic|dispensary|pathology|lab)\b/i;
const FITNESS_RE = /gym|fitness|yoga|crossfit|pilates|zumba|studio|athletic|strength|sports/i;

const CATS: Record<string, CatDef> = {
  doctor: {
    label: "Doctors & clinics",
    kind: "Doctor / Clinic",
    tag: "Medical consultation",
    overpass: (r, la, ln) => [`nwr["amenity"~"clinic|doctors"]${around(r, la, ln)};`],
    nominatim: "clinic",
    google: "doctor clinic orthopedic general physician",
    search: "orthopedic doctors, general physicians and medical clinics",
    accept: (n, t) => t.leisure !== "fitness_centre" && !FITNESS_RE.test(n)
  },
  physio: {
    label: "Physiotherapists",
    kind: "Physiotherapist",
    tag: "Injury & joint rehab",
    overpass: (r, la, ln) => [
      `nwr["healthcare"~"physiotherapist|rehabilitation"]${around(Math.min(r * 2, 15000), la, ln)};`,
      `nwr["healthcare:speciality"~"physiotherapy|rehabilitation"]${around(Math.min(r * 2, 15000), la, ln)};`,
      `nwr["name"~"physio|rehab|chiro",i]${around(Math.min(r * 2, 15000), la, ln)};`
    ],
    nominatim: "physiotherapy",
    google: "physiotherapist physiotherapy clinic",
    search: "physiotherapy clinics and physiotherapists",
    accept: (n, t) => /physio|rehab|chiro|spine|osteo/i.test(n) || /physio|rehab/.test(`${t.healthcare || ""} ${t["healthcare:speciality"] || ""}`)
  },
  gym: {
    label: "Gyms",
    kind: "Gym & fitness centre",
    tag: "Strength & conditioning",
    overpass: (r, la, ln) => [`nwr["leisure"="fitness_centre"]${around(r, la, ln)};`, `nwr["sport"="fitness"]${around(r, la, ln)};`],
    nominatim: "gym",
    google: "gym fitness center",
    search: "gyms and fitness centres (not hospitals or clinics)",
    accept: n => !MEDICAL_RE.test(n) || FITNESS_RE.test(n)
  },
  trainer: {
    label: "Personal trainers",
    kind: "Personal training studio",
    tag: "1-on-1 coaching",
    overpass: (r, la, ln) => [
      `nwr["leisure"="fitness_centre"]${around(r, la, ln)};`,
      `nwr["name"~"trainer|training|crossfit|functional|bootcamp",i]${around(r, la, ln)};`
    ],
    nominatim: "fitness studio",
    google: "personal trainer functional training studio",
    search: "personal trainers and functional training studios (no hospitals)",
    accept: n => !MEDICAL_RE.test(n) || FITNESS_RE.test(n)
  },
  yoga: {
    label: "Yoga studios",
    kind: "Yoga & mobility studio",
    tag: "Flexibility & breathing",
    overpass: (r, la, ln) => [`nwr["sport"="yoga"]${around(r, la, ln)};`, `nwr["name"~"yoga|pilates",i]${around(r, la, ln)};`],
    nominatim: "yoga",
    google: "yoga studio yoga classes",
    search: "yoga studios and yoga centres",
    accept: n => /yoga|pilates|wellness|meditation/i.test(n) || true
  },
  dietitian: {
    label: "Dietitians",
    kind: "Dietitian / nutritionist",
    tag: "Diet & weight plans",
    overpass: (r, la, ln) => [
      `nwr["healthcare"="dietitian"]${around(Math.min(r * 2, 15000), la, ln)};`,
      `nwr["healthcare:speciality"~"dietetics|nutrition"]${around(Math.min(r * 2, 15000), la, ln)};`,
      `nwr["name"~"diet|nutrition",i]${around(Math.min(r * 2, 15000), la, ln)};`
    ],
    nominatim: "dietitian",
    google: "dietitian nutritionist clinic",
    search: "clinical dietitians and nutritionists",
    accept: (n, t) => /diet|nutri/i.test(n) || /diet|nutri/.test(`${t.healthcare || ""} ${t["healthcare:speciality"] || ""}`)
  },
  hospital: {
    label: "Hospitals",
    kind: "Hospital",
    tag: "Emergency & specialists",
    overpass: (r, la, ln) => [`nwr["amenity"="hospital"]${around(Math.min(r * 1.5, 15000), la, ln)};`],
    nominatim: "hospital",
    google: "hospital",
    search: "multi-speciality hospitals with emergency departments"
  },
  lab: {
    label: "Diagnostic labs",
    kind: "Diagnostic lab",
    tag: "Blood tests & scans",
    overpass: (r, la, ln) => [
      `nwr["healthcare"~"laboratory|diagnostics|blood_donation"]${around(Math.min(r * 1.5, 15000), la, ln)};`,
      `nwr["name"~"diagnostic|pathology|path lab|labs|imaging|scan",i]${around(Math.min(r * 1.5, 15000), la, ln)};`
    ],
    nominatim: "diagnostic centre",
    google: "diagnostic centre pathology lab blood test",
    search: "diagnostic centres and pathology labs (blood tests, X-ray, MRI)"
  },
  pharmacy: {
    label: "Pharmacies",
    kind: "Pharmacy",
    tag: "Medicines",
    overpass: (r, la, ln) => [`nwr["amenity"="pharmacy"]${around(Math.min(r, 5000), la, ln)};`, `nwr["healthcare"="pharmacy"]${around(Math.min(r, 5000), la, ln)};`],
    nominatim: "pharmacy",
    google: "pharmacy chemist",
    search: "pharmacies and chemists"
  },
  park: {
    label: "Parks & tracks",
    kind: "Park / running track",
    tag: "Walks, runs & outdoor workouts",
    overpass: (r, la, ln) => [
      `way["leisure"="park"]["name"]${around(Math.min(r, 6000), la, ln)};`,
      `nwr["leisure"="track"]${around(Math.min(r, 8000), la, ln)};`,
      `nwr["leisure"="fitness_station"]${around(Math.min(r, 8000), la, ln)};`
    ],
    nominatim: "park",
    google: "park walking track",
    search: "parks with walking or jogging tracks and outdoor gyms"
  }
};

// "all" = the fitness + care essentials people search for most.
const ALL_KEYS = ["physio", "gym", "doctor", "yoga"];

function catKeys(category: string) {
  return category === "all" ? ALL_KEYS : CATS[category] ? [category] : ALL_KEYS;
}

interface Place {
  name: string;
  category: string;
  catKey: string;
  matchTag: string;
  address: string;
  phone: string;
  hours: string;
  website: string;
  rating?: string;
  distanceKm: number | null;
  lat: number | null;
  lng: number | null;
  mapsUrl: string;
  source: string;
}

function mapsLink(name: string, lat?: number | null, lng?: number | null, extra = "") {
  const q = encodeURIComponent(`${name}${extra ? " " + extra : ""}`);
  return lat != null && lng != null
    ? `https://www.google.com/maps/search/?api=1&query=${q}&center=${lat},${lng}`
    : `https://www.google.com/maps/search/?api=1&query=${q}`;
}

/* ---------- Google Places (optional, if a key is configured) ---------- */

async function queryGooglePlaces(lat: number, lng: number, category: string): Promise<Place[] | null> {
  const key = (process.env.GOOGLE_PLACES_API_KEY || "").trim();
  if (!key) return null;
  const out: Place[] = [];
  for (const ck of catKeys(category)) {
    const c = CATS[ck];
    const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=8000&keyword=${encodeURIComponent(c.google)}&key=${key}`;
    try {
      const r = await fetchTimeout(url, {}, 4500);
      if (!r.ok) continue;
      const j = await r.json();
      for (const p of (j.results || []).slice(0, 10)) {
        const plat = p.geometry?.location?.lat;
        const plng = p.geometry?.location?.lng;
        out.push({
          name: p.name,
          category: c.kind,
          catKey: ck,
          matchTag: c.tag,
          address: p.vicinity || "",
          phone: "",
          hours: p.opening_hours?.open_now === true ? "Open now" : "",
          website: "",
          rating: p.rating ? `${p.rating} (${p.user_ratings_total || 0} reviews)` : "",
          distanceKm: plat && plng ? haversineKm(lat, lng, plat, plng) : null,
          lat: plat ?? null,
          lng: plng ?? null,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name)}&query_place_id=${p.place_id}`,
          source: "Google Places"
        });
      }
    } catch {}
  }
  return out.length ? out : null;
}

/* ---------- OpenStreetMap (free, no key) ---------- */

async function runOverpass(lat: number, lng: number, category: string, rMeters: number): Promise<Place[]> {
  const keys = catKeys(category);
  const filters = keys.flatMap(k => CATS[k].overpass(rMeters, lat, lng));
  const query = `[out:json][timeout:6];(${filters.join("")});out center tags 40;`;
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter"
  ];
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
          5200
        );
        if (!r.ok) throw new Error("Overpass status " + r.status);
        return await r.json();
      })
    );
  } catch {
    j = null;
  }
  if (!j) return [];

  const items: Place[] = [];
  for (const el of j.elements || []) {
    const t = el.tags || {};
    const name = t.name || t["name:en"];
    const plat = el.lat ?? el.center?.lat;
    const plng = el.lon ?? el.center?.lon;
    if (!name || plat == null || plng == null) continue;

    const ck = classify(name, t, keys);
    if (!ck) continue;
    const c = CATS[ck];
    if (c.accept && !c.accept(name, t)) continue;

    const addrParts = [t["addr:housenumber"], t["addr:street"], t["addr:suburb"] || t["addr:neighbourhood"], t["addr:city"]].filter(Boolean);
    items.push({
      name,
      category: c.kind,
      catKey: ck,
      matchTag: c.tag,
      hours: t.opening_hours || "",
      website: t.website || t["contact:website"] || "",
      address: addrParts.join(", "),
      phone: t.phone || t["contact:phone"] || t["contact:mobile"] || "",
      distanceKm: haversineKm(lat, lng, plat, plng),
      lat: plat,
      lng: plng,
      mapsUrl: mapsLink(name, plat, plng),
      source: "OpenStreetMap"
    });
  }
  return items;
}

/** Decide which requested category an OSM element belongs to (or none). */
function classify(name: string, t: Record<string, string>, keys: string[]): string | null {
  const hc = `${t.healthcare || ""} ${t["healthcare:speciality"] || ""}`;
  const scores: [string, boolean][] = [
    ["physio", /physio|rehab/.test(hc) || /physio|rehab|chiro/i.test(name)],
    ["dietitian", /diet|nutri/.test(hc) || /diet|nutrition/i.test(name)],
    ["lab", /laboratory|diagnostic/.test(hc) || /diagnostic|pathology|path lab|imaging/i.test(name)],
    ["pharmacy", t.amenity === "pharmacy" || t.healthcare === "pharmacy"],
    ["hospital", t.amenity === "hospital"],
    ["yoga", t.sport === "yoga" || /yoga|pilates/i.test(name)],
    ["park", t.leisure === "park" || t.leisure === "track" || t.leisure === "fitness_station"],
    ["trainer", /trainer|training|crossfit|functional|bootcamp/i.test(name)],
    ["gym", t.leisure === "fitness_centre" || t.sport === "fitness" || /gym|fitness/i.test(name)],
    ["doctor", t.amenity === "clinic" || t.amenity === "doctors"]
  ];
  for (const [k, hit] of scores) if (hit && keys.includes(k)) return k;
  // A gym search should also accept "trainer"-named studios and vice versa.
  if (keys.includes("trainer") && (t.leisure === "fitness_centre" || /gym|fitness/i.test(name))) return "trainer";
  if (keys.includes("gym") && /trainer|crossfit|functional/i.test(name)) return "gym";
  return null;
}

async function queryNominatim(lat: number, lng: number, category: string): Promise<Place[]> {
  const delta = 0.12;
  const viewbox = `${(lng - delta).toFixed(4)},${(lat + delta).toFixed(4)},${(lng + delta).toFixed(4)},${(lat - delta).toFixed(4)}`;
  const keys = catKeys(category).slice(0, 2);
  const out: Place[] = [];
  await Promise.all(
    keys.map(async ck => {
      const c = CATS[ck];
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&bounded=1&viewbox=${viewbox}&limit=12&q=${encodeURIComponent(c.nominatim)}`;
        const r = await fetchTimeout(url, { headers: { "User-Agent": "FitSaathi-AI/3.0" } }, 4000);
        if (!r.ok) return;
        const list = await r.json();
        for (const p of list || []) {
          const plat = parseFloat(p.lat);
          const plng = parseFloat(p.lon);
          const name = String(p.name || p.display_name?.split(",")[0] || "").trim();
          const typ = String(p.type || "").toLowerCase();
          if (!name || !Number.isFinite(plat) || !Number.isFinite(plng)) continue;
          if (["college", "school", "university"].includes(typ) || p.category === "landuse") continue;
          if (c.accept && !c.accept(name, {})) continue;
          const km = haversineKm(lat, lng, plat, plng);
          if (km > 30) continue;
          out.push({
            name,
            category: c.kind,
            catKey: ck,
            matchTag: c.tag,
            address: (p.display_name || "").split(",").slice(1, 4).join(",").trim(),
            phone: "",
            hours: "",
            website: "",
            distanceKm: km,
            lat: plat,
            lng: plng,
            mapsUrl: mapsLink(name, plat, plng),
            source: "OpenStreetMap"
          });
        }
      } catch {}
    })
  );
  return out;
}

/* ---------- Gemini + Google Search (fills gaps where OSM is sparse) ---------- */

async function queryGrounded(city: string, lat: number, lng: number, category: string): Promise<Place[]> {
  if (!(process.env.GEMINI_API_KEY || "").trim()) return [];
  const ck = catKeys(category)[0];
  const c = CATS[category] || CATS[ck];
  const what = category === "all" ? "physiotherapists, gyms, yoga studios and clinics" : c.search;
  const where = city ? `${city}, India (near ${lat.toFixed(3)}, ${lng.toFixed(3)})` : `coordinates ${lat.toFixed(3)}, ${lng.toFixed(3)} in India`;

  const prompt = `Use Google Search to find 6 real, currently operating ${what} near ${where}.
Return ONLY a JSON array, no prose: [{"name":"Exact business name","address":"Street or area, City","phone":"phone if listed else empty"}]`;

  const parse = (raw: string): Place[] => {
    const cleaned = raw.replace(/```json|```/gi, "");
    const m = cleaned.match(/\[[\s\S]*\]/);
    let arr: any[] = [];
    if (m) {
      try {
        arr = JSON.parse(m[0]);
      } catch {}
    }
    if (!arr.length) {
      for (const line of cleaned.split("\n")) {
        const clean = line.replace(/\[\d+\]/g, "").replace(/^[-*\d.)\s]+/, "").replace(/\*\*/g, "").trim();
        const sm = clean.match(/^(.{3,90}?)\s*(?:\||\s-\s|:\s)\s*(.+)$/);
        if (sm && !/^(here|sure|found|note)/i.test(sm[1])) arr.push({ name: sm[1], address: sm[2] });
      }
    }
    return arr
      .filter(x => x && x.name && String(x.name).length <= 90)
      .filter(x => !(ck === "gym" || ck === "trainer" || ck === "yoga") || !MEDICAL_RE.test(String(x.name)) || FITNESS_RE.test(String(x.name)))
      .slice(0, 8)
      .map(x => ({
        name: String(x.name).trim(),
        category: c.kind,
        catKey: ck,
        matchTag: c.tag,
        address: String(x.address || city || "").trim(),
        phone: String(x.phone || "").replace(/[^\d+ -]/g, "").trim(),
        hours: "",
        website: "",
        distanceKm: null,
        lat: null,
        lng: null,
        mapsUrl: mapsLink(String(x.name), null, null, String(x.address || city || "")),
        source: "Google Search"
      }));
  };

  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: { maxOutputTokens: 900, temperature: 0.1 }
  };
  for (const mdl of ["gemini-2.5-flash", "gemini-flash-latest"]) {
    try {
      const r = await geminiGenerate(mdl, body, 7000);
      const list = r.text ? parse(r.text) : [];
      if (list.length) return list;
      if (r.status === 401 || r.status === 403) break;
    } catch {}
  }
  return [];
}

function careTip(city: string, category: string, conditions: string[], places: Place[]) {
  const top = places[0];
  const cond = conditions.filter(c => c && c !== "none").slice(0, 2).join(" and ");
  const near = top ? `${top.name}${top.distanceKm != null ? ` is ${top.distanceKm} km away` : " is listed nearby"}. ` : "";
  switch (category) {
    case "physio":
      return `${near}Ask for an assessment first, and bring any X-ray or MRI reports${cond ? ` and notes about your ${cond}` : ""}.`;
    case "gym":
    case "trainer":
      return `${near}Ask for a free trial session and check the trainer's certification${cond ? `, especially with ${cond}` : ""}.`;
    case "yoga":
      return `${near}Tell the teacher about any injuries before class so they can give you safer variations.`;
    case "dietitian":
      return `${near}Carry a 3-day food diary and recent blood reports (sugar, thyroid, lipids) to your first visit.`;
    case "lab":
      return `${near}Many labs offer home sample collection. Fasting tests usually need 8 to 12 hours without food.`;
    case "hospital":
      return `${near}In an emergency call 112, or 108 for an ambulance.`;
    case "pharmacy":
      return `${near}Call ahead to check stock for prescription medicines.`;
    case "park":
      return `${near}Early morning and evening are the coolest times for a walk or run.`;
    default:
      return `${near}Call ahead to confirm timings, and carry any reports or prescriptions to your first visit.`;
  }
}

function dedupe(list: Place[]) {
  const seen = new Map<string, Place>();
  for (const p of list) {
    const key = p.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!key) continue;
    const prev = seen.get(key);
    // Prefer entries with coordinates and contact details.
    if (!prev || (prev.distanceKm == null && p.distanceKm != null) || (!prev.phone && p.phone && prev.distanceKm != null)) seen.set(key, p);
  }
  return [...seen.values()];
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  let lat = Number(b.lat);
  let lng = Number(b.lng);
  let city = String(b.city || "").trim().slice(0, 120);
  const category = CATS[String(b.category)] ? String(b.category) : "all";
  const radiusKm = Math.min(15, Math.max(2, Number(b.radiusKm) || 8));
  const conditions: string[] = Array.isArray(b.conditions) ? b.conditions.slice(0, 8).map(String) : [];

  try {
    if ((!Number.isFinite(lat) || !Number.isFinite(lng) || (b.lat == null && b.lng == null)) && city) {
      const geo = await geocodeCity(city);
      if (geo) {
        lat = geo.lat;
        lng = geo.lng;
      } else {
        const grounded = await queryGrounded(city, 22.5, 78.9, category);
        if (!grounded.length) {
          return NextResponse.json({ error: `We couldn't find "${city}". Try a city name, area or 6-digit pincode.` }, { status: 404 });
        }
        return NextResponse.json({
          city,
          lat: null,
          lng: null,
          source: "Google Search",
          aiTip: careTip(city, category, conditions, grounded),
          places: grounded
        });
      }
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: "Share your location or type a city or pincode." }, { status: 400 });
    }

    const cityPromise = city ? Promise.resolve(city) : reverseGeocode(lat, lng);

    let places = await queryGooglePlaces(lat, lng, category);
    let source = "Google Places";
    if (!places) {
      const [ov, nom] = await Promise.all([runOverpass(lat, lng, category, radiusKm * 1000), queryNominatim(lat, lng, category)]);
      places = dedupe([...ov, ...nom]);
      source = "OpenStreetMap";
      if (places.length < 4) {
        city = await cityPromise;
        const grounded = await queryGrounded(city, lat, lng, category);
        if (grounded.length) {
          places = dedupe([...places, ...grounded]);
          source = places.some(p => p.source === "OpenStreetMap") ? "OpenStreetMap + Google Search" : "Google Search";
        }
      }
    }
    city = city || (await cityPromise);

    places.sort((a, b2) => (a.distanceKm ?? 999) - (b2.distanceKm ?? 999));
    places = places.slice(0, 24);

    const user = await getAuthenticatedUser(req);
    if (user && user.id) {
      // Bookkeeping runs after the response is sent.
      after(async () => {
      await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        body: { location_city: city || null, location_lat: lat, location_lng: lng, updated_at: new Date().toISOString() }
      });
      await supabaseAdmin("nearby_searches", {
        method: "POST",
        body: { user_id: user.id, city: city || "GPS location", lat, lng, category, results_count: places!.length }
      });
      });
    }

    return NextResponse.json({
      city: city || "your location",
      lat,
      lng,
      source,
      aiTip: careTip(city, category, conditions, places),
      places
    });
  } catch {
    return NextResponse.json({ error: "Nearby search is unavailable right now. Try again, or open Google Maps below." }, { status: 502 });
  }
}
