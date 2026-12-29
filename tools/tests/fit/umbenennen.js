/* Prüft das Umbenennen von Wettbewerben gegen einen lokalen Server mit leerem Datenordner.
   FIT_DATA_DIR=$(mktemp -d) php -S 127.0.0.1:8098 -t public &   danach: FIT_DATA_DIR=<derselbe> node tools/tests/fit/umbenennen.js [Bilderordner] */
const { chromium } = require("playwright"), { execFileSync } = require("child_process"), assert = require("assert");
const U = process.env.FIT_URL || "http://127.0.0.1:8098/fit/", D = process.env.FIT_DATA_DIR, OUT = process.argv[2], PW = "testtesttest1";
(async () => {
  await fetch(U + "api/?r=status");
  execFileSync("php", ["-r", `$h=password_hash('${PW}',PASSWORD_DEFAULT);$a=new PDO('sqlite:'.$argv[1].'/accounts.sqlite');$s=$a->prepare("INSERT OR REPLACE INTO accounts(id,name,pw_hash,admin,created) VALUES(?,?,?,?,'2026-01-01')");$s->execute([1,'haupt',$h,1]);$s->execute([2,'gast',$h,0]);`, D]);
  const b = await chromium.launch(), errs = [];
  const post = (p, r, body) => p.evaluate(([r, body]) => fetch("api/?r=" + r, { method: "POST", headers: { "Content-Type": "application/json", "X-Fit": "1" }, body: JSON.stringify(body) }).then(async (x) => ({ s: x.status, j: await x.json() })), [r, body]);
  const ev = (p, id) => p.evaluate((i) => FIT.api("event&id=" + i), id);
  const open = async (name) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", serviceWorkers: "block", deviceScaleFactor: 2 }), p = await c.newPage();
    p.on("pageerror", (e) => errs.push(name + ": " + e.message)); await p.goto(U, { waitUntil: "networkidle" });
    assert.equal((await post(p, "login", { name, password: PW })).s, 200, "Anmeldung " + name); await p.reload(); await p.waitForSelector(".todo"); return p;
  };
  const show = async (p, id) => { await p.evaluate((i) => { location.hash = "#wettbewerbe/" + i; }, id); await p.waitForSelector(".ev-hero"); };
  const p = await open("haupt"), g = await open("gast"), y = new Date().getFullYear() + 1;
  const mk = async (q, title) => (await post(q, "event_create", { title, metric: "pushups", mode: "sum", start: `${y}-01-01`, end: `${y}-12-31`, notify: false })).j.id;
  const id = await mk(p, "27 Test-Challenge"), other = await mk(p, "Bleibt gleich"), gid = await mk(g, "Vom Gast");
  assert.equal((await post(g, "event_join", { id })).s, 200); const before = await ev(p, id);

  // Ersteller: über die Oberfläche
  await show(p, id); assert.equal(await p.isVisible("#evRenForm"), false); await p.click("#evRen"); assert.equal(await p.inputValue("#evRenForm input"), "27 Test-Challenge");
  if (OUT) await p.screenshot({ path: `${OUT}/umbenennen.png`, fullPage: true });
  await p.fill("#evRenForm input", '2027 "Test" <b>Challenge</b>'); await p.click("#evRenForm button"); await p.waitForFunction(() => document.querySelector(".ev-hero h2")?.textContent.startsWith("2027"));
  assert.equal(await p.textContent(".ev-hero h2"), '2027 "Test" <b>Challenge</b>'); await p.click("#evRen"); assert.equal(await p.inputValue("#evRenForm input"), '2027 "Test" <b>Challenge</b>');
  // sonst bleibt alles gleich
  const after = await ev(p, id); assert.deepEqual({ ...after, title: 0 }, { ...before, title: 0 }); assert.equal(after.board.length, 2); assert.equal((await ev(p, other)).title, "Bleibt gleich");
  await p.evaluate(() => { location.hash = "#wettbewerbe"; }); await p.waitForSelector(".ev-card"); assert.ok((await p.textContent("body")).includes('2027 "Test"'));

  // Andere: kein Knopf, Server lehnt ab; Admin darf auch fremde; leere und fehlende abgelehnt, lange gekürzt
  await show(g, id); assert.equal(await g.locator("#evRen").count(), 0); assert.equal((await post(g, "event_rename", { id, title: "x" })).s, 403);
  assert.equal((await post(p, "event_rename", { id: gid, title: "Vom Admin" })).s, 200); assert.equal((await ev(g, gid)).title, "Vom Admin");
  assert.equal((await post(p, "event_rename", { id, title: "   " })).s, 400); assert.equal((await post(p, "event_rename", { id: 9999, title: "x" })).s, 404);
  assert.equal((await post(p, "event_rename", { id: other, title: "ü".repeat(80) })).j.title.length, 60); assert.equal((await ev(p, id)).title, after.title);
  assert.deepEqual(errs, []); await b.close(); console.log("ok");
})().catch((e) => { console.error(e); process.exit(1); });
