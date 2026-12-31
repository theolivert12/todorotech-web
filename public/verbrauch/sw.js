/* Service Worker – Verbrauchs-App. Gilt nur für /verbrauch/. Oberfläche wird zwischengespeichert, API-Aufrufe nie. */
const CACHE = "verbrauch-v2";
const SHELL = ["./", "index.html", "app.css", "theme.js", "calc.js", "charts.js", "scan.js", "ziffern.bin", "xlsx.js", "texte.js", "app.js", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/badge-96.png", "fonts/figtree.woff2"];
const fill = () => caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "no-cache" }))));
self.addEventListener("install", (e) => e.waitUntil(fill().then(() => self.skipWaiting())));
// Nur eigene alte Zwischenspeicher löschen, die der anderen Apps bleiben unberührt
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("verbrauch-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("message", (e) => { // Die App fragt beim Start nach, ob der Zwischenspeicher noch da ist
  if (e.data === "pruefen") e.waitUntil(caches.open(CACHE).then((c) => c.keys()).then((k) => (k.length < SHELL.length ? fill() : 0)).catch(() => {}));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/verbrauch/api/")) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), nav = e.request.mode === "navigate";
    const net = fetch(nav ? e.request : new Request(e.request, { cache: "no-cache" })).then((r) => { if (r.ok) c.put(nav ? "index.html" : e.request, r.clone()); return r; });
    const old = await c.match(nav ? "index.html" : e.request);
    if (!old) return net;
    // Schlechtes Netz im Keller: nach 2,5 Sekunden die gespeicherte Fassung nehmen
    return Promise.race([net.catch(() => old), new Promise((r) => setTimeout(() => r(old), 2500))]);
  })());
});
self.addEventListener("push", (e) => e.waitUntil((async () => {
  let title = "Zähler ablesen", body = "Tippe hier, um die Stände einzutragen.";
  try {
    const r = await fetch("api/?a=due", { credentials: "same-origin" }), j = await r.json(), d = j.due, c = (j.contracts || [])[0];
    if (d && d.length) body = d.map((m) => m.name).join(", ") + (d.length > 1 ? " sind fällig." : " ist fällig.");
    else if (c) { title = "Vertrag prüfen"; body = `${c.name}: kündbar bis ${c.until.split("-").reverse().join(".")}`; }
    else if (d) { title = "Hausverbrauch"; body = "Erinnerungen funktionieren. Gerade ist nichts fällig."; }
  } catch (x) { /* offline oder abgemeldet: allgemeiner Text */ }
  await self.registration.showNotification(title, { body, icon: "icons/icon-192.png", badge: "icons/badge-96.png", tag: "ablesen", renotify: true });
})()));
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((cs) => { const c = cs.find((x) => new URL(x.url).pathname.startsWith("/verbrauch/")); return c ? c.focus().then(() => c.navigate("./#ablesen")).catch(() => {}) : self.clients.openWindow("./#ablesen"); }));
});
