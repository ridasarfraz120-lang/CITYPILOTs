/* CityPilot service worker. public/sw.js is generated from this file by next.config.js on every build
   (the placeholder below is replaced by the deploy id), so a new deploy changes sw.js and installed apps update themselves.
   Edit THIS file, not public/sw.js.
   Strategy: the app shell and static files are cached after the first visit, pages use network-first with a 4 s limit and fall
   back to the saved copy or offline.html, and API calls are never cached (planning needs the live server). */
const BUILD = "__BUILD_ID__";
const VERSION = "cp-" + BUILD;
const SHELL = VERSION + "-shell", PAGES = VERSION + "-pages";
const PRECACHE = ["/offline.html", "/icons/icon-192.png", "/icons/icon-512.png", "/logo.svg", "/manifest.webmanifest"];
const SLOW_MS = 4000;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith("cp-") && !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: "window" }))
      .then((cs) => cs.forEach((c) => c.postMessage({ type: "SW_ACTIVE", build: BUILD })))
  );
});
self.addEventListener("message", (e) => {
  const d = e.data;
  if (d === "SKIP_WAITING") self.skipWaiting();
  else if (d && d.type === "WARM") e.waitUntil(warm(d.urls || []));
});

function timed(req, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("slow")), ms);
    fetch(req).then((r) => { clearTimeout(t); resolve(r); }, (err) => { clearTimeout(t); reject(err); });
  });
}
async function networkFirst(req, cacheName, fallbackUrl) {
  const c = await caches.open(cacheName);
  try {
    const res = await timed(req, SLOW_MS);
    if (res && res.ok) c.put(req, res.clone());
    return res;
  } catch {
    const hit = (await c.match(req)) || (await c.match(req, { ignoreSearch: true }));
    if (hit) return hit;
    if (self.navigator.onLine !== false) { try { return await fetch(req); } catch {} }
    return fallbackUrl ? (await caches.match(fallbackUrl)) || Response.error() : Response.error();
  }
}
async function cacheFirstRefresh(req, cacheName) {
  const c = await caches.open(cacheName);
  const hit = await c.match(req);
  const net = fetch(req).then((res) => { if (res && res.ok) c.put(req, res.clone()); return res; }).catch(() => hit || Response.error());
  return hit || net;
}
/* save the main pages and the code they need while online, so they open with no connection */
async function warm(urls) {
  const pages = await caches.open(PAGES), shell = await caches.open(SHELL);
  let saved = 0;
  for (const u of urls) {
    try {
      const res = await fetch(u, { credentials: "same-origin" });
      if (!res.ok) continue;
      saved++;
      const html = await res.clone().text();
      await pages.put(u, res);
      const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+\.(?:js|css|woff2)/g) || []);
      for (const a of assets) { if (!(await shell.match(a))) { try { const r = await fetch(a); if (r.ok) await shell.put(a, r); } catch {} } }
    } catch {}
  }
  const cs = await self.clients.matchAll({ type: "window" });
  cs.forEach((c) => c.postMessage({ type: "WARM_DONE", saved, total: urls.length }));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!/^https?:$/.test(url.protocol) || url.origin !== self.location.origin) return;   // the API on another host is never touched
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/figures/") || url.pathname.startsWith("/tables/")) return;   // live data only
  if (url.pathname === "/sw.js") return;
  if (req.mode === "navigate") { e.respondWith(networkFirst(req, PAGES, "/offline.html")); return; }
  if (req.headers.get("RSC") || url.searchParams.has("_rsc")) { e.respondWith(networkFirst(req, PAGES)); return; }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || /\.(png|svg|jpg|jpeg|webp|ico|woff2?|css|js)$/.test(url.pathname)) {
    e.respondWith(cacheFirstRefresh(req, SHELL));
  }
});
