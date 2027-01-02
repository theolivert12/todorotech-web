/* Prüft die Kachel-Startseite („Heute“): Knöpfe, Links, Verletzungspause, ohne Check-in, leeres Konto, schmale Handys.
   FIT_DATA_DIR=$(mktemp -d) php -S 127.0.0.1:8098 -t public &   danach: FIT_DATA_DIR=<derselbe> node tools/tests/fit/startseite.js [Bilderordner] */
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
  const home = async () => { await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); location.hash === "#heute" ? FIT.render() : (location.hash = "#heute"); }); await p.waitForTimeout(700); await p.waitForSelector("[data-hook=heute-hero] > *"); };
  const shot = (n) => OUT && p.screenshot({ path: `${OUT}/${n}.png` });
  const kraft = () => p.textContent(".hs-push b");

  // Leeres Konto: alles da, nichts läuft über den Rand, Antippbares ist groß genug
  const mass = async (w) => { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(200);
    const m = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll(".hello h1, .ktile b, .ktile .l, .todo-i b, .kpush > *")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent).concat([...document.querySelectorAll(".ktile b")].filter((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right > e.closest(".ktile").getBoundingClientRect().right - 3; }).map((e) => e.textContent)),
      low: [...document.querySelectorAll(".ktile, .kact button, .todo-i, .todo-more, .rb-teaser a, .an-card .an-r")].filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.textContent),
      raus: [...document.querySelectorAll(".kact .btn, .ktile, .todo-i")].filter((e) => e.getBoundingClientRect().right > innerWidth - 8).length }));
    assert.deepEqual(m, { over: 0, cut: [], low: [], raus: 0 }, `Breite ${w}: ${JSON.stringify(m)}`); };
  assert.equal(await p.locator(".ktile").count(), 11); await mass(360); await mass(412); await shot("leer");

  // Keine Kopfzeile auf „Heute“; der Streifen hinter der Statusleiste bleibt beim Scrollen stehen. Logo nur in den Einstellungen.
  assert.equal(await p.locator(".top .ttl, .top .wm").count(), 0); assert.ok(await p.evaluate(() => document.querySelector(".hello, .rb-teaser").getBoundingClientRect().top) < 20);
  assert.deepEqual(await p.evaluate(() => { document.documentElement.style.setProperty("--safe-t", "40px"); scrollTo(0, 300); const r = document.querySelector(".top").getBoundingClientRect(); document.documentElement.style.removeProperty("--safe-t"); scrollTo(0, 0); return [r.top, r.height]; }), [0, 40]);
  for (const [h, t] of [["#verlauf", "Verlauf"], ["#ziele", "Ziele"], ["#einstellungen", "Einstellungen"]]) { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(600); assert.ok((await p.textContent(".top .ttl")).length > 2, t); assert.equal(await p.locator("#app .wm").count(), h === "#einstellungen" ? 1 : 0, t); }
  await p.locator(".about").scrollIntoViewIfNeeded(); await shot("logo"); await home();

  // Schnell-Knöpfe, Zähler
  await p.click('[data-push="20"]'); await p.waitForTimeout(900); assert.match(await kraft(), /^20 \//);
  await p.click("[data-count]"); await p.waitForSelector(".counter"); await p.goBack(); await p.waitForTimeout(500); await home();

  // Supplement abhaken, erledigte ein- und ausblenden, weitere offene zeigen
  await p.click("[data-supp]:not(.ok)"); await p.waitForTimeout(900); assert.match(await p.textContent("[data-showdone]"), /1 erledigt/);
  await p.click("[data-showdone]"); await p.waitForTimeout(700); assert.equal(await p.locator(".todo-i.ok").count(), 1);
  await p.click("[data-supp].ok"); await p.waitForTimeout(900); assert.equal(await p.locator(".todo-i.ok").count(), 0, "Haken wieder weg");
  if (await p.locator("[data-showall]").count()) { const n = await p.locator(".todo-i").count(); await p.click("[data-showall]"); await p.waitForTimeout(700); assert.ok(await p.locator(".todo-i").count() > n); }

  // Jede Kachel führt zur passenden Seite
  for (const h of ["#d/push", "#d/move", "#d/run", "#d/weight", "#d/rhr", "#d/hrv", "#d/bp", "#d/sleep", "#d/steps", "#einstellungen/c-checkin"]) { await home(); await p.click(`.kgrid [href="${h}"]`); await p.waitForTimeout(350); assert.ok((await p.evaluate(() => location.hash)).startsWith(h.split("/")[0]), h); assert.equal(await p.locator(".kgrid").count(), 0, h); }
  await home(); await p.click(".kform"); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => FIT.state.aview), "tagesform");

  // Große Werte passen auch auf schmale Handys; Tagesziel geschafft
  await p.evaluate(() => FIT.addEntries([{ type: "weight", v1: 104.8 }, { type: "bp", v1: 148, v2: 102 }, { type: "steps", v1: 23456 }, { type: "pushups", v1: 120 }, { type: "sleep", v1: 10.5 }, { type: "hr", v1: 112, meta: { context: "ruhe", rmssd: 118 } }, { type: "activity", v1: 42.2, v2: 230, note: "Lauf" }].map((e) => ({ ts: FIT.isoLocal(), ...e }))));
  await home(); assert.match(await p.textContent(".kpush"), /geschafft/); await mass(360); await shot("schmal"); await mass(412);

  // Verletzungspause ersetzt die Knöpfe
  await p.evaluate(() => { FIT._ib = FIT.injuryBlock; FIT.injuryBlock = (k) => (k === "pushups" ? { label: "Test" } : null); }); await home();
  assert.equal(await p.locator("[data-push], [data-count]").count(), 0); assert.equal(await p.getAttribute(".kpush", "href"), "#verletzung"); assert.equal(await kraft(), "Pause"); await shot("pause");
  await p.evaluate(() => { FIT.injuryBlock = FIT._ib; });

  // Ohne Check-in bleibt keine Lücke im Raster
  await p.evaluate(() => { location.hash = "#einstellungen/c-checkin"; }); await p.waitForSelector("#ciForm"); await p.evaluate(() => { document.querySelector("#c-checkin").open = true; });
  for (const x of await p.locator("#ciForm input").all()) await x.setChecked(false); await p.click("#ciForm .btn:not(.ghost)"); await p.waitForTimeout(500); await home();
  assert.equal(await p.locator(".hs-check").count(), 0); assert.ok(await p.evaluate(() => { const g = document.querySelector(".kgrid").getBoundingClientRect(), l = document.querySelector(".ktile:last-child").getBoundingClientRect(); return Math.abs(g.right - l.right) < 2; })); await shot("ohne-checkin");

  // Einstellungen → Startseite anpassen: jeder Haken wirkt einzeln, bleibt nach dem Neuladen, „Alles zeigen“ stellt alles her
  const SEL = { form: ".kform", push: ".hs-push", move: ".hs-move", run: '.ktile[href="#d/run"]', weight: '.ktile[href="#d/weight"]', rhr: '.ktile[href="#d/rhr"]', hrv: '.ktile[href="#d/hrv"]', bp: '.ktile[href="#d/bp"]', sleep: '.ktile[href="#d/sleep"]', steps: '.ktile[href="#d/steps"]',
    quick: ".kpush", rings: ".week-rings", todo: ".ktodo", ansporn: ".an-card", moved: ".mvc", level: ".lvl", quote: ".quote", fast: ".fmini", posture: '.nnext[href^="#haltung"]' };
  await p.evaluate(async () => { await FIT.kvSet("checkin", {}); await FIT.addEntries([{ type: "meal", ts: FIT.isoLocal(), v1: 1, meta: { kind: "mittag" } }, { type: "mobility", ts: FIT.isoLocal(), v1: 5, meta: { routine: "reset" } }]); });
  const setze = async (aus) => { await p.evaluate(() => { location.hash = "#einstellungen/c-home"; }); await p.waitForSelector("#homeForm", { state: "attached" }); await p.waitForTimeout(500); await p.evaluate(() => { document.querySelector("#c-home").open = true; });
    if (!aus) await p.click("#homeDef"); else { for (const x of await p.locator("#homeForm input").all()) await x.setChecked(!aus.includes(await x.getAttribute("name"))); await p.click("#homeForm .btn:not(.ghost)"); } await p.waitForTimeout(500); };
  const sicht = () => p.evaluate((S) => Object.keys(S).filter((k) => { const e = document.querySelector(S[k]); return e && e.getClientRects().length; }), SEL);
  await home(); assert.deepEqual(await sicht(), Object.keys(SEL), "anfangs alles sichtbar");
  for (const k of Object.keys(SEL)) { await setze([k]); await home(); assert.deepEqual(await sicht(), Object.keys(SEL).filter((x) => x !== k), "nur ausgeblendet: " + k);
    const luecke = await p.evaluate(() => { const g = document.querySelector(".kgrid").getBoundingClientRect(), l = document.querySelector(".ktile:last-child").getBoundingClientRect(); return Math.abs(g.right - l.right); }); assert.ok(luecke < 2, "Lücke bei " + k); }
  await setze(["check"]); await home(); assert.equal(await p.locator(".hs-check").count(), 0); assert.equal((await p.evaluate(() => FIT.checksToday()))[1] > 0, true, "Check-in zählt weiter");
  await setze(["quick"]); await home(); assert.ok(await p.evaluate(() => { FIT.state.showDone = true; FIT.render(); return true; })); await p.waitForTimeout(700); assert.equal(await p.locator('.todo-i[href="#q/push"]').count(), 1, "Liegestütze stehen dann in der Liste");
  await setze(["run", "hrv", "bp", "moved", "quote", "level"]); await p.reload(); await p.waitForSelector("#homeForm", { state: "attached" }); assert.match(await p.textContent("#c-home summary"), /18 von 24 sichtbar/); await p.evaluate(() => { document.querySelector("#c-home").open = true; }); await p.waitForTimeout(400); await p.locator("#c-home").scrollIntoViewIfNeeded(); await shot("einstellung-startseite");
  await home(); assert.equal((await sicht()).length, 13); await shot("angepasst");
  await setze(await p.evaluate(() => ["form", "push", "move", "check", "run", "weight", "rhr", "hrv", "bp", "sleep", "steps", "quick", "rings", "todo", "ansporn", "moved", "level", "events", "plan", "fast", "meal", "posture", "nacht", "quote"])); await home(); assert.deepEqual(await sicht(), []); assert.equal(await p.locator('main a[href="#einstellungen/c-home"]').count(), 1);
  await setze(null); await home(); assert.deepEqual(await sicht(), Object.keys(SEL), "Alles zeigen"); await mass(360); await mass(412); await shot("voll");
  assert.deepEqual(errs, []); await b.close(); console.log("ok");
})().catch((e) => { console.error(e); process.exit(1); });
