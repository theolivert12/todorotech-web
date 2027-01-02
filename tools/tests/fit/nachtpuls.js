/* Prüft „Nachtpuls“: Übertragung wie aus der Android-App (Geräte-Schlüssel), Auswertung, Startseite, Löschen.
   FIT_DATA_DIR=$(mktemp -d) php -S 127.0.0.1:8098 -t public &   danach: FIT_DATA_DIR=<derselbe> node tools/tests/fit/nachtpuls.js [Bilderordner]
   Die Messung selbst: cd android && gradle testFitReleaseUnitTest */
const { chromium } = require("playwright"), { execFileSync } = require("child_process"), assert = require("assert");
const U = process.env.FIT_URL || "http://127.0.0.1:8098/fit/", D = process.env.FIT_DATA_DIR, OUT = process.argv[2], PW = "testtesttest1";
(async () => {
  await fetch(U + "api/?r=status");
  execFileSync("php", ["-r", `$h=password_hash('${PW}',PASSWORD_DEFAULT);$a=new PDO('sqlite:'.$argv[1].'/accounts.sqlite');$s=$a->prepare("INSERT OR REPLACE INTO accounts(id,name,pw_hash,admin,created) VALUES(?,?,?,?,'2026-01-01')");$s->execute([1,'haupt',$h,1]);`, D]);
  const b = await chromium.launch({ args: ["--lang=de-DE"], env: { ...process.env, LANGUAGE: "de" } }), errs = [];
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, locale: "de-DE", timezoneId: "Europe/Berlin", serviceWorkers: "block", deviceScaleFactor: 2, userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 6) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" }), p = await c.newPage();
  p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept());
  const call = (r, x) => p.evaluate(([r, x]) => fetch("api/?r=" + r, x === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json", "X-Fit": "1" }, body: JSON.stringify(x) }).then((z) => z.json()), [r, x]);
  const now = new Date(); now.setUTCHours(6, 30, 0, 0); if (now > new Date()) now.setUTCDate(now.getUTCDate() - 1); await p.clock.setFixedTime(now); // 7:30 oder 8:30 Uhr
  await p.goto(U, { waitUntil: "networkidle" }); await call("login", { name: "haupt", password: PW });
  await p.goto(U + "#einstellungen"); await p.reload({ waitUntil: "networkidle" }); await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  // Weg über die Einstellungen, noch ohne Messung
  await p.click("a.navrow[href='#nachtpuls']"); await p.waitForSelector("#pOpen"); assert.ok(await p.isEnabled("#pOpen")); if (OUT) await p.screenshot({ path: `${OUT}/start.png` });
  await p.evaluate(() => { const a = document.createElement("i"); a.id = "ziel"; document.body.append(a); });
  // Übertragung mit dem Geräte-Schlüssel, wie PulsSpeicher.senden(): erst Zwischenstand, dann fertig, derselbe Eintrag
  const { token } = await call("device_token", {}), hx = (n) => n.toString(16).padStart(2, "0");
  const nacht = (end, min, base, run) => { const s = new Date(end - min * 6e4), v = [...Array(min)].map((_, i) => (i > 200 && i < 212 ? 0 : Math.round(base + 12 * Math.exp(-i / 60) + 4 * Math.sin(i / 25) - (i >= 300 && i < 330 ? 6 : 0) + (i % 97 === 0 ? 14 : 0))));
    return { type: "hr", ts: new Date(end).toISOString().slice(0, 19) + "+00:00", source: "bluetooth", ext_id: "puls:" + (+s), upsert: true, ...(min >= 30 ? { v1: base - 3 } : {}), meta: { context: "nacht", start: s.toISOString().slice(0, 19) + "+00:00", c: v.map(hx).join(""), h: [...Array(Math.ceil(min / 5))].map((_, i) => hx(40 + (min % 7) * 2 + Math.round(9 * Math.sin(i / 6)))).join(""), device: "808S 0012345", run } }; };
  const send = async (x) => (await fetch(U + "api/?r=entries", { method: "POST", headers: { "Content-Type": "application/json", "X-Fit": "1", "X-Fit-Token": token }, body: JSON.stringify({ items: [x] }) })).json();
  const E = now - 30 * 6e4, voll = nacht(E, 470, 54, false), start = E - 470 * 6e4;
  const teil = { ...nacht(now - 5 * 6e4, 20, 54, true), ext_id: voll.ext_id }; assert.equal((await send(teil)).added, 1);
  const neu = async (h) => { await p.goto(U + h); await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(300); };
  await neu("#nachtpuls"); let t = await p.textContent("#pNacht"); assert.match(t, /läuft/); assert.match(t, /ab 30 Minuten/); assert.equal(await p.locator("[data-pdel]").count(), 0);
  assert.equal((await send(voll)).updated, 1);
  for (let i = 1; i < 6; i++) assert.equal((await send(nacht(E - i * 864e5, 440 + i * 5, 54 + (i % 3), false))).added, 1);
  // Längste Messung (12 Stunden) passt ungekürzt in die Zusatzangaben
  const lang = nacht(E - 7 * 864e5, 720, 54, false); await send(lang); assert.equal((await call("entries")).entries.find((e) => e.ext_id === lang.ext_id).meta.c.length, 1440);
  await neu("#nachtpuls"); t = await p.textContent("#pNacht"); assert.match(t, /51 Schläge/); assert.match(t, /7 Std\. 39 Min\. gemessen · 11 Min\. ohne Messung/); t = await p.textContent("#pHrv"); assert.match(t, /4\d ms/); assert.match(t, /deine letzten \d Nächte: \d+ ms/); assert.doesNotMatch(await p.locator("#pHrv svg path").getAttribute("d"), /NaN/);
  const d = await p.getAttribute("#pNacht svg path", "d"); assert.equal((d.match(/M/g) || []).length, 2); assert.ok(!/NaN/.test(d));
  const mass = async () => { for (const w of [360, 412]) { await p.setViewportSize({ width: w, height: 915 }); await p.waitForTimeout(150); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); } };
  await mass(); if (OUT) await p.screenshot({ path: `${OUT}/auswertung.png`, fullPage: true });
  await p.locator("a.li[href^='#nachtpuls/']").nth(2).click(); await p.waitForTimeout(400); assert.equal(await p.locator("#pHrv").count(), 1); await neu("#nachtpuls");
  // Der Nachtpuls verändert den bisherigen Ruhepuls (Tagesform, Ziele) nicht
  assert.equal(await p.evaluate(() => FIT.state.entries.filter((e) => FIT.METRICS.rest_hr.filter(e) && e.type === "hr").length), 0);
  // Heute, ausblendbar
  await neu("#heute"); const k = p.locator(".nnext[href^='#nachtpuls']"); assert.match(await k.textContent(), /Ruhepuls letzte Nacht · 51/); await mass(); if (OUT) await k.screenshot({ path: `${OUT}/heute.png` });
  await p.evaluate(() => { document.documentElement.dataset.hide = "nacht"; }); assert.equal(await k.isVisible(), false);
  // „Messung öffnen“: Sprung in die App, ohne den bestehenden Schlüssel zu ersetzen; „neu verbinden“ gibt einen neuen mit
  await neu("#nachtpuls"); const cdp = await c.newCDPSession(p); await cdp.send("Page.enable"); const ziele = []; cdp.on("Page.frameRequestedNavigation", (e) => ziele.push(e.url)); cdp.on("Page.frameScheduledNavigation", (e) => ziele.push(e.url));
  const posts = []; p.on("request", (r) => { if (/device_token/.test(r.url())) posts.push(r.url()); });
  await p.click("#pOpen"); await p.waitForTimeout(500); assert.equal(posts.length, 0); await p.click("#pPair"); await p.waitForTimeout(500); assert.equal(posts.length, 1);
  console.log("Sprungziele:", ziele.map((x) => x.replace(/fitdev_[^#]+/, "fitdev_…")));
  // Gurt ohne Abstände: klarer Hinweis statt leerer Anzeige; kurze Probemessung zeigt die HRV schon
  const x = nacht(now - 6e4, 20, 54, false); x.meta.h = "00000000"; await call("entries", { items: [x] }); await neu("#nachtpuls"); assert.match(await p.textContent("#pHrv"), /gibt es keine HRV/);
  const y = nacht(now, 3, 54, false); await call("entries", { items: [y] }); await neu("#nachtpuls"); assert.match(await p.textContent("#pHrv"), /\d\d ms/); assert.equal(await p.locator("#pHrv svg").count(), 0);
  // Löschen
  await neu("#nachtpuls"); const vor = (await call("entries")).entries.length; await p.click("[data-pdel]"); await p.waitForTimeout(600); assert.equal((await call("entries")).entries.length, vor - 1);
  await p.evaluate(() => { document.documentElement.dataset.theme = "light"; }); if (OUT) await p.locator("#pNacht").screenshot({ path: `${OUT}/hell.png` });
  assert.deepEqual(errs, []); await b.close(); console.log("Nachtpuls: alles in Ordnung");
})().catch((e) => { console.error(e); process.exit(1); });
