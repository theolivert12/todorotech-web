/* Prüft die Knöpfe auf allen Seiten (schmal und normal): nichts abgeschnitten, hoch genug, in .btns keine Lücken, Hauptaktion zuerst.
   FIT_DATA_DIR=$(mktemp -d) php -S 127.0.0.1:8098 -t public &   danach: FIT_DATA_DIR=<derselbe> node tools/tests/fit/knoepfe.js [Bilderordner] */
const { chromium } = require("playwright"), { execFileSync } = require("child_process"), assert = require("assert");
const U = process.env.FIT_URL || "http://127.0.0.1:8098/fit/", D = process.env.FIT_DATA_DIR, OUT = process.argv[2], PW = "testtesttest1";
const SEITEN = ["heute", "erfassen", "ziele", "verlauf", "einstellungen", "geraete", "benachrichtigungen", "freunde", "ansporn", "atem", "ernaehrung", "essen", "fasten", "haltung", "haltung/reset", "lauf", "supps", "verletzung", "w", "wettbewerbe", "q/push", "q/mood", "q/bp"];
(async () => {
  await fetch(U + "api/?r=status");
  execFileSync("php", ["-r", `$h=password_hash('${PW}',PASSWORD_DEFAULT);$a=new PDO('sqlite:'.$argv[1].'/accounts.sqlite');$s=$a->prepare("INSERT OR REPLACE INTO accounts(id,name,pw_hash,admin,created) VALUES(?,?,?,?,'2026-01-01')");$s->execute([1,'haupt',$h,1]);`, D]);
  const b = await chromium.launch(), errs = [], c = await b.newContext({ viewport: { width: 360, height: 800 }, locale: "de-DE", serviceWorkers: "block" });
  await c.addInitScript(() => { navigator.share = async () => {}; });
  const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(U, { waitUntil: "networkidle" });
  await p.evaluate((pw) => fetch("api/?r=login", { method: "POST", headers: { "Content-Type": "application/json", "X-Fit": "1" }, body: JSON.stringify({ name: "haupt", password: pw }) }), PW);
  await p.reload(); await p.waitForSelector(".kgrid");
  const ev = await p.evaluate(async () => { const y = new Date().getFullYear(), r = []; for (const metric of ["pushups", "plank", "back", "steps"]) r.push((await FIT.api("event_create", { title: metric, metric, mode: metric === "plank" ? "day" : "sum", start: `${y}-01-01`, end: `${y}-12-31`, goal: metric === "back" ? 100 : null, notify: false })).id); return r; });
  for (const s of [...SEITEN, ...ev.map((i) => "wettbewerbe/" + i)]) {
    await p.evaluate((h) => { location.hash = "#" + h; }, s); await p.waitForTimeout(500); await p.evaluate(() => document.querySelectorAll("main details").forEach((d) => { d.open = true; }));
    for (const w of [360, 412]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(150);
      const m = await p.evaluate(() => { const o = [], r = (e) => e.getBoundingClientRect(), da = (e) => e.getClientRects().length;
        if (document.documentElement.scrollWidth > innerWidth) o.push("Seite zu breit");
        for (const e of document.querySelectorAll("main .btn")) if (da(e)) { if (e.scrollWidth > e.clientWidth + 1 || r(e).right > innerWidth - 4) o.push("abgeschnitten: " + e.textContent); if (r(e).height < 43.5) o.push("zu niedrig: " + e.textContent); }
        for (const g of document.querySelectorAll("main .btns:not(.card-head *)")) { const k = [...g.children].filter(da); if (!k.length) continue;
          for (const y of new Set(k.map((e) => r(e).top))) { const z = k.filter((e) => r(e).top === y); if (Math.abs(r(z.at(-1)).right - r(g).right) > 2) o.push("Lücke rechts: " + z.at(-1).textContent); if (Math.max(...z.map((e) => r(e).width)) - Math.min(...z.map((e) => r(e).width)) > 2) o.push("ungleich breit: " + z.map((e) => e.textContent)); }
          if (k[0].matches(".ghost") && k.some((e) => e.matches(".btn:not(.ghost)"))) o.push("Hauptaktion nicht zuerst: " + g.textContent); }
        return o; });
      assert.deepEqual(m, [], `${s} bei ${w}: ${m.join(" | ")}`); }
    if (OUT) await p.screenshot({ path: `${OUT}/${s.replace("/", "_")}.png`, fullPage: true });
  }
  assert.deepEqual(errs, []); await b.close(); console.log("ok");
})().catch((e) => { console.error(e); process.exit(1); });
