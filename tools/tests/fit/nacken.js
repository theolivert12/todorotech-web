/* Prüft „Nacken und Haltung“ im Browser gegen einen lokalen Server mit leerem Datenordner.
   FIT_DATA_DIR=$(mktemp -d) php -S 127.0.0.1:8098 -t public &   danach: FIT_DATA_DIR=<derselbe> node tools/tests/fit/nacken.js [Bilderordner] */
const { chromium } = require("playwright"), { execFileSync } = require("child_process"), assert = require("assert");
const U = process.env.FIT_URL || "http://127.0.0.1:8098/fit/", D = process.env.FIT_DATA_DIR, OUT = process.argv[2], PW = "testtesttest1";
(async () => {
  await fetch(U + "api/?r=status");
  execFileSync("php", ["-r", `$h=password_hash('${PW}',PASSWORD_DEFAULT);$a=new PDO('sqlite:'.$argv[1].'/accounts.sqlite');$s=$a->prepare("INSERT OR REPLACE INTO accounts(id,name,pw_hash,admin,created) VALUES(?,?,?,?,'2026-01-01')");$s->execute([1,'haupt',$h,1]);$s->execute([2,'gast',$h,0]);`, D]);
  const b = await chromium.launch(), errs = [];
  const open = async (name) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", serviceWorkers: "block", deviceScaleFactor: 2 }), p = await c.newPage();
    p.on("pageerror", (e) => errs.push(name + ": " + e.message)); await p.goto(U, { waitUntil: "networkidle" });
    const st = await p.evaluate(([n, pw]) => fetch("api/?r=login", { method: "POST", headers: { "Content-Type": "application/json", "X-Fit": "1" }, body: JSON.stringify({ name: n, password: pw }) }).then((r) => r.status), [name, PW]);
    assert.equal(st, 200, "Anmeldung " + name); await p.reload(); await p.waitForSelector(".todo"); return p;
  };
  const go = async (p, h, sel) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForSelector(sel); await p.waitForTimeout(400); };
  const shot = (p, n) => OUT && p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
  const NECK = '[data-daily="neck"]', inTodo = (p) => p.locator('.todo a[href="#haltung/neck"]').count();

  // Gast: aus, lässt sich einschalten
  const g = await open("gast"); assert.equal(await inTodo(g), 0, "Gast darf nichts ungefragt bekommen");
  await go(g, "#haltung", NECK); assert.equal(await g.isChecked(NECK), false);
  await g.click(NECK); await g.waitForTimeout(500); await go(g, "#heute", ".todo"); assert.equal(await inTodo(g), 1, "Gast schaltet ein");

  // Hauptkonto: voreingestellt, abschaltbar, übersteht das Speichern der Büro-Erinnerung
  const p = await open("haupt"); assert.equal(await inTodo(p), 1); await shot(p, "heute");
  await go(p, "#haltung", NECK); assert.equal(await p.isChecked(NECK), true); await shot(p, "haltung");
  await p.click(NECK); await p.waitForTimeout(400); await p.evaluate(() => { document.querySelector("#pCfg").open = true; }); await p.click("#pSave"); await p.waitForTimeout(500);
  await go(p, "#heute", ".todo"); assert.equal(await inTodo(p), 0, "abgeschaltet bleibt aus");
  await go(p, "#haltung", NECK); await p.click(NECK); await p.waitForTimeout(400);

  // weitere Routinen: zunächst aus, einzeln an und aus; „Gemacht“ aus der Erinnerung erledigt die Routine nicht
  const K = ["reset", "hips", "upright", "back"], box = (k) => `[data-daily="${k}"]`, open1 = (k) => p.locator(`.todo a:not(.ok)[href="#haltung/${k}"]`).count();
  for (const k of K) { assert.equal(await p.isChecked(box(k)), false, k); await p.click(box(k)); await p.waitForTimeout(250); }
  await shot(p, "haken");
  await p.evaluate(() => FIT.addEntries([{ type: "mobility", ts: FIT.isoLocal(), v1: 1, source: "notification", meta: { routine: "reset" } }]));
  await p.reload(); await p.waitForSelector(".pdaily, .todo"); await go(p, "#heute", ".todo");
  await p.evaluate(() => { FIT.state.showAllTodo = true; FIT.render(); }); await p.waitForTimeout(800); await shot(p, "heute-alle");
  for (const k of ["neck", ...K]) assert.equal(await open1(k), 1, k + " auf Heute");
  await go(p, "#haltung", NECK);
  for (const k of K) { assert.equal(await p.isChecked(box(k)), true, k); await p.click(box(k)); await p.waitForTimeout(250); }
  await go(p, "#heute", ".todo"); for (const k of K) assert.equal(await open1(k), 0, k); assert.equal(await inTodo(p), 1);

  // Ablauf mit vorgespulter Uhr
  await p.clock.install(); await go2("#haltung/neck"); async function go2(h) { await p.evaluate((x) => { location.hash = x; }, h); await p.clock.runFor(1500); await p.waitForSelector("#ppGo"); }
  await shot(p, "start"); await p.click("#ppGo");
  const seen = new Set(), parts = new Set(); let max = {}, shots = {};
  for (let t = 0; t < 700 && await p.locator("#ppGo").count(); t++) {
    await p.clock.runFor(1000); if (!(await p.locator("#ppGo").count())) break;
    const s = await p.evaluate(() => document.querySelector("#ppName") && ({ n: document.querySelector("#ppName").textContent, h: document.querySelector("#ppPace").hidden, t: document.querySelector("#ppPace").textContent, r: +(document.querySelector("#ppPace").textContent.match(/(\d+) von/) || [])[1] }));
    if (!s) break; if (s.h) continue; seen.add(s.n); max[s.n] = Math.max(max[s.n] || 0, s.r); const m = s.t.match(/Hand an[^A-Z]*(Stirn|Hinterkopf|Seite)?/); if (m) parts.add(s.t.split(/Halten|Lösen/)[0]);
    if (!shots[s.n]) { shots[s.n] = 1; await shot(p, "u" + seen.size); }
  }
  assert.equal(seen.size, 6); assert.equal(parts.size, 4); console.log(max);
  assert.deepEqual(Object.values(max), [10, 10, 15, 10, 5, 10]);
  await p.waitForSelector(".pdone"); await p.clock.runFor(1000);
  const e = await p.evaluate(() => FIT.state.entries.filter((x) => x.type === "mobility" && x.source !== "notification").map((x) => [x.v1, x.meta.routine])); console.log(e);
  assert.equal(e.length, 1); assert.equal(e[0][1], "neck"); assert(e[0][0] >= 8 && e[0][0] <= 10);
  await p.evaluate(() => { FIT.state.showDone = true; location.hash = "#heute"; }); await p.clock.runFor(1500);
  await p.waitForSelector('.todo a.ok[href="#haltung/neck"]', { timeout: 8000 });
  // alte Routine läuft weiter, ohne Takt
  await p.evaluate(() => { location.hash = "#haltung/reset"; }); await p.clock.runFor(1500); await p.click("#ppGo"); await p.clock.runFor(2000);
  assert.equal(await p.evaluate(() => document.querySelector("#ppPace").hidden), true); assert.equal(await p.locator("#ppTime").textContent(), "28");
  await p.evaluate(() => { document.documentElement.dataset.theme = "light"; location.hash = "#haltung"; }); await p.clock.runFor(1500); await shot(p, "hell");
  assert.deepEqual(errs, []); await b.close(); console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
