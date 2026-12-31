/* Prüft „Mahlzeit nachtragen“ und „Mahlzeit ändern“ unter Fasten & Mahlzeiten.
   FIT_DATA_DIR=$(mktemp -d) php -S 127.0.0.1:8098 -t public &   danach: FIT_DATA_DIR=<derselbe> node tools/tests/fit/mahlzeit.js [Bilderordner] */
const { chromium } = require("playwright"), { execFileSync } = require("child_process"), assert = require("assert");
const U = process.env.FIT_URL || "http://127.0.0.1:8098/fit/", D = process.env.FIT_DATA_DIR, OUT = process.argv[2], PW = "testtesttest1";
(async () => {
  await fetch(U + "api/?r=status");
  execFileSync("php", ["-r", `$h=password_hash('${PW}',PASSWORD_DEFAULT);$a=new PDO('sqlite:'.$argv[1].'/accounts.sqlite');$s=$a->prepare("INSERT OR REPLACE INTO accounts(id,name,pw_hash,admin,created) VALUES(?,?,?,?,'2026-01-01')");$s->execute([1,'haupt',$h,1]);`, D]);
  const b = await chromium.launch({ args: ["--lang=de-DE"], env: { ...process.env, LANGUAGE: "de" } }), errs = [];
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, locale: "de-DE", timezoneId: "Europe/Berlin", serviceWorkers: "block", deviceScaleFactor: 2 }), p = await c.newPage();
  p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept());
  // Feste Uhrzeit (gestern 14:00), damit der Test auch kurz nach Mitternacht stimmt
  const now = new Date(Date.now() - 864e5); now.setUTCHours(13, 0, 0, 0); await p.clock.setFixedTime(now);
  await p.goto(U, { waitUntil: "networkidle" });
  await p.evaluate((pw) => fetch("api/?r=login", { method: "POST", headers: { "Content-Type": "application/json", "X-Fit": "1" }, body: JSON.stringify({ name: "haupt", password: pw }) }), PW);
  await p.goto(U + "#fasten"); await p.reload({ waitUntil: "networkidle" }); await p.waitForSelector("#fLateOpen");
  await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  const card = p.locator("section.card", { has: p.locator("#fLate") }), shot = (n) => OUT && card.screenshot({ path: `${OUT}/${n}.png` });
  const meals = () => p.evaluate(() => FIT.state.entries.filter((e) => e.type === "meal").map((e) => ({ ts: e.ts, note: e.note, meta: e.meta, source: e.source })));
  const save = async () => { await p.click("#fLateGo"); await p.waitForSelector("#fLateOpen:visible"); await p.waitForTimeout(300); };
  const go = () => p.textContent("#fLateGo"), val = (n) => p.inputValue(`#fLate [name=${n}]`);
  const mass = async () => { for (const w of [360, 412]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(150);
    const m = await card.evaluate((x) => { const v = [...x.querySelectorAll("button, input")].filter((e) => e.offsetParent); return { over: document.documentElement.scrollWidth - innerWidth, cut: v.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent || e.name), low: v.filter((e) => !e.classList.contains("x") && e.offsetHeight < 43.5).map((e) => e.textContent || e.name) }; });
    assert.deepEqual(m, { over: 0, cut: [], low: [] }, `Breite ${w}: ${JSON.stringify(m)}`); } };

  // Vorschlag: vor einer Stunde, Art passend zur Uhrzeit
  await mass(); await p.click("#fLateOpen"); assert.equal(await go(), "Mittagessen um 13:00 speichern".replace("13:00", await val("time"))); await mass(); await shot("formular");
  const t0 = await val("time"), day0 = await val("day");
  await p.click("[data-ago='120']"); assert.equal(+t0.slice(0, 2) - +(await val("time")).slice(0, 2), 1);
  await p.fill("[name=time]", "08:15"); assert.equal(await go(), "Frühstück um 08:15 speichern"); assert.equal(await p.locator("[data-ago].on").count(), 0);
  // Selbst gewählte Art bleibt stehen
  await p.click("[data-lk=snack]"); await p.fill("[name=time]", "09:05"); assert.equal(await go(), "Snack um 09:05 speichern");
  await p.click("#fLateX"); assert.equal((await meals()).length, 0);
  // Zukunft wird abgelehnt
  await p.click("#fLateOpen"); await p.fill("[name=time]", "23:50"); await p.click("#fLateGo"); await p.waitForTimeout(300); assert.equal((await meals()).length, 0); await p.click("#fLateX");
  // Gestern Abend nachtragen
  await p.click("#fLateOpen"); await p.click("[data-ago=y]"); await p.fill("[name=time]", "19:30"); assert.equal(await go(), "Abendessen gestern um 19:30 speichern"); await mass(); await p.fill("[name=note]", "Salat"); await save();
  let m = await meals(); assert.equal(m.length, 1); assert.match(m[0].ts, /T19:30/); assert.notEqual(m[0].ts.slice(0, 10), day0); assert.equal(m[0].note, "Salat"); assert.equal(m[0].meta.kind, "abend");
  assert.match(await card.textContent(), /Gestern\s*Abendessen · 19:30/);
  // Ändern: Uhrzeit, Art, Notiz; Nährwerte bleiben
  await p.evaluate((d) => FIT.addEntries([{ type: "meal", ts: d + "T08:00:00+01:00", v1: 1, note: "Müsli", source: "recipe", meta: { kind: "frueh", kcal: 420, items: [{ n: "Hafer" }] } }]).then(() => FIT.render()), day0);
  await p.waitForSelector("[data-fedit]:has-text('Müsli')"); await p.waitForTimeout(300); await mass(); await shot("liste");
  await p.click("[data-fedit]:has-text('Müsli')"); assert.equal(await val("note"), "Müsli"); assert.equal(await p.isVisible("#fQuick"), false); await shot("aendern");
  await p.fill("[name=time]", "07:20"); await p.click("[data-lk=snack]"); await p.fill("[name=note]", "Müsli mit Obst"); await save();
  await p.reload({ waitUntil: "networkidle" }); await p.waitForSelector("#fLateOpen");
  m = (await meals()).find((x) => x.source === "recipe"); assert.match(m.ts, /T07:20/); assert.equal(m.note, "Müsli mit Obst"); assert.deepEqual(m.meta, { kind: "snack", kcal: 420, items: [{ n: "Hafer" }] }); assert.equal((await meals()).length, 2);
  // Der Server ändert nur Mahlzeiten und nur gültige Angaben
  const srv = (x) => p.evaluate((x) => fetch("api/?r=meal_update", { method: "POST", headers: { "Content-Type": "application/json", "X-Fit": "1" }, body: JSON.stringify(x) }).then((r) => r.status), x);
  const w = await p.evaluate((d) => FIT.addEntries([{ type: "weight", ts: d + "T07:00:00+01:00", v1: 80 }]).then(() => FIT.state.entries.find((e) => e.type === "weight").id), day0), id = await p.evaluate(() => FIT.state.entries.find((e) => e.type === "meal").id);
  assert.equal(await srv({ id: w, ts: day0, kind: "snack" }), 404); assert.ok(await srv({ id, ts: day0, kind: "xx" }) >= 400); assert.ok(await srv({ id, ts: "quatsch", kind: "snack" }) >= 400);
  // Löschen und der schnelle Weg gehen weiter
  await p.locator("[data-fdel]").first().click(); await p.waitForTimeout(700); assert.equal((await meals()).length, 1);
  await p.click("[data-meal=mittag]"); await p.waitForTimeout(900); assert.equal((await meals()).length, 2);
  assert.deepEqual(errs, []); await b.close(); console.log("Mahlzeit nachtragen: alles in Ordnung");
})().catch((e) => { console.error(e); process.exit(1); });
