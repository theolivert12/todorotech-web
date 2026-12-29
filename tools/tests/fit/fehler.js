// Prüft die Fehler-E-Mails der Fitness-App mit eigenem Testserver und nachgestellten Fehlern. Es wird nichts wirklich verschickt.
// Aufruf: node tools/tests/fit/fehler.js   (braucht php, sqlite über python3 und playwright)
const fs = require("fs"), os = require("os"), path = require("path"), { spawn, execFileSync } = require("child_process");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fitfehler-")), data = tmp + "/data", mails = tmp + "/mails", root = path.join(__dirname, "../../../public");
fs.mkdirSync(data); fs.mkdirSync(mails);
fs.writeFileSync(tmp + "/sm.sh", `#!/bin/sh\n[ -f ${tmp}/kaputt ] && exit 1\ncat > ${mails}/$(date +%s%N)\n`, { mode: 0o755 });
const port = 8931, U = `http://127.0.0.1:${port}/fit/`, srv = spawn("php", ["-d", `sendmail_path=${tmp}/sm.sh`, "-S", `127.0.0.1:${port}`, "-t", root], { env: { ...process.env, FIT_DATA_DIR: data, PHP_CLI_SERVER_WORKERS: "4", https_proxy: "http://127.0.0.1:9", HTTPS_PROXY: "http://127.0.0.1:9" }, stdio: "ignore", detached: true });
const sql = (q, db = "fit") => execFileSync("python3", ["-c", "import sqlite3,sys;c=sqlite3.connect(sys.argv[1],timeout=9);r=c.execute(sys.argv[2]).fetchall();c.commit();print(r[0][0] if r else '')", `${data}/${db}.sqlite`, q]).toString().trim();
const lies = () => fs.readdirSync(mails).sort().map((f) => { const t = fs.readFileSync(`${mails}/${f}`, "utf8"), [k, b] = t.split(/\r?\n\r?\n/); return { to: /To: (.*)/.exec(k)[1].trim(), s: Buffer.from(/=\?UTF-8\?B\?(.*?)\?=/.exec(k)[1], "base64").toString(), t: Buffer.from(b, "base64").toString() }; });
let bad = 0; const ok = (n, c, x = "") => { console.log(c ? "ok  " : "FEHLT", n, c ? "" : x); if (!c) bad++; };
const zettel = (fn) => { const p = data + "/fehler.json", d = JSON.parse(fs.readFileSync(p)); fn(d); fs.writeFileSync(p, JSON.stringify(d)); };
let ck = ""; const api = async (r, b, h = {}) => { const x = await fetch(U + "api/?r=" + r, { method: b ? "POST" : "GET", headers: { "X-Fit": "1", cookie: ck, "Content-Type": "application/json", ...h }, body: b && JSON.stringify(b) }); const c = x.headers.get("set-cookie"); if (c && h.cookie === undefined) ck = c.split(";")[0]; return { st: x.status, j: await x.json().catch(() => null) }; };
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await warte(700); await api("status");
  const hash = execFileSync("php", ["-r", "echo password_hash('nur-ein-test-123', PASSWORD_DEFAULT);"]).toString();
  for (const [i, n] of [[1, "test"], [2, "zwei"]]) sql(`INSERT INTO accounts(id,name,pw_hash,admin,created) VALUES(${i},'${n}','${hash}',${i === 1 ? 1 : 0},'2026-01-01')`, "accounts");
  ok("Anmeldung", (await api("login", { name: "test", password: "nur-ein-test-123" })).st === 200);
  await api("status"); const key = new URL((await api("cron_info")).j.url).searchParams.get("key"), cron = () => api("cron&key=" + key);
  let r = await cron(); let m = lies();
  ok("Zeitplan läuft, nur die einmalige Bestätigung kommt", r.st === 200 && m.length === 1 && /eingeschaltet/.test(m[0].s) && m[0].to === "info@todorotech.de", JSON.stringify([r, m]));
  await cron(); ok("Zweiter Lauf: keine weitere E-Mail", lies().length === 1);
  ok("Falscher Schlüssel und falsche Eingabe lösen nichts aus", (await api("cron&key=x")).st === 403 && (await api("entries", { type: "weight", ts: "2026-12-01", v1: 920 })).st === 400 && lies().length === 1);
  // Strava antwortet nicht
  sql(`INSERT INTO settings VALUES('strava_token','{"access_token":"GEHEIM","refresh_token":"GEHEIM","expires_at":1}')`);
  r = await cron(); ok("Strava-Ausfall bricht den Lauf nicht ab, zweites Konto kommt dran", r.st === 200 && r.j.users.zwei?.time, JSON.stringify(r));
  ok("Kurzer Strava-Ausfall: keine E-Mail", lies().length === 1);
  zettel((d) => { d.f["strava:1"].first -= 4 * 3600; }); await cron(); m = lies();
  ok("Strava seit über 3 Stunden: eine E-Mail", m.length === 2 && /Strava/.test(m[1].s) && !/GEHEIM/.test(m[1].t), JSON.stringify(m.slice(1)));
  sql("DELETE FROM settings WHERE k='strava_token'");
  // Sicherung scheitert
  execFileSync("rm", ["-r", data + "/backups"]); fs.writeFileSync(data + "/backups", "x"); r = await cron(); await cron(); m = lies();
  ok("Sicherung scheitert bei beiden Konten, zweimal: eine E-Mail", m.length === 3 && /Sicherung/.test(m[2].s), JSON.stringify(m.slice(2)));
  zettel((d) => { Object.values(d.f).forEach((x) => { if (x.mail) x.mail -= 86401; }); }); await cron(); ok("Am nächsten Tag noch einmal", lies().length === 4, lies().length);
  fs.unlinkSync(data + "/backups"); await cron(); ok("Behoben: Ruhe", lies().length === 4);
  // Erinnerung wird nicht angenommen (Dienst nicht erreichbar)
  const ec = execFileSync("php", ["-r", `$k=openssl_pkey_new(['curve_name'=>'prime256v1','private_key_type'=>OPENSSL_KEYTYPE_EC]);$d=openssl_pkey_get_details($k)['ec'];echo rtrim(strtr(base64_encode("\\x04".str_pad($d['x'],32,"\\0",STR_PAD_LEFT).str_pad($d['y'],32,"\\0",STR_PAD_LEFT)),'+/','-_'),'=');`]).toString();
  await api("push_sub", { sub: { endpoint: "https://127.0.0.1:9/geheimesgeraet", keys: { p256dh: ec, auth: "AAAAAAAAAAAAAAAAAAAAAA" } } });
  await api("push_test", {}); await api("push_test", {}); m = lies(); ok("Erinnerung nicht zustellbar: eine E-Mail ohne Geräteadresse", m.length === 5 && /Erinnerung/.test(m[4].s) && !/geheim/.test(m[4].t), JSON.stringify(m.slice(4)));
  // Zeitplan steht
  sql("UPDATE settings SET v=" + (Math.floor(Date.now() / 1000) - 8000) + " WHERE k='cron_last'"); await api("entries"); await warte(500); m = lies();
  ok("Zeitplan steht: E-Mail beim Öffnen der App", m.length === 6 && /laufen nicht/.test(m[5].s), JSON.stringify(m.slice(5)));
  // Datenbank kaputt
  sql("ALTER TABLE goals RENAME TO goals_x"); sql("CREATE VIEW goals AS SELECT 1 AS a"); r = await api("goals"); m = lies();
  ok("Datenbankfehler: verständliche Antwort und eine E-Mail", r.st === 500 && /Server/.test(r.j?.error) && m.length === 7, JSON.stringify([r, m.slice(6)]));
  sql("DROP VIEW goals"); sql("ALTER TABLE goals_x RENAME TO goals");
  // App-Fehler im echten Browser
  const { chromium } = require("playwright"), b = await chromium.launch(), p = await (await b.newContext({ serviceWorkers: "block" })).newPage();
  await p.context().addCookies([{ name: "fitsid", value: ck.split("=")[1], url: U }]); const js = []; p.on("pageerror", (e) => js.push(e.message));
  await p.goto(U); await p.waitForTimeout(2500); ok("App startet ohne Fehler", !js.length, js.join());
  await p.evaluate(() => { Promise.reject(new Error("Der Wert 920 ist unplausibel")); Promise.reject(new TypeError("Failed to fetch")); setTimeout(() => { throw new TypeError("fremd"); }); }); await p.waitForTimeout(500);
  ok("Eingabefehler, kein Internet und Fremdes: keine E-Mail", lies().length === 7, JSON.stringify(lies().slice(7)));
  await p.route("**/fit/probe.js", (x) => x.fulfill({ contentType: "text/javascript", body: "setTimeout(() => { null.foo; });" }));
  for (let i = 0; i < 2; i++) { await p.evaluate(() => { const s = document.createElement("script"); s.src = "probe.js?" + Math.random(); document.body.append(s); }).catch(() => {}); }
  await p.unroute("**/fit/probe.js"); await p.route(/probe\.js/, (x) => x.fulfill({ contentType: "text/javascript", body: "setTimeout(() => { null.foo; });" }));
  for (let i = 0; i < 2; i++) { await p.evaluate(() => { const s = document.createElement("script"); s.src = "probe.js?" + Math.random(); document.body.append(s); }); await p.waitForTimeout(500); }
  m = lies(); ok("Programmfehler in der App: eine E-Mail mit Datei und Zeile", m.length === 8 && /probe\.js:1/.test(m[7].t), JSON.stringify(m.slice(7))); await b.close();
  if (process.env.ZEIGEN) m.forEach((x) => console.log("\n##", x.s, "\n" + x.t));
  // Grenzen
  for (let i = 0; i < 6; i++) await api("client_error", { msg: `TypeError: Test ${"abcdef"[i]} "72,5 kg" 72.5`, ort: "a.js:1", seite: "heute" }); m = lies();
  ok("Höchstens 10 E-Mails am Tag, ohne Messwerte", m.length === 11 && !m.some((x) => /72/.test(x.t)) && /letzte E-Mail für heute/.test(m[10].t + m[9].t), m.length);
  ok("Ohne Anmeldung kann niemand E-Mails auslösen", (await api("client_error", { msg: "x" }, { cookie: "" })).st === 401);
  zettel((d) => { d.heute = 0; }); fs.writeFileSync(tmp + "/kaputt", ""); await api("client_error", { msg: "TypeError: neu", ort: "b.js:1" });
  const w = JSON.parse(fs.readFileSync(data + "/fehler.json")); ok("E-Mail-Versand scheitert: gilt nicht als gemeldet", w.mailfehler > 0 && Object.values(w.f).some((x) => !x.mail), JSON.stringify([w, lies().length]));
})().catch((e) => { console.error(e); bad++; }).finally(() => { try { process.kill(-srv.pid); } catch (e) {} fs.rmSync(tmp, { recursive: true, force: true }); console.log(bad ? `${bad} Prüfungen fehlgeschlagen` : "Alles in Ordnung"); process.exit(bad ? 1 : 0); });
