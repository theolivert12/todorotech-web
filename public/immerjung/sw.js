/* Service Worker – Immerjung. App-Hülle wird zwischengespeichert, API-Aufrufe nie. */
const CACHE = "immerjung-v38";
const SHELL = ["./", "index.html", "app.css", "bilder.js", "app.js", "seiten.js", "schritte.js", "reise.js", "hilfe.js", "spruch.js", "ueben.js", "gesund.js", "senken.js", "melden.js", "kind.js", "zettel.js", "labor.js", "druck.js", "tafel.js", "foto.js", "werte.js", "aktivitaet.js", "statistik.js", "leser.js", "leser.bin", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png",
  "fonts/atkinson-hyperlegible-latin-400-normal.woff2", "fonts/atkinson-hyperlegible-latin-700-normal.woff2"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("immerjung-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/immerjung/api/") || u.pathname.includes("/download/")) return;
  const req = e.request.mode === "navigate" ? e.request : new Request(e.request, { cache: "no-cache" });
  e.respondWith(fetch(req).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return res; }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
});
const show = (title, o) => self.registration.showNotification(title, { icon: "icons/icon-192.png", badge: "icons/badge-96.png", vibrate: [60, 80, 60], ...o });
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = {}; }
  const da = d.id ? fetch("api/?r=push_da", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "X-IJ": "1" }, body: JSON.stringify({ id: d.id }) }).catch(() => {}) : 0; // Empfang bestätigen
  e.waitUntil(Promise.all([da, show(d.title || "Immerjung", { body: d.body || "", tag: d.tag || "ij", renotify: true, actions: d.actions || [], requireInteraction: /^(tabl|alarm)/.test(String(d.tag || "")), ...(/^alarm-\d/.test(String(d.tag || "")) ? { vibrate: [600, 200, 600, 200, 600, 200, 1200] } : {}), data: { url: d.url || "/immerjung/" } })]));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  if (e.action && e.action.startsWith("tabl:")) { // „Genommen“ direkt aus der Erinnerung; ext_id verhindert doppeltes Zählen
    const [, day, slot] = e.action.split(":"), d = new Date(), p = (x) => String(x).padStart(2, "0"), ts = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    e.waitUntil(fetch("api/?r=entries", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "X-IJ": "1" }, body: JSON.stringify({ items: [{ type: "tabl", ts, meta: { slot }, source: "mitteilung", ext_id: `tabl:${day}:${slot}` }] }) })
      .then((r) => { if (!r.ok) throw 0; return self.clients.matchAll({ type: "window" }).then((cs) => { cs.forEach((c) => c.postMessage("neu")); return show("Abgehakt", { body: "Gut gemacht.", tag: "ok", data: { url: "/immerjung/" } }); }); })
      .catch(() => show("Noch nicht gespeichert", { body: "Bitte die App öffnen und dort abhaken.", tag: "ok", data: { url: "/immerjung/" } })));
    return;
  }
  const url = e.notification.data?.url || "/immerjung/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => { const c = cs.find((x) => x.url.includes("/immerjung/")); if (c) { c.postMessage("neu"); return c.focus().then(() => c.navigate(url)).catch(() => {}); } return self.clients.openWindow(url); }));
});
