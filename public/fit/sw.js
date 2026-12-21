/* Service Worker – Todorotech Fit
   App-Hülle wird zwischengespeichert, API-Aufrufe nie. */
const CACHE = "fit-v2";
const SHELL = ["./", "index.html", "app.css", "app.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon.svg",
  "/assets/fonts/space-grotesk-latin-wght-normal.woff2", "/assets/fonts/inter-latin-wght-normal.woff2", "/assets/fonts/jetbrains-mono-latin-wght-normal.woff2"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.includes("/fit/api/")) return; // API immer live
  // Netzwerk zuerst, bei Offline aus dem Cache
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok && url.origin === location.origin) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
});
