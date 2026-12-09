const CACHE_NAME = "fitsaathi-v3";
const ASSETS = [
  "/",
  "/index.html",
  "/plan.html",
  "/progress.html",
  "/nutrition.html",
  "/demos.html",
  "/experts.html",
  "/pricing.html",
  "/calculator.html",
  "/scanner.html",
  "/admin.html",
  "/css/style.css",
  "/css/features.css",
  "/css/plan.css",
  "/js/theme.js",
  "/js/toast.js",
  "/js/supabase-sync.js",
  "/js/monetize.js",
  "/assets/icon.svg"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(e.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
