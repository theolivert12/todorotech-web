/* Prüft Kilometer zu Fuß: Alltag (Handy/Google Fit) + Training (Strava), ohne den Lauf doppelt zu zählen.
   FIT_DATA_DIR=$(mktemp -d) php -S 127.0.0.1:8098 -t public &   danach: FIT_DATA_DIR=<derselbe> node tools/tests/fit/kilometer.js [Bilderordner] */
const { chromium } = require("playwright"), { execFileSync } = require("child_process"), assert = require("assert");
const U = process.env.FIT_URL || "http://127.0.0.1:8098/fit/", D = process.env.FIT_DATA_DIR, OUT = process.argv[2], PW = "testtesttest1";
(async () => {
  await fetch(U + "api/?r=status");
  execFileSync("php", ["-r", `$h=password_hash('${PW}',PASSWORD_DEFAULT);$a=new PDO('sqlite:'.$argv[1].'/accounts.sqlite');$s=$a->prepare("INSERT OR REPLACE INTO accounts(id,name,pw_hash,admin,created) VALUES(?,?,?,?,'2026-01-01')");$s->execute([1,'haupt',$h,1]);`, D]);
  const b = await chromium.launch(), errs = [];
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, locale: "de-DE", serviceWorkers: "block", deviceScaleFactor: 2 }), p = await c.newPage();
  p.on("pageerror", (e) => errs.push(e.message)); await p.goto(U, { waitUntil: "networkidle" });
  await p.evaluate((pw) => fetch("api/?r=login", { method: "POST", headers: { "Content-Type": "application/json", "X-Fit": "1" }, body: JSON.stringify({ name: "haupt", password: pw }) }), PW);
  await p.reload(); await p.waitForSelector(".kgrid");
  const km = (L) => p.evaluate((l) => { const r = FIT.footKm(l); return [+r.run.toFixed(2), +r.daily.toFixed(2), r.est]; }, L);
  const st = (v1, distM) => ({ type: "steps", v1, meta: distM ? { distM } : null }), run = (v1, v2) => ({ type: "activity", v1, v2, meta: { sport: "Run" } }), act = (sport, v1) => ({ type: "activity", v1, v2: 60, meta: { sport } });
  assert.deepEqual(await km([]), [0, 0, false]);
  assert.deepEqual(await km([st(10000)]), [0, 7, true], "nur Schritte: geschätzt");
  assert.deepEqual(await km([st(10000, 7600)]), [0, 7.6, false], "echte Strecke geht vor");
  assert.deepEqual(await km([st(16000, 14300), run(10, 60)]), [10, 4.3, false], "Google Fit hat den Lauf mitgezählt");
  assert.deepEqual(await km([st(9900), run(10, 60)]), [10, 0, false], "Lauf allein ergibt keinen Alltag");
  assert.deepEqual(await km([st(14900), run(10, 60)]), [10, 3.5, true], "Laufschritte abgezogen");
  assert.deepEqual(await km([st(9000, 9600), run(10, 60)]), [10, 0, false], "Google Fit misst kürzer: nie negativ");
  assert.deepEqual(await km([run(5, 30)]), [5, 0, false], "ohne Handy");
  assert.deepEqual(await km([st(5000, 25000), act("Ride", 21)]), [0, 3.5, true], "Radstrecke zählt nicht");
  assert.deepEqual(await km([st(10000, 7000), act("Walk", 4)]), [0, 7, false], "aufgezeichnetes Gehen steckt schon drin");
  assert.deepEqual(await km([st(8000), st(8100, 5900)]), [0, 5.9, false], "zwei Quellen: nur eine zählt");

  await p.evaluate(() => FIT.kvSet("nutrition", { height: 190 })); assert.deepEqual(await km([st(10000)]), [0, 7.9, true], "Schrittlänge aus der Körpergröße"); await p.evaluate(() => FIT.kvSet("nutrition", {}));
  // Oberfläche: Kachel, Detailseite, Analyse; Ziele und Rekorde bleiben beim Training
  await p.evaluate(async () => { const d = FIT.today(), y = FIT.addDays(d, -7); await FIT.addEntries([
    { type: "steps", ts: d + "T12:00:00", v1: 16000, meta: { distM: 14300 } }, { type: "activity", ts: d + "T08:00:00", v1: 10, v2: 60, note: "Lauf", meta: { sport: "Run" } }, { type: "steps", ts: y + "T12:00:00", v1: 10000 }]); });
  const go = async (h) => { await p.evaluate((x) => { location.hash === x ? FIT.render() : (location.hash = x); }, h); await p.waitForTimeout(800); };
  await go("#heute"); assert.match(await p.textContent('.ktile[href="#d/run"]'), /14,3 km/); if (OUT) await p.screenshot({ path: OUT + "/heute.png" });
  await go("#d/run"); const t = await p.textContent("main"); assert.match(t, /21,3/); assert.match(t, /Training10(,0)? km/); assert.match(t, /Alltag11,3 km/); assert.match(t, /Ø Tempo6:00/); assert.match(t, /mit 70 cm pro Schritt/); if (OUT) await p.screenshot({ path: OUT + "/laufen.png", fullPage: true });
  await p.evaluate(() => { FIT.state.hist.series = "run"; FIT.state.aview = null; }); await go("#verlauf"); assert.match(await p.textContent("main"), /davon Training/); if (OUT) await p.screenshot({ path: OUT + "/analyse.png" });
  assert.equal(await p.evaluate(() => FIT.goalProgress({ metric: "run_km", start: FIT.addDays(FIT.today(), -30), end: FIT.addDays(FIT.today(), 30), target: 100 }).value), 10);
  assert.deepEqual(errs, []); await b.close(); console.log("ok");
})().catch((e) => { console.error(e); process.exit(1); });
