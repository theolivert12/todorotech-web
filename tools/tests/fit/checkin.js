/* Prüft die einstellbaren Check-ins gegen einen lokalen Server mit leerem Datenordner.
   FIT_DATA_DIR=$(mktemp -d) php -S 127.0.0.1:8098 -t public &   danach: FIT_DATA_DIR=<derselbe> node tools/tests/fit/checkin.js [Bilderordner] */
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
  const shot = (p, n) => OUT && p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
  const heute = async (p) => {
    await p.evaluate(() => { FIT.state.showAllTodo = true; FIT.state.showDone = true; if (location.hash === "#heute") FIT.render(); else location.hash = "#heute"; });
    await p.waitForTimeout(900); await p.waitForSelector(".todo");
    return p.evaluate(() => ({ ring: document.querySelector(".hs-check b")?.textContent ?? null, bars: document.querySelectorAll(".kgrid [class*=\"hs-\"]").length,
      circles: document.querySelector(".week-rings .today svg").querySelectorAll("circle:not(.ring-arc)").length, api: FIT.checksToday(),
      todo: [...document.querySelectorAll(".todo-i b")].map((x) => x.textContent), ok: [...document.querySelectorAll(".todo-i.ok b")].map((x) => x.textContent) }));
  };
  const karte = async (p) => { await p.evaluate(() => { location.hash = "#einstellungen/c-checkin"; }); await p.waitForSelector("#ciForm"); await p.evaluate(() => { document.querySelector("#c-checkin").open = true; }); };
  const setze = async (p, keys) => { await karte(p); for (const x of await p.locator("#ciForm input").all()) await x.setChecked(keys.includes(await x.getAttribute("name"))); await p.click("#ciForm .btn:not(.ghost)"); await p.waitForTimeout(500); };
  const add = (p, L) => p.evaluate((L) => FIT.addEntries(L.map((e) => ({ ts: FIT.isoLocal(), ...e }))), L);

  // Ohne eigene Auswahl zählt alles wie bisher
  const p = await open("haupt"), g = await open("gast");
  let h = await heute(p); assert.equal(h.ring, "0 / 4"); assert.equal(h.circles, 3);
  for (const t of ["Gewicht eintragen", "Morgenmessung", "Abend-Check-in"]) assert.ok(h.todo.includes(t), t);
  await add(p, [{ type: "weight", v1: 80 }, { type: "hr", v1: 60, meta: { context: "ruhe" } }, { type: "mood", v1: 1, meta: { breath: 120 } }]);
  h = await heute(p); assert.equal(h.ring, "2 / 4"); assert.ok(h.ok.includes("Morgenmessung")); await shot(p, "heute-standard");
  await karte(p); assert.deepEqual(await p.$$eval("#ciForm input:checked", (L) => L.map((x) => x.name)), ["weight", "morning", "supps", "mood"]); await shot(p, "einstellung");

  // Eigene Auswahl: Puls allein erfüllt „Blutdruck“ nicht, Atemübung zählt
  await setze(p, ["weight", "bp", "breath"]); h = await heute(p); assert.equal(h.ring, "2 / 3"); await shot(p, "heute-eigen");
  assert.ok(!h.todo.includes("Morgenmessung") && !h.todo.includes("Abend-Check-in")); assert.ok(h.todo.includes("Blutdruck") && h.ok.includes("Atemübung"));
  await add(p, [{ type: "bp", v1: 120, v2: 80 }]); h = await heute(p); assert.equal(h.ring, "3 / 3"); assert.deepEqual(h.api, [3, 3]);
  await p.reload(); await p.waitForSelector(".todo"); h = await heute(p); assert.equal(h.ring, "3 / 3", "bleibt nach Neuladen");

  // Jeder zusätzliche Punkt wird von einem passenden Eintrag erfüllt
  await setze(p, ["sleep", "meal", "mobility", "workout"]); h = await heute(p); assert.equal(h.ring, "0 / 4");
  let n = 0; for (const e of [{ type: "sleep", v1: 7 }, { type: "meal", v1: 1, meta: { kind: "mittag" } }, { type: "mobility", v1: 5, meta: { routine: "neck" } }, { type: "pushups", v1: 10 }]) { await add(p, [e]); assert.equal((await heute(p)).ring, `${++n} / 4`, e.type); }

  // Nur Supplements; ganz ohne; zurück auf Standard
  await setze(p, ["supps"]); assert.equal((await heute(p)).ring, "0 / 1");
  await setze(p, []); h = await heute(p); assert.equal(h.ring, null); assert.equal(h.bars, 2); assert.equal(h.circles, 2); await shot(p, "heute-ohne");
  await karte(p); assert.match(await p.textContent("#c-checkin summary"), /ausgeschaltet/); await p.click("#ciDef"); await p.waitForTimeout(500);
  assert.equal((await heute(p)).ring, "2 / 4");

  // Tagesziele speichern lässt die Auswahl stehen; andere Konten bleiben unberührt
  await setze(p, ["weight"]); await p.evaluate(() => { document.querySelector("#c-coach").open = true; }); await p.click("#dgForm .btn"); await p.waitForTimeout(500);
  assert.equal((await heute(p)).ring, "1 / 1"); assert.equal((await heute(g)).ring, "0 / 4");

  // Teilen-Bild zählt dasselbe wie die Startseite
  const texte = await p.evaluate(async () => {
    const T = [], o = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { T.push(String(t)); return o.call(this, t, ...a); };
    await FIT.share.day(); return T;
  });
  assert.equal(texte[texte.indexOf("CHECK-IN") + 1], "1/1");
  assert.deepEqual(errs, []); await b.close(); console.log("ok");
})().catch((e) => { console.error(e); process.exit(1); });
