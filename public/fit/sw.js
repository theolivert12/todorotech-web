/* Service Worker – Todorotech Fit
   App-Hülle wird zwischengespeichert, API-Aufrufe nie. */
const CACHE = "fit-v65";
const SHELL = ["./", "index.html", "app.css", "sport.css", "app.js", "pro.js", "plus.js", "next.js", "runs.js", "lean.js", "icons.js", "nav.js", "friends.js", "fasting.js", "injury.js", "food.js", "nutrition.js", "quotes.js", "figures.js", "posture.js", "pose.js", "healthimport.js", "events.js", "notify.js", "dupes.js", "rueckblick.js", "ansporn.js", "puls.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon.svg",
  "/assets/fonts/space-grotesk-latin-wght-normal.woff2", "/assets/fonts/inter-latin-wght-normal.woff2", "/assets/fonts/jetbrains-mono-latin-wght-normal.woff2"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.includes("/fit/api/")) return; // API immer live
  // Netzwerk zuerst, bei Offline aus dem Cache
  // immer beim Server nachfragen (ETag), damit nie eine alte App-Version hängen bleibt
  const req = e.request.mode === "navigate" ? e.request : new Request(e.request, { cache: "no-cache" });
  e.respondWith(fetch(req).then((res) => {
    if (res.ok && url.origin === location.origin) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
});

// Push-Benachrichtigungen (Erinnerungen)
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Todorotech Fit", { body: d.body || "", tag: d.tag || "fit", icon: "icons/icon-192.png", badge: "icons/badge-96.png",
    actions: d.actions || [], vibrate: [30, 60, 30], data: { url: d.url || "/fit/" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  // Aktion direkt aus der Benachrichtigung: Liegestütze eintragen, ohne die App zu öffnen
  if (e.action && e.action.startsWith("supp:")) {
    const g = e.action.slice(5), d = new Date(), p = (x) => String(x).padStart(2, "0");
    const ts = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    e.waitUntil(fetch("api/?r=entries", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "X-Fit": "1" },
      body: JSON.stringify({ items: [{ type: "supp", ts, v1: 1, source: "notification", ext_id: `supp:${g}:${ts.slice(0, 10)}`, meta: { group: g } }] }) })
      .then((r) => self.registration.showNotification(r.ok ? "✓ Abgehakt" : "Konnte nicht speichern", { body: r.ok ? "Gut gemacht – deine Serie läuft weiter." : "Bitte in der App abhaken.", tag: "fit-done", badge: "icons/badge-96.png", data: { url: "/fit/#heute" } }))
      .catch(() => {}));
    return;
  }
  if (e.action && e.action.startsWith("mob:")) {
    const n = Number(e.action.slice(4)) || 1, d = new Date(), p = (x) => String(x).padStart(2, "0");
    const ts = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    e.waitUntil(fetch("api/?r=entries", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "X-Fit": "1" },
      body: JSON.stringify({ items: [{ type: "mobility", ts, v1: n, source: "notification", meta: { routine: "reset" } }] }) })
      .then((r) => self.registration.showNotification(r.ok ? "✓ Haltungs-Check eingetragen" : "Konnte nicht speichern", { body: r.ok ? "Gut gemacht – dein Rücken dankt es dir." : "Bitte in der App eintragen.", tag: "fit-done", badge: "icons/badge-96.png", data: { url: "/fit/#haltung" } }))
      .catch(() => {}));
    return;
  }
  if (e.action && e.action.startsWith("meal:")) {
    const k = e.action.slice(5), d = new Date(), p = (x) => String(x).padStart(2, "0");
    const ts = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    const L = { frueh: "Frühstück", mittag: "Mittagessen", abend: "Abendessen", snack: "Snack" };
    e.waitUntil(fetch("api/?r=entries", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "X-Fit": "1" },
      body: JSON.stringify({ items: [{ type: "meal", ts, v1: 1, source: "notification", meta: { kind: k } }] }) })
      .then((r) => self.registration.showNotification(r.ok ? `✓ ${L[k] || "Mahlzeit"} eingetragen` : "Konnte nicht speichern", { body: r.ok ? "Guten Appetit! Dein Fasten-Timer ist aktualisiert." : "Bitte in der App eintragen.", tag: "fit-done", badge: "icons/badge-96.png", data: { url: "/fit/#fasten" } }))
      .catch(() => {}));
    return;
  }
  if (e.action && e.action.startsWith("cheer:")) { // Kumpel direkt aus der Benachrichtigung anfeuern
    const [, to, em] = e.action.split(":");
    e.waitUntil(fetch("api/?r=crew_cheer", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "X-Fit": "1" }, body: JSON.stringify({ to: Number(to), e: Number(em) }) })
      .then((r) => self.registration.showNotification(r.ok ? "Angefeuert ✓" : "Hat nicht geklappt", { body: r.ok ? "Dein Gruß ist unterwegs." : "Bitte in der App versuchen.", tag: "fit-done", badge: "icons/badge-96.png", data: { url: "/fit/#ansporn" } }))
      .catch(() => {}));
    return;
  }
  if (e.action && e.action.startsWith("push:")) {
    const n = Number(e.action.slice(5)) || 0, d = new Date(), p = (x) => String(x).padStart(2, "0");
    const ts = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    e.waitUntil(fetch("api/?r=entries", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "X-Fit": "1" },
      body: JSON.stringify({ items: [{ type: "pushups", ts, v1: n, source: "notification", meta: { ex: "pushups", mode: "quick" } }] }) })
      .then((r) => self.registration.showNotification(r.ok ? `+${n} Liegestütze eingetragen 💪` : "Konnte nicht speichern", { body: r.ok ? "Stark! Öffne die App, um deine Ringe zu sehen." : "Bitte in der App anmelden und erneut versuchen.", tag: "fit-done", icon: "icons/icon-192.png", badge: "icons/badge-96.png", data: { url: "/fit/#heute" } }))
      .catch(() => self.registration.showNotification("Offline – nicht gespeichert", { body: "Bitte später in der App eintragen.", tag: "fit-done", badge: "icons/badge-96.png", data: { url: "/fit/#q/push" } })));
    return;
  }
  const url = e.notification.data?.url || "/fit/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => x.url.includes("/fit/"));
    if (c) { c.focus(); return c.navigate(url); }
    return self.clients.openWindow(url);
  }));
});
